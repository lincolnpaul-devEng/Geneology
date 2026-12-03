import { ImapFlow } from 'imapflow';
import type { ConnectorStatus } from '@/lib/connectors/types';
import type { CommsItem } from '@/lib/comms';
import type { ThreadMessage } from '@/lib/inbox';
import { cleanEmailBody, cleanEmailPreview, htmlToReadableEmailText } from '@/lib/email-format';
import { sendViaResend } from '@/lib/connectors/resend';
import { isFilming, demoConnector } from '@/lib/demo-mode';
import { TTL, keyTag, swr } from '@/lib/swr';
import { refreshSettingsCache, resolveCred, runtimeEnv } from '@/lib/creds';

export type GmailHeader = { name?: string; value?: string };

export type GmailPayload = {
  mimeType?: string;
  headers?: GmailHeader[];
  body?: { data?: string; size?: number };
  parts?: GmailPayload[];
};

export type GmailMessageResource = {
  id?: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPayload;
};

export type ComposioGmailMessage = {
  id: string;
  threadId: string;
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  snippet: string;
  body: string;
  date: string;
  unread: boolean;
  messageIdHeader?: string;
  inReplyToHeader?: string;
  referencesHeader?: string;
};

export type GmailThreadResult = {
  ok: boolean;
  threadId: string;
  subject: string;
  replyTo?: string;
  inReplyTo?: string;
  messages: ThreadMessage[];
  error?: string;
};

