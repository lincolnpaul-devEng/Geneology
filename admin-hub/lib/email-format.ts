export type MessageSegment =
  | { kind: 'text'; value: string }
  | { kind: 'link'; label: string; href: string; host: string; isTracking: boolean };

const TRACKING_SUBDOMAIN_PREFIXES = new Set([
  'link',
  'links',
  'click',
  'clicks',
  'track',
  'trk',
  'email',
  'mail',
  'go',
  'mg',
  'url',
  'r',
  'redirect',
]);

const DECORATIVE_DIVIDER_RE = /^[*=\-_~·•]{5,}$/;
const EMPTY_PARENS_RE = /^[\s()[\]{}|]+$/;
const WRAPPED_URL_LINE_RE = /^\s*(?:\(\s*|\[\s*|<)(https?:\/\/[^\s)>]+)(?:\s*\)|\s*\]|>)\s*$/;
const INLINE_WRAPPED_URL_RE = /(^|.)(?:\(\s*(https?:\/\/[^\s)>]+)\s*\)|<(https?:\/\/[^\s>]+)>)/g;
const MARKDOWN_OR_URL_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()[\]]+)/g;

/** Validate an HTTP(S) URL and strip stray trailing punctuation. Rejects non-HTTP protocols. */
export function safeHttpHref(raw: string): string | null {
  let trimmed = raw.trim().replace(/[.,;:!?)\]}'"]+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function cleanBrandHost(hostname: string): string {
  const parts = hostname.toLowerCase().replace(/^www\./, '').split('.').filter(Boolean);
  while (parts.length > 2 && TRACKING_SUBDOMAIN_PREFIXES.has(parts[0])) {
    parts.shift();
  }
  return parts.join('.');
}

/** Shorten tracking/long URLs to a clean domain badge while keeping short URLs readable. */
export function formatDisplayUrl(rawUrl: string): { label: string; host: string; isTracking: boolean } {
  const href = safeHttpHref(rawUrl);
  if (!href) return { label: rawUrl.slice(0, 40), host: '', isTracking: false };

  const u = new URL(href);
  const rawHost = u.hostname.toLowerCase().replace(/^www\./, '');
  const brandHost = cleanBrandHost(rawHost);
  const lowerHref = href.toLowerCase();

  const isTracking =
    href.length > 52 ||
    u.search.length > 24 ||
    lowerHref.includes('/ls/click') ||
    lowerHref.includes('/track') ||
    lowerHref.includes('/redirect') ||
    lowerHref.includes('upn=') ||
    lowerHref.includes('utm_') ||
    lowerHref.includes('mc_eid=') ||
    lowerHref.includes('sendgrid') ||
    lowerHref.includes('mandrillapp') ||
    lowerHref.includes('mailchi.mp');

  if (isTracking) {
    return { label: brandHost || rawHost, host: rawHost, isTracking: true };
  }

  const pathPart = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
  const shortLabel = `${rawHost}${pathPart}${u.search}`;
  if (shortLabel.length <= 48) {
    return { label: shortLabel, host: rawHost, isTracking: false };
  }
  return { label: `${rawHost}${pathPart ? '/...' : ''}`, host: rawHost, isTracking: false };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    });
}

function stripAllTagsInline(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

/** Convert HTML email body into clean, link-preserving readable text. */
export function htmlToReadableEmailText(html: string): string {
  const withoutBlocks = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ');

  const withLinks = withoutBlocks.replace(
    /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi,
    (_m, q1, q2, q3, inner) => {
      const href = safeHttpHref(decodeHtmlEntities(q1 ?? q2 ?? q3 ?? ''));
      const label = stripAllTagsInline(inner ?? '');
      if (!href) return label ? ` ${label} ` : ' ';
      if (!label) return ' ';
      return ` [${label.replace(/[\[\]()]/g, '')}](${href}) `;
    },
  );

  const plain = decodeHtmlEntities(
    withLinks
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h[1-6]|blockquote|section|table)>/gi, '\n')
      .replace(/<\/?(b|strong|i|em|u|s|span|small|code|font)\b[^>]*>/gi, '')
      .replace(/<[^>]+>/g, ' '),
  );

  return cleanEmailBody(plain);
}

