import dns from 'node:dns/promises';
import net from 'node:net';
import {
  findEmailViaHunter,
  normalizeDomain,
  scrapeViaFirecrawl,
} from '@/lib/lead-finder/providers';

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const STRICT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BAD_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'sentry.io',
  'wixpress.com',
  'w3.org',
  'schema.org',
  'googleapis.com',
  'googleusercontent.com',
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
]);

const BAD_EMAIL_LOCAL_PREFIXES = ['noreply', 'no-reply', 'donotreply', 'do-not-reply', 'mailer-daemon'];
const ASSET_EXTENSIONS = /\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff|woff2|ttf|pdf|mp4|webm)$/i;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const norm = ip.toLowerCase();
  if (norm === '::1' || norm === '::') return true;
  if (norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) return true;
  if (norm.startsWith('::ffff:')) {
    const v4 = norm.slice(7);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
  }
  return false;
}

/** Validate public http/https URL before fetching; blocks private networks & localhost. */
export function validatePublicLeadUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }
    const ipKind = net.isIP(host);
    if (ipKind === 4 && isPrivateIpv4(host)) return null;
    if (ipKind === 6 && isPrivateIpv6(host)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Placeholders for "we could not audit this site"; these are not findings about the business. */
export const AUDIT_UNREACHABLE_SIGNAL = 'Website unreachable or blocked automated audit';
export const AUDIT_NO_WEBSITE_SIGNAL = 'No website URL listed';

/** Pain signals that were actually observed (drops the could-not-audit placeholders). */
export function realPainSignals(signals: readonly string[]): string[] {
  return signals.filter((s) => s !== AUDIT_UNREACHABLE_SIGNAL && s !== AUDIT_NO_WEBSITE_SIGNAL);
}

/** Mailbox providers small businesses legitimately publish as their contact address. */
const FREE_MAILBOX_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
]);

/**
 * A scraped address is only trusted when it is on the business's own domain, or
 * a free mailbox the business itself published. An address on another company's
 * domain (a web agency or template credit in the footer) is not the business.
 */
export function emailBelongsToBusiness(email: string, businessDomain: string | null): boolean {
  if (!businessDomain) return true;
  const emailDomain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (!emailDomain) return false;
  const site = businessDomain.toLowerCase().replace(/^www\./, '');
  if (FREE_MAILBOX_DOMAINS.has(emailDomain)) return true;
  return emailDomain === site || emailDomain.endsWith(`.${site}`) || site.endsWith(`.${emailDomain}`);
}

function isUsefulEmail(candidate: string): boolean {
  const email = candidate.trim().toLowerCase();
  if (!STRICT_EMAIL_RE.test(email)) return false;
  if (ASSET_EXTENSIONS.test(email)) return false;
  const [local, domain] = email.split('@');
  if (!local || !domain) return false;
  if (BAD_EMAIL_LOCAL_PREFIXES.some((p) => local.startsWith(p))) return false;
  if (BAD_EMAIL_DOMAINS.has(domain)) return false;
  return true;
}

export type PageSignalExtraction = {
  emails: string[];
  phones: string[];
  whatsappUrl: string | null;
  linkedinUrl: string | null;
  techStack: string[];
  adSignals: string[];
  bookingTools: string[];
  painSignals: string[];
  subpageUrls: string[];
  title: string;
  description: string;
  pageExcerpt: string;
};