export function parseGmailAddress(raw: string): { name: string; email: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { name: '', email: '' };
  const angle = trimmed.match(/^(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/);
  if (angle) {
    const cleanName = angle[1].trim().replace(/^["']|["']$/g, '');
    const email = angle[2].trim().toLowerCase();
    return { name: cleanName, email };
  }
  const plain = trimmed.match(/([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i);
  if (plain) {
    return { name: '', email: plain[1].trim().toLowerCase() };
  }
  return { name: trimmed, email: '' };
}

export function decodeBase64Url(input: string): string {
  if (!input) return '';
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  try {
    return Buffer.from(padded, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function collectMimeBodies(payload: GmailPayload | undefined, bucket: { plain: string[]; html: string[] }): void {
  if (!payload) return;
  const mime = (payload.mimeType ?? '').toLowerCase();
  const data = payload.body?.data;
  if (data && (!payload.parts || payload.parts.length === 0)) {
    const decoded = decodeBase64Url(data);
    if (decoded) {
      if (mime === 'text/plain' || mime === '') bucket.plain.push(decoded);
      else if (mime === 'text/html') bucket.html.push(decoded);
    }
  }
  for (const part of payload.parts ?? []) {
    collectMimeBodies(part, bucket);
  }
}

export function extractGmailPlainText(payload: GmailPayload | undefined, fallbackSnippet = ''): string {
  const bucket = { plain: [] as string[], html: [] as string[] };
  collectMimeBodies(payload, bucket);
  const plainRaw = bucket.plain.join('\n').trim();
  if (plainRaw) {
    return cleanEmailBody(plainRaw);
  }
  const htmlRaw = bucket.html.join('\n').trim();
  if (htmlRaw) {
    return htmlToReadableEmailText(htmlRaw);
  }
  return cleanEmailBody(fallbackSnippet.trim());
}

export function buildRawRfc2822Email(opts: {
  to: string;
  subject: string;
  body: string;
  inReplyTo?: string;
  references?: string;
}): string {
  const safeSubject = opts.subject.replace(/[\r\n]+/g, ' ').trim() || '(no subject)';
  const utf8Subject = `=?utf-8?B?${Buffer.from(safeSubject, 'utf8').toString('base64')}?=`;
  const headers = [`To: ${opts.to.replace(/[\r\n]+/g, ' ').trim()}`, `Subject: ${utf8Subject}`];
  if (opts.inReplyTo?.trim()) {
    const msgId = opts.inReplyTo.replace(/[\r\n]+/g, ' ').trim();
    headers.push(`In-Reply-To: ${msgId}`);
    headers.push(`References: ${(opts.references ?? msgId).replace(/[\r\n]+/g, ' ').trim()}`);
  }
  headers.push('Content-Type: text/plain; charset=utf-8', 'MIME-Version: 1.0', '', opts.body);
  return Buffer.from(headers.join('\r\n'), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function headerValue(headers: GmailHeader[] | undefined, name: string): string {
  const lower = name.toLowerCase();
  return headers?.find((h) => (h.name ?? '').toLowerCase() === lower)?.value?.trim() ?? '';
}

function isoFromGmailMessage(msg: GmailMessageResource): string {
  const dateHeader = headerValue(msg.payload?.headers, 'Date');
  const parsed = dateHeader ? Date.parse(dateHeader) : NaN;
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  const internal = Number(msg.internalDate);
  if (Number.isFinite(internal) && internal > 0) return new Date(internal).toISOString();
  return new Date(0).toISOString();
}

function unwrapProxyData<T>(res: unknown): T {
  return ((res as { data?: T })?.data ?? res) as T;
}

function hasComposioApiKey(env?: Record<string, string | undefined>): boolean {
  if (env && Object.prototype.hasOwnProperty.call(env, 'COMPOSIO_API_KEY')) {
    return Boolean(env.COMPOSIO_API_KEY?.trim());
  }
  return Boolean((resolveCred('COMPOSIO_API_KEY', []) || '').trim());
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      out[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, worker));
  return out;
}

export type InboxConfig = {
  id: string;
  name: string;
  host: string;
  port: number;
  user: string;
  pass: string;
  smtpHost: string; // for sending replies
  smtpPort: number;
};

const MAX_INBOXES = 4;

export function parseInboxConfigs(env: Record<string, string | undefined>): InboxConfig[] {
  const inboxes: InboxConfig[] = [];
  for (let slot = 1; slot <= MAX_INBOXES; slot++) {
    const host = env[`INBOX_${slot}_HOST`];
    const user = env[`INBOX_${slot}_USER`];
    const pass = env[`INBOX_${slot}_PASS`];
    if (!host || !user || !pass) continue;
    inboxes.push({
      id: `inbox-${slot}`,
      name: env[`INBOX_${slot}_NAME`] ?? user,
      host,
      port: Number(env[`INBOX_${slot}_PORT`] ?? 993),
      user,
      pass,
      smtpHost: env[`INBOX_${slot}_SMTP_HOST`] ?? host.replace(/^imap\./, 'smtp.'),
      smtpPort: Number(env[`INBOX_${slot}_SMTP_PORT`] ?? 465),
    });
  }
  return inboxes;
}

/**
 * GladOS verified-sender rule : the app NEVER sends email
 * directly. A reply becomes a Gmail DRAFT on the verified sender via the `gsend`
 * tool (whose OAuth token IS the sender identity), and a human approves it
 * with the QUEUE label before gsend's daemon actually sends. SMTP send is
 * deliberately gone — gsend is the only path out.
 *
 * Honest: returns `{ ok: false, error }` instead of throwing when no inbox is
 * configured, the recipient is empty, or drafting fails — the UI falls back
 * to a mailto: draft on a non-ok result.
 */
export async function sendEmailReply(
  reply: { accountId?: string; to: string; subject: string; text: string },
  env: Record<string, string | undefined> = runtimeEnv(),
): Promise<{ ok: boolean; error?: string; drafted?: boolean }> {
  const inboxes = parseInboxConfigs(env);
  if (inboxes.length === 0) return { ok: false, error: 'no inbox configured (set INBOX_n_* in .env.local)' };
  if (!reply.to || reply.to.trim() === '') return { ok: false, error: 'no recipient address' };
  try {
    const { execFile } = await import('node:child_process');
    const os = await import('node:os');
    const gsend = env.GSEND_BIN ?? `${os.homedir()}/bin/gsend`;
    const draftId = await new Promise<string>((resolve, reject) => {
      const child = execFile(gsend, ['draft', reply.to, reply.subject], { timeout: 20000 }, (err, stdout, stderr) => {
        if (err) reject(new Error(stderr.trim() || err.message));
        else resolve(stdout.trim());
      });
      child.stdin?.write(reply.text);
      child.stdin?.end();
    });
    return draftId ? { ok: true, drafted: true } : { ok: false, error: 'gsend returned no draft id' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

type ActiveComposioGmail = {
  accountId: string;
  emailAddress: string;
};

async function getActiveComposioGmail(
  env?: Record<string, string | undefined>,
): Promise<ActiveComposioGmail | null> {
  if (env === undefined && !hasComposioApiKey()) {
    await refreshSettingsCache().catch(() => {});
  }
  if (!hasComposioApiKey(env)) return null;

  return swr('email:composio:active', TTL.comms, async () => {
    try {
      const { getActiveComposioAccount, composioProxyCall } = await import('@/lib/composio');
      const acc = await getActiveComposioAccount('gmail');
      if (!acc || acc.status !== 'ACTIVE') return null;

      let emailAddress = 'composio-gmail';
      try {
        const profileRaw = await composioProxyCall({
          endpoint: '/gmail/v1/users/me/profile',
          method: 'GET',
          toolkitSlug: 'gmail',
          connectedAccountId: acc.id,
        });
        const profile = unwrapProxyData<{ emailAddress?: string }>(profileRaw);
        if (profile?.emailAddress) {
          emailAddress = profile.emailAddress.trim().toLowerCase();
        }
      } catch {
        // profile lookup optional if gmail.readonly is restricted
      }

      return { accountId: acc.id, emailAddress };
    } catch {
      return null;
    }
  });
}

function toComposioGmailMessage(msg: GmailMessageResource): ComposioGmailMessage {
  const headers = msg.payload?.headers;
  const fromRaw = headerValue(headers, 'From');
  const parsedFrom = parseGmailAddress(fromRaw);
  const subject = headerValue(headers, 'Subject') || '(no subject)';
  const snippet = cleanEmailPreview(msg.snippet ?? '');
  const body = extractGmailPlainText(msg.payload, msg.snippet ?? '');
  return {
    id: msg.id ?? '',
    threadId: msg.threadId ?? msg.id ?? '',
    fromName: parsedFrom.name || parsedFrom.email || fromRaw || 'Unknown sender',
    fromEmail: parsedFrom.email,
    to: headerValue(headers, 'To'),
    subject,
    snippet,
    body,
    date: isoFromGmailMessage(msg),
    unread: Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD'),
    messageIdHeader: headerValue(headers, 'Message-ID') || undefined,
    inReplyToHeader: headerValue(headers, 'In-Reply-To') || undefined,
    referencesHeader: headerValue(headers, 'References') || undefined,
  };
}

async function fetchComposioInboxUnread(accountId: string, emailAddress: string): Promise<InboxUnread> {
  try {
    const { composioProxyCall } = await import('@/lib/composio');
    const raw = await composioProxyCall({
      endpoint: '/gmail/v1/users/me/labels/INBOX',
      method: 'GET',
      toolkitSlug: 'gmail',
      connectedAccountId: accountId,
    });
    const label = unwrapProxyData<{ messagesUnread?: number; threadsUnread?: number }>(raw);
    return {
      inbox: `Gmail (${emailAddress})`,
      unread: label?.messagesUnread ?? label?.threadsUnread ?? 0,
    };
  } catch (err) {
    return {
      inbox: `Gmail (${emailAddress})`,
      unread: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function fetchComposioRecentEmails(accountId: string, limit: number): Promise<CommsItem[]> {
  try {
    const { composioProxyCall } = await import('@/lib/composio');
    const maxResults = Math.max(1, Math.min(limit, 25));
    const listRaw = await composioProxyCall({
      endpoint: '/gmail/v1/users/me/messages',
      method: 'GET',
      toolkitSlug: 'gmail',
      connectedAccountId: accountId,
      parameters: [
        { in: 'query', name: 'labelIds', value: 'INBOX' },
        { in: 'query', name: 'maxResults', value: String(maxResults) },
      ],
    });
    const listData = unwrapProxyData<{ messages?: Array<{ id?: string; threadId?: string }> }>(listRaw);
    const refs = (listData?.messages ?? []).filter((m): m is { id: string; threadId?: string } => Boolean(m.id));
    if (refs.length === 0) return [];

    const fetched = await mapWithConcurrency(refs, 6, async (ref) => {
      try {
        const msgRaw = await composioProxyCall({
          endpoint: `/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}`,
          method: 'GET',
          toolkitSlug: 'gmail',
          connectedAccountId: accountId,
          parameters: [{ in: 'query', name: 'format', value: 'metadata' }],
        });
        const msg = unwrapProxyData<GmailMessageResource>(msgRaw);
        const headers = msg.payload?.headers;
        const fromRaw = headerValue(headers, 'From');
        const { name, email } = parseGmailAddress(fromRaw);
        const sender = name || email || fromRaw || 'Unknown sender';
        const subject = headerValue(headers, 'Subject') || cleanEmailPreview(msg.snippet ?? '') || '(no subject)';
        const item: CommsItem = {
          source: 'email',
          title: email ? `${sender} — ${email}` : sender,
          sender,
          replyTo: email || undefined,
          account: 'composio-gmail',
          preview: subject,
          ts: isoFromGmailMessage(msg),
          unread: Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD') ? 1 : 0,
          threadId: msg.threadId ?? ref.threadId ?? ref.id,
          messageId: msg.id ?? ref.id,
        };
        return item;
      } catch {
        return null;
      }
    });

    return fetched.filter((item): item is CommsItem => item !== null);
  } catch {
    return [];
  }
}

export async function searchComposioGmailMessages(
  query: string,
  maxResults = 25,
): Promise<ComposioGmailMessage[]> {
  const gmail = await getActiveComposioGmail();
  if (!gmail) return [];

  try {
    const { composioProxyCall } = await import('@/lib/composio');
    const capped = Math.max(1, Math.min(maxResults, 40));
    const listRaw = await composioProxyCall({
      endpoint: '/gmail/v1/users/me/messages',
      method: 'GET',
      toolkitSlug: 'gmail',
      connectedAccountId: gmail.accountId,
      parameters: [
        ...(query.trim() ? [{ in: 'query' as const, name: 'q', value: query.trim() }] : []),
        { in: 'query', name: 'maxResults', value: String(capped) },
      ],
    });
    const listData = unwrapProxyData<{ messages?: Array<{ id?: string }> }>(listRaw);
    const refs = (listData?.messages ?? []).filter((m): m is { id: string } => Boolean(m.id));
    if (refs.length === 0) return [];

    const fetched = await mapWithConcurrency(refs, 5, async (ref) => {
      try {
        const msgRaw = await composioProxyCall({
          endpoint: `/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}`,
          method: 'GET',
          toolkitSlug: 'gmail',
          connectedAccountId: gmail.accountId,
          parameters: [{ in: 'query', name: 'format', value: 'full' }],
        });
        const msg = unwrapProxyData<GmailMessageResource>(msgRaw);
        return toComposioGmailMessage(msg);
      } catch {
        return null;
      }
    });

    return fetched
      .filter((m): m is ComposioGmailMessage => m !== null && Boolean(m.id))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  } catch {
    return [];
  }
}

export async function getGmailThreadMessages(threadId: string): Promise<GmailThreadResult> {
  const cleanThreadId = threadId.trim();
  if (!cleanThreadId) {
    return { ok: false, threadId: '', subject: '', messages: [], error: 'threadId is required' };
  }
  const gmail = await getActiveComposioGmail();
  if (!gmail) {
    return {
      ok: false,
      threadId: cleanThreadId,
      subject: '',
      messages: [],
      error: 'Composio Gmail is not connected.',
    };
  }

  try {
    const { composioProxyCall } = await import('@/lib/composio');
    const threadRaw = await composioProxyCall({
      endpoint: `/gmail/v1/users/me/threads/${encodeURIComponent(cleanThreadId)}`,
      method: 'GET',
      toolkitSlug: 'gmail',
      connectedAccountId: gmail.accountId,
      parameters: [{ in: 'query', name: 'format', value: 'full' }],
    });
    const threadData = unwrapProxyData<{ id?: string; messages?: GmailMessageResource[] }>(threadRaw);
    const rawMsgs = [...(threadData?.messages ?? [])].sort(
      (a, b) => Date.parse(isoFromGmailMessage(a)) - Date.parse(isoFromGmailMessage(b)),
    );

    const selfEmail = gmail.emailAddress.toLowerCase();
    let subject = '';
    let replyTo: string | undefined;
    let inReplyTo: string | undefined;

    const messages: ThreadMessage[] = rawMsgs.map((msg) => {
      const headers = msg.payload?.headers;
      const fromRaw = headerValue(headers, 'From');
      const parsedFrom = parseGmailAddress(fromRaw);
      const isMe = Boolean(selfEmail && parsedFrom.email && parsedFrom.email === selfEmail);
      const msgSubject = headerValue(headers, 'Subject');
      if (msgSubject && !subject) subject = msgSubject;
      if (!isMe && parsedFrom.email) replyTo = parsedFrom.email;
      const msgId = headerValue(headers, 'Message-ID');
      if (msgId) inReplyTo = msgId;

      return {
        from: isMe ? 'me' : 'them',
        author: isMe ? 'You' : parsedFrom.name || parsedFrom.email || fromRaw || 'Sender',
        text: extractGmailPlainText(msg.payload, msg.snippet ?? ''),
        ts: isoFromGmailMessage(msg),
      };
    });

    return {
      ok: true,
      threadId: threadData?.id ?? cleanThreadId,
      subject: subject || '(no subject)',
      replyTo,
      inReplyTo,
      messages,
    };
  } catch (err) {
    return {
      ok: false,
      threadId: cleanThreadId,
      subject: '',
      messages: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function createGmailDraft(params: {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
}): Promise<{ ok: boolean; draftId?: string; error?: string }> {
  if (!params.to || !params.to.trim()) {
    return { ok: false, error: 'Recipient email address is required' };
  }
  const gmail = await getActiveComposioGmail();
  if (!gmail) {
    return { ok: false, error: 'Composio Gmail is not connected.' };
  }

  try {
    const { composioProxyCall } = await import('@/lib/composio');
    const raw = buildRawRfc2822Email({
      to: params.to,
      subject: params.subject,
      body: params.body,
      inReplyTo: params.inReplyTo,
      references: params.references,
    });
    const res = await composioProxyCall({
      endpoint: '/gmail/v1/users/me/drafts',
      method: 'POST',
      toolkitSlug: 'gmail',
      connectedAccountId: gmail.accountId,
      body: {
        message: {
          raw,
          ...(params.threadId ? { threadId: params.threadId } : {}),
        },
      },
    });
    const data = unwrapProxyData<{ id?: string; message?: { id?: string } }>(res);
    return { ok: true, draftId: data?.id ?? data?.message?.id ?? 'draft' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function sendEmailDirect(
  params: {
    to: string;
    subject: string;
    body: string;
    html?: string;
    inboxSlot?: number;
    threadId?: string;
    inReplyTo?: string;
    references?: string;
    provider?: 'resend' | 'composio';
    replyTo?: string;
    angleTag?: string;
    ctaTag?: string;
    stepNumber?: number;
    bookingUrlUsed?: string | null;
  },
  env?: Record<string, string | undefined>,
): Promise<{ ok: boolean; mode?: 'resend' | 'composio' | 'smtp' | 'gsend-draft'; messageId?: string; error?: string }> {
  if (!params.to || !params.to.trim()) return { ok: false, error: 'Recipient email address is required' };
  const resolvedEnv = env ?? runtimeEnv();

  // 1. Primary professional outbound email via connected Resend
  if (params.provider !== 'composio') {
    const resendRes = await sendViaResend(
      {
        to: params.to,
        subject: params.subject,
        text: params.body,
        html: params.html,
        replyTo: params.replyTo,
        inReplyTo: params.inReplyTo,
        references: params.references,
      },
      env,
    );
    if (resendRes.ok) {
      if (env === undefined) {
        await import('@/lib/email-ledger')
          .then(({ isLedgerThreadRef, recordOutboundEmail }) =>
            recordOutboundEmail({
              toEmail: params.to,
              fromEmail: resendRes.from,
              replyTo: params.replyTo,
              subject: params.subject,
              bodyText: params.body,
              bodyHtml: params.html,
              provider: 'resend',
              providerMessageId: resendRes.messageId ?? `resend-${Date.now()}`,
              inReplyTo: params.inReplyTo,
              referencesHeader: params.references,
              gmailThreadId: params.threadId && !isLedgerThreadRef(params.threadId) ? params.threadId : undefined,
              ledgerThreadId: params.threadId && isLedgerThreadRef(params.threadId) ? params.threadId : undefined,
              angleTag: params.angleTag,
              ctaTag: params.ctaTag,
              stepNumber: params.stepNumber,
              bookingUrlUsed: params.bookingUrlUsed,
            }),
          )
          .catch(() => null);
      }
      return { ok: true, mode: 'resend', messageId: resendRes.messageId };
    }
  }

  // 2. Fallback to Composio Gmail if available & connected
  try {
    const gmail = await getActiveComposioGmail(env);
    if (gmail) {
      const { composioProxyCall } = await import('@/lib/composio');
      const raw = buildRawRfc2822Email({
        to: params.to,
        subject: params.subject,
        body: params.body,
        inReplyTo: params.inReplyTo,
        references: params.references,
      });
      const gmailThread = params.threadId && !params.threadId.startsWith('ledger:') ? params.threadId : undefined;

      const res = await composioProxyCall({
        endpoint: '/gmail/v1/users/me/messages/send',
        method: 'POST',
        toolkitSlug: 'gmail',
        connectedAccountId: gmail.accountId,
        body: {
          raw,
          ...(gmailThread ? { threadId: gmailThread } : {}),
        },
      });
      const data = unwrapProxyData<{ id?: string; threadId?: string }>(res);
      if (env === undefined) {
        await import('@/lib/email-ledger')
          .then(({ isLedgerThreadRef, recordOutboundEmail }) =>
            recordOutboundEmail({
              toEmail: params.to,
              fromEmail: gmail.emailAddress !== 'composio-gmail' ? gmail.emailAddress : undefined,
              replyTo: params.replyTo,
              subject: params.subject,
              bodyText: params.body,
              provider: 'gmail',
              providerMessageId: data?.id || `gmail-${Date.now()}`,
              inReplyTo: params.inReplyTo,
              referencesHeader: params.references,
              gmailThreadId: data?.threadId || gmailThread,
              ledgerThreadId: params.threadId && isLedgerThreadRef(params.threadId) ? params.threadId : undefined,
              angleTag: params.angleTag,
              ctaTag: params.ctaTag,
              stepNumber: params.stepNumber,
              bookingUrlUsed: params.bookingUrlUsed,
            }),
          )
          .catch(() => null);
      }

      return { ok: true, mode: 'composio', messageId: data?.id || 'sent' };
    }
  } catch {
    // Continue to SMTP fallback
  }

  // 2. Try configured SMTP via nodemailer
  const inboxes = parseInboxConfigs(resolvedEnv);
  if (inboxes.length > 0) {
    const inbox = inboxes[params.inboxSlot ? params.inboxSlot - 1 : 0] ?? inboxes[0];
    try {
      const nodemailer = (await import('nodemailer')).default;
      const transporter = nodemailer.createTransport({
        host: inbox.smtpHost,
        port: inbox.smtpPort,
        secure: inbox.smtpPort === 465,
        auth: {
          user: inbox.user,
          pass: inbox.pass,
        },
      });

      const info = await transporter.sendMail({
        from: `"${inbox.name}" <${inbox.user}>`,
        to: params.to,
        subject: params.subject,
        text: params.body,
        html: params.html,
      });

      return { ok: true, mode: 'smtp', messageId: info.messageId };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  // 3. Try gsend verified draft if available
  try {
    const draftRes = await sendEmailReply({ to: params.to, subject: params.subject, text: params.body }, resolvedEnv);
    if (draftRes.ok) {
      return { ok: true, mode: 'gsend-draft' };
    }
  } catch {
    // no gsend
  }

  return { ok: false, error: 'No active email provider found (set INBOX_1_USER/INBOX_1_PASS or connect Composio Gmail).' };
}

export type InboxUnread = { inbox: string; unread: number; error?: string };

/** Shared IMAP client options with fail-fast timeouts: a throttled Gmail
 * connect must degrade the dashboard (error entry, zero counts), never stall
 * the render. */
export function imapClientOptions(config: InboxConfig) {
  return {
    host: config.host,
    port: config.port,
    secure: true,
    auth: { user: config.user, pass: config.pass },
    logger: false as const,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  };
}

async function unreadCount(config: InboxConfig): Promise<InboxUnread> {
  const client = new ImapFlow(imapClientOptions(config));
  try {
    await client.connect();
    const status = await client.status('INBOX', { unseen: true });
    return { inbox: config.name, unread: status.unseen ?? 0 };
  } catch (err) {
    return { inbox: config.name, unread: 0, error: err instanceof Error ? err.message : String(err) };
  } finally {
    await client.logout().catch(() => {});
  }
}

export async function unreadCounts(env?: Record<string, string | undefined>): Promise<InboxUnread[]> {
  const resolvedEnv = env ?? runtimeEnv();
  const inboxes = parseInboxConfigs(resolvedEnv);
  const gmail = await getActiveComposioGmail(env);
  if (inboxes.length === 0 && !gmail) return [];

  const tag = keyTag(JSON.stringify({ inboxes, composio: gmail?.accountId ?? null }));
  return swr(`email:unread:${tag}`, TTL.comms, async () => {
    const [imapCounts, composioCount] = await Promise.all([
      Promise.all(inboxes.map(unreadCount)),
      gmail ? fetchComposioInboxUnread(gmail.accountId, gmail.emailAddress) : Promise.resolve(null),
    ]);
    return composioCount ? [...imapCounts, composioCount] : imapCounts;
  });
}

/** Latest message envelopes across every configured inbox + Composio Gmail, for the Comms feed. */
export async function latestEmails(
  limitPerInbox = 5,
  env?: Record<string, string | undefined>,
): Promise<CommsItem[]> {
  const resolvedEnv = env ?? runtimeEnv();
  const inboxes = parseInboxConfigs(resolvedEnv);
  const gmail = await getActiveComposioGmail(env);
  if (inboxes.length === 0 && !gmail) return [];

  const tag = keyTag(JSON.stringify({ inboxes, composio: gmail?.accountId ?? null }));
  return swr(`email:latest:${tag}:${limitPerInbox}`, TTL.comms, async () => {
    const [imapItems, composioItems] = await Promise.all([
      inboxes.length > 0 ? latestEmailsLive(inboxes, limitPerInbox) : Promise.resolve([]),
      gmail ? fetchComposioRecentEmails(gmail.accountId, limitPerInbox) : Promise.resolve([]),
    ]);
    return [...imapItems, ...composioItems].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
  });
}

async function latestEmailsLive(inboxes: InboxConfig[], limitPerInbox: number): Promise<CommsItem[]> {
  const items: CommsItem[] = [];
  await Promise.all(
    inboxes.map(async (config) => {
      const client = new ImapFlow(imapClientOptions(config));
      try {
        await client.connect();
        const lock = await client.getMailboxLock('INBOX');
        try {
          const mailbox = client.mailbox;
          const exists = typeof mailbox === 'object' && mailbox ? mailbox.exists : 0;
          if (!exists) return;
          const start = Math.max(1, exists - limitPerInbox + 1);
          for await (const msg of client.fetch(`${start}:*`, { envelope: true, flags: true })) {
            const from = msg.envelope?.from?.[0];
            items.push({
              source: 'email',
              title: `${config.name} — ${from?.name || from?.address || 'unknown sender'}`,
              sender: from?.name || from?.address || 'unknown sender',
              replyTo: from?.address,
              account: config.id,
              preview: msg.envelope?.subject ?? '(no subject)',
              ts: (msg.envelope?.date ?? new Date(0)).toISOString(),
              unread: msg.flags?.has('\\Seen') ? 0 : 1,
            });
          }
        } finally {
          lock.release();
        }
      } catch {
        // inbox-level failures already surface via emailStatus; skip in feed
      } finally {
        await client.logout().catch(() => {});
      }
    }),
  );
  return items;
}

export async function emailStatus(env?: Record<string, string | undefined>): Promise<ConnectorStatus> {
  // Filming mode: scripted stand-in (lib/demo-mode.ts)
  if (isFilming()) return demoConnector('email')!;
  const resolvedEnv = env ?? runtimeEnv();
  const inboxes = parseInboxConfigs(resolvedEnv);
  const gmail = await getActiveComposioGmail(env);

  if (inboxes.length === 0 && !gmail) {
    return {
      id: 'email',
      name: 'Email Inboxes',
      kind: 'email',
      state: 'not_configured',
      detail: 'No inboxes configured. Connect Gmail via Composio or set INBOX_1_HOST / _USER / _PASS.',
      meta: { configured: 0, slots: MAX_INBOXES, composioGmail: 0 },
    };
  }

  const counts = await unreadCounts(env);
  const errors = counts.filter((c) => c.error);
  const totalUnread = counts.reduce((sum, c) => sum + c.unread, 0);

  if (counts.length > 0 && errors.length === counts.length) {
    return {
      id: 'email',
      name: 'Email Inboxes',
      kind: 'email',
      state: 'error',
      detail: `All ${counts.length} email connections failed: ${errors[0].error}`,
      meta: { configured: counts.length, composioGmail: gmail ? 1 : 0 },
    };
  }

  const detailParts: string[] = [];
  if (gmail) detailParts.push(`Composio Gmail (${gmail.emailAddress})`);
  if (inboxes.length > 0) detailParts.push(`${inboxes.length} IMAP inbox${inboxes.length > 1 ? 'es' : ''}`);
  detailParts.push(`${totalUnread} unread`);
  if (errors.length > 0) detailParts.push(`${errors.length} failing`);

  return {
    id: 'email',
    name: 'Email Inboxes',
    kind: 'email',
    state: 'connected',
    detail: detailParts.join(' · '),
    meta: { configured: counts.length, unread: totalUnread, composioGmail: gmail ? 1 : 0 },
  };
}