function splitLabelForInlineUrl(before: string): { prefix: string; label: string } | null {
  const trimmedRight = before.replace(/\s+$/, '');
  if (!trimmedRight) return null;

  // Prefer the phrase after the most recent sentence delimiter (? / . / ! / :)
  let cut = 0;
  const delimRe = /([?!.:])\s+/g;
  let m: RegExpExecArray | null;
  while ((m = delimRe.exec(trimmedRight)) !== null) {
    cut = m.index + m[0].length;
  }

  const prefix = trimmedRight.slice(0, cut);
  const candidate = trimmedRight.slice(cut).trim();
  if (!candidate || candidate.length > 64) return null;
  if (!/[a-zA-Z0-9]/.test(candidate)) return null;
  if (/\[[^\]]+\]\(/.test(candidate) || /https?:\/\//i.test(candidate)) return null;
  return { prefix, label: candidate };
}

function isStandaloneLabelCandidate(line: string): boolean {
  const t = line.trim();
  if (!t || t.length > 80) return false;
  if (!/[a-zA-Z0-9]/.test(t)) return false;
  if (/\[[^\]]+\]\(/.test(t) || /https?:\/\//i.test(t)) return false;
  if (DECORATIVE_DIVIDER_RE.test(t) || EMPTY_PARENS_RE.test(t)) return false;
  return true;
}

/**
 * Clean raw plaintext emails (e.g. Skool / Substack / SendGrid notifications) into readable
 * copy with named Markdown links and without massive `upn=` tracking walls or ASCII debris.
 * Safe and idempotent to run on both server and client.
 */
export function cleanEmailBody(raw: string): string {
  if (!raw) return '';
  const rawLines = raw.replace(/\r\n?/g, '\n').split('\n');
  const outLines: string[] = [];

  for (const rawLine of rawLines) {
    const trimmedRight = rawLine.replace(/[ \t]+$/g, '');
    const trimmed = trimmedRight.trim();

    if (DECORATIVE_DIVIDER_RE.test(trimmed)) continue;
    if (trimmed.length > 0 && EMPTY_PARENS_RE.test(trimmed)) continue;

    const wrappedMatch = trimmed.match(WRAPPED_URL_LINE_RE);
    if (wrappedMatch) {
      const href = safeHttpHref(wrappedMatch[1]);
      if (href) {
        let prevIdx = outLines.length - 1;
        while (prevIdx >= 0 && outLines[prevIdx].trim() === '') {
          prevIdx -= 1;
        }
        if (prevIdx >= 0 && outLines.length - 1 - prevIdx <= 2 && isStandaloneLabelCandidate(outLines[prevIdx])) {
          const label = outLines[prevIdx].trim();
          outLines.splice(prevIdx, outLines.length - prevIdx, `[${label}](${href})`);
          continue;
        }
        outLines.push(href);
        continue;
      }
    }

    // Inline "Turn them off ( https://... )" or "<https://...>"
    let line = trimmedRight.replace(/ {2,}/g, ' ').trimStart();
    if (/https?:\/\//i.test(line)) {
      let result = '';
      let cursor = 0;
      INLINE_WRAPPED_URL_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = INLINE_WRAPPED_URL_RE.exec(line)) !== null) {
        const leadingChar = m[1];
        const url = safeHttpHref(m[2] ?? m[3] ?? '');
        if (!url || leadingChar === ']') {
          continue;
        }
        const beforeChunk = `${result}${line.slice(cursor, m.index + leadingChar.length)}`;
        const split = splitLabelForInlineUrl(beforeChunk);
        if (split) {
          result = `${split.prefix}[${split.label}](${url})`;
        } else {
          result = `${beforeChunk.replace(/\s+$/, '')} ${url}`.trimStart();
        }
        cursor = m.index + m[0].length;
      }
      if (cursor > 0) {
        line = `${result}${line.slice(cursor)}`;
      }
    }

    outLines.push(line);
  }

  const collapsed = outLines
    .join('\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return collapsed.length > 6000 ? `${collapsed.slice(0, 5997)}...` : collapsed;
}

/** Clean list-item snippets/previews so tracking URLs never spill into inbox rows. */
export function cleanEmailPreview(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/(?:\(\s*|<)?(https?:\/\/[^\s)>]+)(?:\s*\)|>)?/g, (_m, url) => {
      return formatDisplayUrl(url).label;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Separate trailing quoted email replies ("On ... wrote:", "-----Original Message-----", > lines). */
export function splitQuotedEmail(text: string): { main: string; quoted: string | null } {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (
      /^On .+wrote:\s*$/i.test(line) ||
      /^-{4,}\s*Original Message\s*-{4,}$/i.test(line) ||
      /^From:\s.+@.+\n?$/i.test(line)
    ) {
      const main = lines.slice(0, i).join('\n').trim();
      const quoted = lines.slice(i).join('\n').trim();
      if (main && quoted) return { main, quoted };
    }
  }

  // Trailing block of 3+ quoted ">" lines
  let firstQuoteBlock = -1;
  let quoteCount = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].trim().startsWith('>')) {
      quoteCount += 1;
      firstQuoteBlock = i;
    } else if (lines[i].trim() === '' && quoteCount > 0) {
      continue;
    } else {
      break;
    }
  }
  if (quoteCount >= 3 && firstQuoteBlock > 0) {
    const main = lines.slice(0, firstQuoteBlock).join('\n').trim();
    const quoted = lines.slice(firstQuoteBlock).join('\n').trim();
    if (main && quoted) return { main, quoted };
  }

  return { main: text, quoted: null };
}

/** Tokenize message body into plain text runs and safe shortened/labeled links. */
export function tokenizeMessageText(text: string): MessageSegment[] {
  const segments: MessageSegment[] = [];
  if (!text) return segments;

  MARKDOWN_OR_URL_RE.lastIndex = 0;
  let cursor = 0;
  let m: RegExpExecArray | null;

  while ((m = MARKDOWN_OR_URL_RE.exec(text)) !== null) {
    if (m.index > cursor) {
      segments.push({ kind: 'text', value: text.slice(cursor, m.index) });
    }

    if (m[1] && m[2]) {
      const href = safeHttpHref(m[2]);
      if (href) {
        const display = formatDisplayUrl(href);
        segments.push({
          kind: 'link',
          label: m[1].trim() || display.label,
          href,
          host: display.host,
          isTracking: false,
        });
      } else {
        segments.push({ kind: 'text', value: m[1] });
      }
      cursor = m.index + m[0].length;
    } else if (m[3]) {
      const rawUrl = m[3];
      const href = safeHttpHref(rawUrl);
      if (href) {
        const display = formatDisplayUrl(href);
        const trailingPunct = rawUrl.slice(rawUrl.replace(/[.,;:!?)\]}'"]+$/, '').length);
        segments.push({
          kind: 'link',
          label: display.label,
          href,
          host: display.host,
          isTracking: display.isTracking,
        });
        if (trailingPunct) {
          segments.push({ kind: 'text', value: trailingPunct });
        }
      } else {
        segments.push({ kind: 'text', value: rawUrl });
      }
      cursor = m.index + m[0].length;
    }
  }

  if (cursor < text.length) {
    segments.push({ kind: 'text', value: text.slice(cursor) });
  }

  return segments;
}