export function extractContactsAndSignals(
  html: string,
  baseUrl: string,
  loadMs: number,
): PageSignalExtraction {
  const baseDomain = normalizeDomain(baseUrl);
  const emailSet = new Set<string>();

  for (const m of html.matchAll(/mailto:([^"'\s?>&]+)/gi)) {
    const clean = decodeURIComponent(m[1] ?? '').trim().toLowerCase();
    if (isUsefulEmail(clean)) emailSet.add(clean);
  }
  for (const m of html.matchAll(EMAIL_RE)) {
    const clean = (m[0] ?? '').trim().toLowerCase();
    if (isUsefulEmail(clean)) emailSet.add(clean);
  }

  const emails = Array.from(emailSet).sort((a, b) => {
    const aMatch = baseDomain && a.endsWith(`@${baseDomain}`) ? 0 : 1;
    const bMatch = baseDomain && b.endsWith(`@${baseDomain}`) ? 0 : 1;
    return aMatch - bMatch;
  });

  const phoneSet = new Set<string>();
  for (const m of html.matchAll(/tel:([+\d().\-\s]{7,22})/gi)) {
    const clean = (m[1] ?? '').trim();
    if (clean.replace(/\D/g, '').length >= 7) phoneSet.add(clean);
  }
  let whatsappUrl: string | null = null;
  const waMatch = html.match(/https?:\/\/(?:wa\.me|api\.whatsapp\.com)\/[^\s"'<>]+/i);
  if (waMatch?.[0]) {
    whatsappUrl = waMatch[0];
    const digits = whatsappUrl.match(/\d{7,15}/)?.[0];
    if (digits) phoneSet.add(`+${digits}`);
  }
  if (phoneSet.size === 0) {
    for (const m of html.matchAll(/\+\d{1,3}[\s.-]?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,5}/g)) {
      const clean = (m[0] ?? '').trim();
      const digits = clean.replace(/\D/g, '');
      if (digits.length >= 9 && digits.length <= 15) {
        phoneSet.add(clean);
        if (phoneSet.size >= 2) break;
      }
    }
  }

  const linkedinMatch = html.match(
    /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/i,
  );
  const linkedinUrl = linkedinMatch?.[0] ?? null;

  const techStack: string[] = [];
  if (/wp-content|wp-includes|wordpress/i.test(html)) techStack.push('WordPress');
  if (/cdn\.shopify\.com|Shopify\.theme/i.test(html)) techStack.push('Shopify');
  if (/wixstatic\.com|wix\.com/i.test(html)) techStack.push('Wix');
  if (/squarespace\.com|static1\.squarespace/i.test(html)) techStack.push('Squarespace');
  if (/website-files\.com|webflow/i.test(html)) techStack.push('Webflow');
  if (/__NEXT_DATA__|\/_next\/static/i.test(html)) techStack.push('Next.js');
  if (/js\.hs-scripts\.com|hsforms/i.test(html)) techStack.push('HubSpot');
  if (/js\.stripe\.com/i.test(html)) techStack.push('Stripe');

  const adSignals: string[] = [];
  if (/connect\.facebook\.net|fbq\s*\(/i.test(html)) adSignals.push('Meta Pixel');
  if (/googletagmanager\.com|gtag\s*\(|googleadservices/i.test(html)) {
    adSignals.push('Google Ads / GTM');
  }
  if (/google-analytics\.com|analytics\.js/i.test(html)) adSignals.push('Google Analytics');
  if (/analytics\.tiktok\.com|ttq\.load/i.test(html)) adSignals.push('TikTok Pixel');

  const bookingTools: string[] = [];
  if (/calendly\.com/i.test(html)) bookingTools.push('Calendly');
  if (/cal\.com/i.test(html)) bookingTools.push('Cal.com');
  if (/meetings\.hubspot\.com/i.test(html)) bookingTools.push('HubSpot Meetings');
  if (/acuityscheduling\.com/i.test(html)) bookingTools.push('Acuity');
  if (/typeform\.com/i.test(html)) bookingTools.push('Typeform');
  if (/intercom|crisp\.chat|tidio|drift\.com|tawk\.to|livechat/i.test(html)) {
    bookingTools.push('Live Chat');
  }

  const painSignals: string[] = [];
  const runningPaidAds = adSignals.some(
    (s) => s === 'Meta Pixel' || s === 'Google Ads / GTM' || s === 'TikTok Pixel',
  );
  if (runningPaidAds && bookingTools.length === 0) {
    painSignals.push('Running paid ad/GTM pixels with no automated booking or chat widget detected');
  }
  if (loadMs > 2500) {
    painSignals.push(`Slow homepage load (${(loadMs / 1000).toFixed(1)}s)`);
  }
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {
    painSignals.push('Missing mobile viewport meta tag');
  }
  if (baseUrl.startsWith('http://')) {
    painSignals.push('Site lacks HTTPS default redirect');
  }
  if (
    (techStack.includes('Wix') || techStack.includes('Squarespace') || techStack.includes('WordPress')) &&
    bookingTools.length === 0
  ) {
    painSignals.push(`${techStack[0]} site with no instant scheduling or live lead capture`);
  }

  // Extract internal subpages (/contact, /about, /team, /pricing) on same origin
  const subpageUrls: string[] = [];
  try {
    const origin = new URL(baseUrl).origin;
    const seen = new Set<string>();
    for (const m of html.matchAll(/href=["']([^"'#]+)["']/gi)) {
      const rawHref = (m[1] ?? '').trim();
      if (!rawHref || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) continue;
      if (!/\/(?:contact|about|team|pricing)\b/i.test(rawHref)) continue;
      try {
        const resolved = new URL(rawHref, baseUrl);
        if (resolved.origin !== origin) continue;
        const urlStr = resolved.toString();
        if (!seen.has(urlStr) && urlStr !== baseUrl) {
          seen.add(urlStr);
          subpageUrls.push(urlStr);
          if (subpageUrls.length >= 2) break;
        }
      } catch {
        // skip invalid href
      }
    }
  } catch {
    // skip invalid baseUrl
  }

  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim() ?? '';
  const description =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1]?.trim() ?? '';
  const cleanText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);

  return {
    emails,
    phones: Array.from(phoneSet),
    whatsappUrl,
    linkedinUrl,
    techStack,
    adSignals,
    bookingTools,
    painSignals,
    subpageUrls,
    title,
    description,
    pageExcerpt: cleanText,
  };
}

export async function verifyEmailDomainMx(
  email: string,
): Promise<'verified_mx' | 'unverified' | 'invalid'> {
  const clean = email.trim().toLowerCase();
  if (!STRICT_EMAIL_RE.test(clean)) return 'invalid';
  const domain = clean.split('@')[1] ?? '';
  if (!domain || BAD_EMAIL_DOMAINS.has(domain)) return 'invalid';
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    if (Array.isArray(mx) && mx.length > 0) return 'verified_mx';
    return 'unverified';
  } catch {
    return 'unverified';
  }
}

async function fetchHtmlLimited(
  url: string,
  timeoutMs: number,
): Promise<{ html: string; loadMs: number; finalUrl: string } | null> {
  const safe = validatePublicLeadUrl(url);
  if (!safe) return null;
  const start = Date.now();
  try {
    const res = await fetch(safe, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FounderOS-LeadAuditor/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const finalSafe = validatePublicLeadUrl(res.url || safe);
    if (!finalSafe || !res.ok) return null;
    const ctype = res.headers.get('content-type') ?? '';
    if (ctype && !ctype.includes('html') && !ctype.includes('text')) return null;
    const text = (await res.text()).slice(0, 350_000);
    return { html: text, loadMs: Date.now() - start, finalUrl: finalSafe };
  } catch {
    return null;
  }
}

export type AuditedSiteResult = {
  email: string;
  emailStatus: 'verified_mx' | 'unverified' | 'none';
  contactName: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  techStack: string[];
  adSignals: string[];
  bookingTools: string[];
  painSignals: string[];
  loadMs: number | null;
  title: string;
  description: string;
  pageExcerpt: string;
};

export async function auditProspectWebsite(
  website: string | null,
  opts?: {
    hunterApiKey?: string | null;
    firecrawlApiKey?: string | null;
    seedDomain?: string | null;
  },
): Promise<AuditedSiteResult> {
  const empty: AuditedSiteResult = {
    email: '',
    emailStatus: 'none',
    contactName: null,
    phone: null,
    linkedinUrl: null,
    techStack: [],
    adSignals: [],
    bookingTools: [],
    painSignals: website ? [AUDIT_UNREACHABLE_SIGNAL] : [AUDIT_NO_WEBSITE_SIGNAL],
    loadMs: null,
    title: '',
    description: '',
    pageExcerpt: '',
  };

  let merged: PageSignalExtraction | null = null;
  let loadMs: number | null = null;
  let contactName: string | null = null;

  if (website) {
    const home = await fetchHtmlLimited(website, 6500);
    if (home) {
      loadMs = home.loadMs;
      merged = extractContactsAndSignals(home.html, home.finalUrl, home.loadMs);

      if (merged.subpageUrls.length > 0 && (merged.emails.length === 0 || merged.phones.length === 0)) {
        const subResults = await Promise.all(
          merged.subpageUrls.map((u) => fetchHtmlLimited(u, 4500)),
        );
        const emails = new Set(merged.emails);
        const phones = new Set(merged.phones);
        for (const sub of subResults) {
          if (!sub) continue;
          const subExt = extractContactsAndSignals(sub.html, sub.finalUrl, sub.loadMs);
          for (const e of subExt.emails) emails.add(e);
          for (const p of subExt.phones) phones.add(p);
          if (!merged.linkedinUrl && subExt.linkedinUrl) merged.linkedinUrl = subExt.linkedinUrl;
        }
        merged.emails = Array.from(emails);
        merged.phones = Array.from(phones);
      }
    }

    const safeTarget = validatePublicLeadUrl(website);
    const needsFirecrawl =
      Boolean(opts?.firecrawlApiKey && safeTarget) &&
      (!merged || merged.pageExcerpt.length < 180 || merged.emails.length === 0);

    if (needsFirecrawl && opts?.firecrawlApiKey && safeTarget) {
      const fc = await scrapeViaFirecrawl(opts.firecrawlApiKey, safeTarget);
      if (fc) {
        const sourceText = fc.html || fc.markdown;
        const fcExt = extractContactsAndSignals(sourceText, safeTarget, fc.loadMs);
        if (!merged) {
          loadMs = fc.loadMs;
          merged = {
            ...fcExt,
            pageExcerpt: fcExt.pageExcerpt || fc.markdown.slice(0, 1400),
          };
        } else {
          const emails = new Set([...merged.emails, ...fcExt.emails]);
          const phones = new Set([...merged.phones, ...fcExt.phones]);
          merged.emails = Array.from(emails);
          merged.phones = Array.from(phones);
          if (!merged.linkedinUrl && fcExt.linkedinUrl) merged.linkedinUrl = fcExt.linkedinUrl;
          if (merged.techStack.length === 0) merged.techStack = fcExt.techStack;
          if (merged.adSignals.length === 0) merged.adSignals = fcExt.adSignals;
          if (merged.bookingTools.length === 0) merged.bookingTools = fcExt.bookingTools;
          if (merged.pageExcerpt.length < 180) {
            merged.pageExcerpt = fcExt.pageExcerpt || fc.markdown.slice(0, 1400);
          }
        }
      }
    }
  }

  const domain = normalizeDomain(website) ?? opts?.seedDomain ?? null;
  // Only an address that belongs to this business; an off-domain scrape falls
  // through to Hunter instead of becoming the recipient.
  let bestEmail = merged?.emails.find((e) => emailBelongsToBusiness(e, domain)) ?? '';
  if (!bestEmail && domain && opts?.hunterApiKey) {
    const hunterHit = await findEmailViaHunter(opts.hunterApiKey, domain);
    if (hunterHit?.email && isUsefulEmail(hunterHit.email)) {
      bestEmail = hunterHit.email;
      contactName = hunterHit.fullName;
    }
  }

  let emailStatus: 'verified_mx' | 'unverified' | 'none' = 'none';
  if (bestEmail) {
    const mxState = await verifyEmailDomainMx(bestEmail);
    if (mxState === 'invalid') {
      bestEmail = '';
      emailStatus = 'none';
    } else {
      emailStatus = mxState;
    }
  }

  if (!merged) {
    return {
      ...empty,
      email: bestEmail,
      emailStatus,
      contactName,
    };
  }

  return {
    email: bestEmail,
    emailStatus,
    contactName,
    phone: merged.phones[0] ?? null,
    linkedinUrl: merged.linkedinUrl,
    techStack: merged.techStack,
    adSignals: merged.adSignals,
    bookingTools: merged.bookingTools,
    painSignals: merged.painSignals,
    loadMs,
    title: merged.title,
    description: merged.description,
    pageExcerpt: merged.pageExcerpt,
  };
}
