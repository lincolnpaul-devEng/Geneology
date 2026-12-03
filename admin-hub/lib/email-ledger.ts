import type { CommsItem, CommsLeadRef } from '@/lib/comms';
import type { ComposioGmailMessage } from '@/lib/connectors/email';
import { getGmailThreadMessages, parseGmailAddress, searchComposioGmailMessages } from '@/lib/connectors/email';
import { resolveCred } from '@/lib/creds';
import { cleanEmailPreview } from '@/lib/email-format';
import type { ThreadMessage } from '@/lib/inbox';
import { matchEmailToLead } from '@/lib/lead-reply-agent';
import { fetchTedoraLeads, type TedoraLead } from '@/lib/tedora-leads';

export type EmailDeliveryStatus =
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'complained'
  | 'received'
  | 'failed';

export type EmailThreadStatus = 'open' | 'replied' | 'waiting' | 'bounced' | 'archived';

export type EmailThreadRecord = {
  id: number;
  thread_key: string;
  gmail_thread_id: string | null;
  lead_id: string | null;
  contact_email: string;
  contact_name: string | null;
  subject: string;
  normalized_subject: string;
  status: EmailThreadStatus;
  last_direction: 'outbound' | 'inbound';
  last_delivery_status: string | null;
  last_message_preview: string | null;
  last_message_at: string;
  unread_count: number;
  message_count: number;
  lead_temperature?: 'hot' | 'warm' | 'cold' | null;
  reply_intent?: 'interested' | 'meeting_request' | 'question' | 'objection' | 'not_interested' | 'unsubscribe' | 'out_of_office' | 'referral' | 'other' | null;
  intent_confidence?: number | null;
  intent_reason?: string | null;
  booking_link_sent?: boolean;
  booking_link_sent_at?: string | null;
  booking_url_used?: string | null;
  meeting_booked?: boolean;
  do_not_contact?: boolean;
  next_action_status?: 'reply_scheduled' | 'followup_scheduled' | 'paused' | 'completed' | 'needs_review' | null;
  next_action_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type EmailMessageRecord = {
  id: number;
  thread_id: number;
  direction: 'outbound' | 'inbound';
  provider: 'resend' | 'gmail' | 'imap' | 'smtp';
  provider_message_id: string;
  rfc_message_id: string | null;
  in_reply_to: string | null;
  references_header: string | null;
  from_email: string;
  from_name: string | null;
  to_email: string;
  reply_to: string | null;
  subject: string;
  body_text: string;
  body_html: string | null;
  delivery_status: EmailDeliveryStatus;
  delivered_at: string | null;
  opened_at: string | null;
  clicked_at: string | null;
  bounced_at: string | null;
  bounce_reason: string | null;
  sent_at: string;
  angle_tag?: string | null;
  cta_tag?: string | null;
  word_count?: number | null;
  step_number?: number | null;
  raw_events?: unknown[];
  created_at?: string;
};

export type LedgerThreadMatch = {
  thread: EmailThreadRecord;
  matchTier: 'gmail_thread_id' | 'header_id' | 'contact_subject';
};

export type SyncGmailRepliesResult = {
  ok: boolean;
  scanned: number;
  stitchedToOutbound: number;
  leadReplies: number;
  threadsUpdated: number;
  error?: string;
};

export type UnifiedEmailThreadResult = {
  ok: boolean;
  threadId: string;
  ledgerThreadId?: number;
  gmailThreadId?: string | null;
  subject: string;
  replyTo?: string;
  inReplyTo?: string;
  status?: EmailThreadStatus;
  lastDeliveryStatus?: string | null;
  leadTemperature?: 'hot' | 'warm' | 'cold' | null;
  replyIntent?: string | null;
  intentReason?: string | null;
  bookingLinkSent?: boolean;
  nextActionStatus?: string | null;
  messages: ThreadMessage[];
  lead: CommsLeadRef | null;
  error?: string;
};

const LEDGER_PREFIX = 'ledger:';

function fnv1aHex(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Strip leading `Re:`, `Fwd:`, `Fw:`, etc. repeatedly and lowercase for subject-based stitching. */
export function normalizeEmailSubject(subject: string): string {
  let s = subject.replace(/[\r\n]+/g, ' ').trim();
  if (!s) return '';
  const prefixRe = /^(?:re|fwd?|aw|sv)\s*:\s*/i;
  let prev = '';
  while (s !== prev) {
    prev = s;
    s = s.replace(prefixRe, '').trim();
  }
  const clean = s.replace(/\s+/g, ' ').trim().toLowerCase();
  return clean === '(no subject)' ? '' : clean;
}

/** Deterministic thread key for outbound Resend threads before a Gmail thread ID is linked. */
export function buildResendThreadKey(contactEmail: string, subject: string): string {
  const email = parseGmailAddress(contactEmail).email || contactEmail.trim().toLowerCase();
  const norm = normalizeEmailSubject(subject);
  return `resend:${email}:${fnv1aHex(norm || '(no subject)')}`;
}

export function extractMessageIdTokens(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const bracketMatches = trimmed.match(/<[^<>\s]+>/g);
  if (bracketMatches && bracketMatches.length > 0) {
    return Array.from(new Set(bracketMatches.map((m) => m.toLowerCase())));
  }
  return Array.from(
    new Set(
      trimmed
        .split(/\s+/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

/**
 * Option B 3-tier reply matching:
 * 1. Exact `gmail_thread_id`
 * 2. `In-Reply-To` / `References` matching a stored `rfc_message_id` or Resend `<provider_message_id>`
 * 3. Same sender email + normalized subject against an existing tracked thread
 */
export function matchInboundToExistingThread(
  inbound: Pick<ComposioGmailMessage, 'threadId' | 'fromEmail' | 'subject' | 'inReplyToHeader' | 'referencesHeader'>,
  threads: EmailThreadRecord[],
  outboundMessages: Pick<EmailMessageRecord, 'thread_id' | 'rfc_message_id' | 'provider_message_id' | 'provider'>[],
): LedgerThreadMatch | null {
  if (threads.length === 0) return null;
  const threadById = new Map<number, EmailThreadRecord>(threads.map((t) => [t.id, t]));

  // Tier 1: Exact Gmail thread link
  if (inbound.threadId) {
    const exact = threads.find((t) => t.gmail_thread_id && t.gmail_thread_id === inbound.threadId);
    if (exact) return { thread: exact, matchTier: 'gmail_thread_id' };
  }

  // Tier 2: In-Reply-To / References header tokens match stored RFC Message-ID or Resend ID
  const headerTokens = new Set([
    ...extractMessageIdTokens(inbound.inReplyToHeader),
    ...extractMessageIdTokens(inbound.referencesHeader),
  ]);
  if (headerTokens.size > 0) {
    for (const msg of outboundMessages) {
      const candidates = [
        ...extractMessageIdTokens(msg.rfc_message_id),
        ...(msg.provider === 'resend' && msg.provider_message_id
          ? [
              msg.provider_message_id.toLowerCase(),
              `<${msg.provider_message_id.toLowerCase()}@resend.dev>`,
              `<${msg.provider_message_id.toLowerCase()}@us-east-1.amazonses.com>`,
            ]
          : []),
      ];
      if (candidates.some((c) => headerTokens.has(c) || Array.from(headerTokens).some((tok) => tok.includes(c) && c.length >= 12))) {
        const matched = threadById.get(msg.thread_id);
        if (matched) return { thread: matched, matchTier: 'header_id' };
      }
    }
  }

  // Tier 3: Sender address + normalized subject
  const fromEmail = (parseGmailAddress(inbound.fromEmail).email || inbound.fromEmail).trim().toLowerCase();
  const normSubj = normalizeEmailSubject(inbound.subject);
  if (fromEmail && normSubj) {
    const byContactAndSubject = threads
      .filter(
        (t) =>
          t.status !== 'archived' &&
          t.contact_email.trim().toLowerCase() === fromEmail &&
          t.normalized_subject === normSubj,
      )
      .sort((a, b) => Date.parse(b.last_message_at) - Date.parse(a.last_message_at));
    if (byContactAndSubject.length > 0) {
      return { thread: byContactAndSubject[0], matchTier: 'contact_subject' };
    }
  }

  return null;
}

function normalizeComparableBody(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 120).toLowerCase();
}

/**
 * Merge Supabase ledger messages (carrying Resend delivery/open status) with live
 * Gmail thread messages into one chronological deduplicated list.
 */
export function mergeThreadMessages(
  ledgerMessages: EmailMessageRecord[],
  gmailMessages: ThreadMessage[],
): ThreadMessage[] {
  const result: ThreadMessage[] = ledgerMessages.map((m) => ({
    from: m.direction === 'outbound' ? 'me' : 'them',
    author: m.direction === 'outbound' ? 'You' : m.from_name || m.from_email,
    text: m.body_text,
    ts: m.sent_at,
    provider: m.provider,
    deliveryStatus: m.delivery_status,
  }));

  for (const gm of gmailMessages) {
    const gmTime = Date.parse(gm.ts);
    const gmBody = normalizeComparableBody(gm.text);
    const duplicate = result.find((existing) => {
      if (existing.from !== gm.from) return false;
      const exTime = Date.parse(existing.ts);
      const closeInTime = Number.isFinite(gmTime) && Number.isFinite(exTime) && Math.abs(gmTime - exTime) <= 180_000;
      const exBody = normalizeComparableBody(existing.text);
      return closeInTime && Boolean(gmBody) && Boolean(exBody) && (exBody === gmBody || exBody.startsWith(gmBody.slice(0, 60)) || gmBody.startsWith(exBody.slice(0, 60)));
    });
    if (!duplicate) {
      result.push({
        ...gm,
        provider: gm.provider ?? 'gmail',
      });
    } else if (gm.text.trim().length > duplicate.text.trim().length) {
      duplicate.text = gm.text;
    }
  }

  return result.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verify Resend (Svix) webhook HMAC-SHA256 signature using Web Crypto API.
 * Mirrors the exact verification logic deployed in `supabase/functions/resend-webhook`.
 */
export async function verifyResendWebhookSignature(opts: {
  secret: string;
  svixId: string;
  svixTimestamp: string;
  svixSignature: string;
  rawBody: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}): Promise<boolean> {
  const secret = opts.secret.trim();
  const svixId = opts.svixId.trim();
  const svixTimestamp = opts.svixTimestamp.trim();
  const svixSignature = opts.svixSignature.trim();
  if (!secret || !svixId || !svixTimestamp || !svixSignature) return false;

  const tsNum = Number.parseInt(svixTimestamp, 10);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = opts.toleranceSeconds ?? 300;
  if (Math.abs(nowSec - tsNum) > tolerance) return false;

  const base64Secret = secret.replace(/^whsec_/, '');
  let keyBytes: Uint8Array;
  try {
    const bin = atob(base64Secret);
    keyBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) keyBytes[i] = bin.charCodeAt(i);
  } catch {
    return false;
  }

  const encoder = new TextEncoder();
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes.buffer as ArrayBuffer,
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false,
    ['sign'],
  );
  const signedContent = `${svixId}.${svixTimestamp}.${opts.rawBody}`;
  const sigBuf = await globalThis.crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(signedContent));
  const sigBytes = new Uint8Array(sigBuf);
  let binary = '';
  for (let i = 0; i < sigBytes.byteLength; i++) binary += String.fromCharCode(sigBytes[i]);
  const expected = btoa(binary);

  const candidates = svixSignature.split(/\s+/).filter(Boolean);
  for (const part of candidates) {
    const idx = part.indexOf(',');
    if (idx === -1) continue;
    const version = part.slice(0, idx);
    const sigValue = part.slice(idx + 1);
    if (version === 'v1' && constantTimeEqual(sigValue, expected)) {
      return true;
    }
  }
  return false;
}

function supabaseRestConfig(): { url: string; key: string } | null {
  const url = (resolveCred('SUPABASE_URL', []) || resolveCred('NEXT_PUBLIC_SUPABASE_URL', []) || '').trim().replace(/\/$/, '');
  const key = (resolveCred('SUPABASE_SERVICE_ROLE_KEY', []) || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

async function sbRest<T>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T | null> {
  const cfg = supabaseRestConfig();
  if (!cfg) return null;

  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    const msg = await res.text().catch(() => String(res.status));
    throw new Error(`Supabase REST ${res.status}: ${msg.slice(0, 240)}`);
  }

  const text = await res.text().catch(() => '');
  if (!text) return null;
  return JSON.parse(text) as T;
}

export function isLedgerThreadRef(threadId: string | undefined | null): boolean {
  return Boolean(threadId && threadId.startsWith(LEDGER_PREFIX));
}

export function parseLedgerThreadId(threadRef: string): number | null {
  if (!threadRef.startsWith(LEDGER_PREFIX)) return null;
  const n = Number.parseInt(threadRef.slice(LEDGER_PREFIX.length), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Record any outbound email sent via Resend or Composio Gmail in `email_threads` + `email_messages`
 * so the agent and `/inbox` always see sent outreach alongside prospect replies.
 */
export async function recordOutboundEmail(params: {
  toEmail: string;
  toName?: string | null;
  fromEmail?: string | null;
  fromName?: string | null;
  replyTo?: string | null;
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  provider: 'resend' | 'gmail' | 'imap' | 'smtp';
  providerMessageId: string;
  rfcMessageId?: string | null;
  inReplyTo?: string | null;
  referencesHeader?: string | null;
  gmailThreadId?: string | null;
  ledgerThreadId?: string | number | null;
  leadId?: string | null;
  sentAt?: string;
  angleTag?: string | null;
  ctaTag?: string | null;
  stepNumber?: number | null;
  bookingUrlUsed?: string | null;
}): Promise<{ threadId: number; messageId: number } | null> {
  if (!supabaseRestConfig()) return null;

  try {
    const parsedTo = parseGmailAddress(params.toEmail);
    const contactEmail = parsedTo.email || params.toEmail.trim().toLowerCase();
    if (!contactEmail) return null;

    const parsedFrom = params.fromEmail ? parseGmailAddress(params.fromEmail) : { name: '', email: '' };
    const defaultFromEmail = resolveCred('RESEND_FROM_EMAIL', [])?.trim() || 'lincoln@tedoraltd.com';
    const defaultFromName = resolveCred('RESEND_FROM_NAME', [])?.trim() || 'Tedora Limited';
    const fromEmail = parsedFrom.email || defaultFromEmail;
    const fromName = params.fromName?.trim() || parsedFrom.name || defaultFromName;

    const cleanSubject = params.subject.replace(/[\r\n]+/g, ' ').trim() || '(no subject)';
    const normSubject = normalizeEmailSubject(cleanSubject);
    const nowIso = params.sentAt || new Date().toISOString();

    let leadId = params.leadId ?? null;
    let contactName = params.toName?.trim() || parsedTo.name || null;
    if (!leadId || !contactName) {
      const leads = await fetchTedoraLeads().catch(() => [] as TedoraLead[]);
      const hit = matchEmailToLead(contactEmail, leads);
      if (hit) {
        if (!leadId) leadId = hit.lead.id;
        if (!contactName) contactName = hit.lead.client_name || hit.lead.company_name || null;
      }
    }

    let thread: EmailThreadRecord | null = null;
    const explicitLedgerId =
      typeof params.ledgerThreadId === 'number'
        ? params.ledgerThreadId
        : typeof params.ledgerThreadId === 'string'
          ? parseLedgerThreadId(params.ledgerThreadId) ?? (Number.parseInt(params.ledgerThreadId, 10) || null)
          : null;

    if (explicitLedgerId) {
      const rows = await sbRest<EmailThreadRecord[]>(
        `email_threads?id=eq.${explicitLedgerId}&limit=1`,
      );
      thread = rows?.[0] ?? null;
    }

    const cleanGmailThreadId =
      params.gmailThreadId && !isLedgerThreadRef(params.gmailThreadId)
        ? params.gmailThreadId.trim()
        : null;

    if (!thread && cleanGmailThreadId) {
      const rows = await sbRest<EmailThreadRecord[]>(
        `email_threads?gmail_thread_id=eq.${encodeURIComponent(cleanGmailThreadId)}&limit=1`,
      );
      thread = rows?.[0] ?? null;
    }

    const threadKey = cleanGmailThreadId
      ? `gmail:${cleanGmailThreadId}`
      : buildResendThreadKey(contactEmail, cleanSubject);

    if (!thread) {
      const existingByContactAndSubject = await sbRest<EmailThreadRecord[]>(
        `email_threads?contact_email=eq.${encodeURIComponent(contactEmail)}&normalized_subject=eq.${encodeURIComponent(normSubject)}&status=neq.archived&order=last_message_at.desc&limit=1`,
      );
      thread = existingByContactAndSubject?.[0] ?? null;
    }

    if (!thread) {
      const byKey = await sbRest<EmailThreadRecord[]>(
        `email_threads?thread_key=eq.${encodeURIComponent(threadKey)}&limit=1`,
      );
      thread = byKey?.[0] ?? null;
    }

    const preview = cleanEmailPreview(params.bodyText).slice(0, 220);
    const { containsBookingUrl } = await import('@/lib/email-autonomy');
    const sentBookingLink = containsBookingUrl(params.bodyText, params.bookingUrlUsed);
    const wordCount = params.bodyText.trim().split(/\s+/).filter(Boolean).length;

    if (!thread) {
      const created = await sbRest<EmailThreadRecord[]>('email_threads', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: {
          thread_key: threadKey,
          gmail_thread_id: cleanGmailThreadId,
          lead_id: leadId,
          contact_email: contactEmail,
          contact_name: contactName,
          subject: cleanSubject,
          normalized_subject: normSubject,
          status: 'waiting',
          last_direction: 'outbound',
          last_delivery_status: 'sent',
          last_message_preview: preview,
          last_message_at: nowIso,
          unread_count: 0,
          message_count: 1,
          ...(sentBookingLink
            ? {
                booking_link_sent: true,
                booking_link_sent_at: nowIso,
                ...(params.bookingUrlUsed ? { booking_url_used: params.bookingUrlUsed } : {}),
              }
            : {}),
          updated_at: nowIso,
        },
      });
      thread = created?.[0] ?? null;
    } else {
      await sbRest(`email_threads?id=eq.${thread.id}`, {
        method: 'PATCH',
        body: {
          ...(cleanGmailThreadId && !thread.gmail_thread_id ? { gmail_thread_id: cleanGmailThreadId } : {}),
          ...(leadId && !thread.lead_id ? { lead_id: leadId } : {}),
          ...(contactName && !thread.contact_name ? { contact_name: contactName } : {}),
          status: 'waiting',
          last_direction: 'outbound',
          last_delivery_status: 'sent',
          last_message_preview: preview,
          last_message_at: nowIso,
          unread_count: 0,
          message_count: (thread.message_count || 0) + 1,
          ...(sentBookingLink && !thread.booking_link_sent
            ? {
                booking_link_sent: true,
                booking_link_sent_at: nowIso,
                ...(params.bookingUrlUsed ? { booking_url_used: params.bookingUrlUsed } : {}),
              }
            : {}),
          updated_at: nowIso,
        },
      });
    }

    if (!thread) return null;

    const rfcId =
      params.rfcMessageId?.trim() ||
      (params.provider === 'resend' && params.providerMessageId && !params.providerMessageId.startsWith('<')
        ? `<${params.providerMessageId}@resend.dev>`
        : null);

    const insertedMsgs = await sbRest<EmailMessageRecord[]>(
      'email_messages?on_conflict=provider,provider_message_id',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: {
          thread_id: thread.id,
          direction: 'outbound',
          provider: params.provider,
          provider_message_id: params.providerMessageId || `local-${Date.now()}`,
          rfc_message_id: rfcId,
          in_reply_to: params.inReplyTo?.trim() || null,
          references_header: params.referencesHeader?.trim() || null,
          from_email: fromEmail,
          from_name: fromName,
          to_email: contactEmail,
          reply_to: params.replyTo?.trim() || fromEmail,
          subject: cleanSubject,
          body_text: params.bodyText,
          body_html: params.bodyHtml ?? null,
          delivery_status: 'sent',
          angle_tag: params.angleTag ?? null,
          cta_tag: params.ctaTag ?? null,
          word_count: wordCount,
          step_number: params.stepNumber ?? null,
          sent_at: nowIso,
        },
      },
    );

    return {
      threadId: thread.id,
      messageId: insertedMsgs?.[0]?.id ?? 0,
    };
  } catch (err) {
    console.warn('[email-ledger] recordOutboundEmail skipped:', (err as Error).message);
    return null;
  }
}

/**
 * Option B sync: scans connected Gmail inbox via Composio, matches inbound replies back to
 * Resend-sent threads (by `gmail_thread_id`, `In-Reply-To`/`References`, or sender+subject)
 * as well as known CRM leads, and stores them in the unified email ledger.
 */
export async function syncGmailRepliesToLedger(opts?: { limit?: number }): Promise<SyncGmailRepliesResult> {
  if (!supabaseRestConfig()) {
    return {
      ok: false,
      scanned: 0,
      stitchedToOutbound: 0,
      leadReplies: 0,
      threadsUpdated: 0,
      error: 'Supabase service credentials are not configured',
    };
  }

  try {
    const limit = Math.max(1, Math.min(opts?.limit ?? 30, 40));
    const [messages, leads, existingThreads, existingMessages] = await Promise.all([
      searchComposioGmailMessages('in:inbox -from:me', limit),
      fetchTedoraLeads().catch(() => [] as TedoraLead[]),
      sbRest<EmailThreadRecord[]>('email_threads?order=last_message_at.desc&limit=200').then((r) => r ?? []),
      sbRest<Pick<EmailMessageRecord, 'id' | 'thread_id' | 'provider' | 'provider_message_id' | 'rfc_message_id'>[]>(
        'email_messages?select=id,thread_id,provider,provider_message_id,rfc_message_id&order=sent_at.desc&limit=400',
      ).then((r) => r ?? []),
    ]);

    const seenGmailIds = new Set(
      existingMessages
        .filter((m) => m.provider === 'gmail')
        .map((m) => m.provider_message_id),
    );
    const outboundRefs = existingMessages.map((m) => ({
      thread_id: m.thread_id,
      provider: m.provider,
      provider_message_id: m.provider_message_id,
      rfc_message_id: m.rfc_message_id,
    }));

    const selfEmail = (resolveCred('RESEND_FROM_EMAIL', []) || '').trim().toLowerCase();
    let stitchedToOutbound = 0;
    let leadReplies = 0;
    const touchedThreadIds = new Set<number>();

    // Process oldest to newest so final thread state reflects the latest message.
    const chronological = [...messages].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

    for (const email of chronological) {
      if (!email.id || !email.fromEmail) continue;
      if (selfEmail && email.fromEmail.toLowerCase() === selfEmail) continue;

      const leadHit = matchEmailToLead(email.fromEmail, leads);
      const match = matchInboundToExistingThread(email, existingThreads, outboundRefs);

      if (!match && !leadHit) {
        continue;
      }

      let thread: EmailThreadRecord | null = match?.thread ?? null;
      const nowIso = email.date || new Date().toISOString();
      const normSubject = normalizeEmailSubject(email.subject);
      const preview = cleanEmailPreview(email.body || email.snippet || email.subject).slice(0, 220);

      if (!thread && leadHit) {
        const key = `gmail:${email.threadId}`;
        const created = await sbRest<EmailThreadRecord[]>('email_threads?on_conflict=thread_key', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
          body: {
            thread_key: key,
            gmail_thread_id: email.threadId,
            lead_id: leadHit.lead.id,
            contact_email: email.fromEmail,
            contact_name: email.fromName || leadHit.lead.client_name,
            subject: email.subject || '(no subject)',
            normalized_subject: normSubject,
            status: 'replied',
            last_direction: 'inbound',
            last_delivery_status: 'received',
            last_message_preview: preview,
            last_message_at: nowIso,
            unread_count: email.unread ? 1 : 0,
            message_count: 1,
            updated_at: nowIso,
          },
        });
        thread = created?.[0] ?? null;
        if (thread) {
          existingThreads.push(thread);
          leadReplies++;
        }
      }

      if (!thread) continue;

      const alreadyStored = seenGmailIds.has(email.id);
      if (!alreadyStored) {
        await sbRest('email_messages?on_conflict=provider,provider_message_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: {
            thread_id: thread.id,
            direction: 'inbound',
            provider: 'gmail',
            provider_message_id: email.id,
            rfc_message_id: email.messageIdHeader ?? null,
            in_reply_to: email.inReplyToHeader ?? null,
            references_header: email.referencesHeader ?? null,
            from_email: email.fromEmail,
            from_name: email.fromName || null,
            to_email: email.to || selfEmail || 'lincoln@tedoraltd.com',
            reply_to: email.fromEmail,
            subject: email.subject || thread.subject,
            body_text: email.body || email.snippet || '',
            delivery_status: 'received',
            sent_at: nowIso,
          },
        });
        seenGmailIds.add(email.id);

        if (match) stitchedToOutbound++;
        else if (leadHit) leadReplies++;
      }

      const incomingTs = Date.parse(nowIso);
      const currentTs = Date.parse(thread.last_message_at);
      const isNewer = !Number.isFinite(currentTs) || (Number.isFinite(incomingTs) && incomingTs >= currentTs);

      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (email.threadId && !thread.gmail_thread_id) {
        patch.gmail_thread_id = email.threadId;
        thread.gmail_thread_id = email.threadId;
      }
      if (leadHit && !thread.lead_id) {
        patch.lead_id = leadHit.lead.id;
        thread.lead_id = leadHit.lead.id;
      }
      if (isNewer) {
        patch.status = 'replied';
        patch.last_direction = 'inbound';
        patch.last_delivery_status = 'received';
        patch.last_message_preview = preview;
        patch.last_message_at = nowIso;
        patch.unread_count = email.unread ? 1 : 0;
        thread.status = 'replied';
        thread.last_direction = 'inbound';
        thread.last_delivery_status = 'received';
        thread.last_message_at = nowIso;
        thread.unread_count = email.unread ? 1 : 0;
      }
      if (!alreadyStored) {
        thread.message_count = (thread.message_count || 0) + 1;
        patch.message_count = thread.message_count;
      }

      await sbRest(`email_threads?id=eq.${thread.id}`, {
        method: 'PATCH',
        body: patch,
      });
      touchedThreadIds.add(thread.id);

      if (!alreadyStored || !thread.reply_intent) {
        await import('@/lib/email-autonomy')
          .then(({ handleClassifiedReply }) =>
            handleClassifiedReply({
              threadId: thread.id,
              gmailThreadId: thread.gmail_thread_id,
              contactEmail: email.fromEmail,
              contactName: email.fromName || thread.contact_name,
              subject: email.subject || thread.subject,
              latestBody: email.body || email.snippet || '',
              inReplyTo: email.messageIdHeader ?? null,
            }),
          )
          .catch(() => null);
      }
    }

    return {
      ok: true,
      scanned: messages.length,
      stitchedToOutbound,
      leadReplies,
      threadsUpdated: touchedThreadIds.size,
    };
  } catch (err) {
    return {
      ok: false,
      scanned: 0,
      stitchedToOutbound: 0,
      leadReplies: 0,
      threadsUpdated: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function listTrackedEmailThreads(opts?: {
  limit?: number;
  status?: EmailThreadStatus;
  leadId?: string;
}): Promise<EmailThreadRecord[]> {
  if (!supabaseRestConfig()) return [];
  try {
    const limit = Math.max(1, Math.min(opts?.limit ?? 40, 100));
    const filters = ['order=last_message_at.desc', `limit=${limit}`];
    if (opts?.status) filters.push(`status=eq.${encodeURIComponent(opts.status)}`);
    if (opts?.leadId) filters.push(`lead_id=eq.${encodeURIComponent(opts.leadId)}`);
    const rows = await sbRest<EmailThreadRecord[]>(`email_threads?${filters.join('&')}`);
    return rows ?? [];
  } catch {
    return [];
  }
}

/** Expose tracked email threads (Resend outbound + stitched replies) as `/inbox` feed items. */
export async function listLedgerThreadsAsCommsItems(limit = 40): Promise<CommsItem[]> {
  const rows = await listTrackedEmailThreads({ limit });
  return rows
    .filter((r) => r.status !== 'archived')
    .map((r): CommsItem => {
      const displayName = r.contact_name?.trim() || r.contact_email;
      const threadId = r.gmail_thread_id || `${LEDGER_PREFIX}${r.id}`;
      return {
        source: 'email',
        title: r.contact_email ? `${displayName} — ${r.contact_email}` : displayName,
        sender: displayName,
        replyTo: r.contact_email,
        account: r.gmail_thread_id ? 'Resend · Gmail' : 'Resend',
        preview: r.subject || r.last_message_preview || '(no subject)',
        ts: r.last_message_at,
        unread: r.unread_count ?? 0,
        threadId,
        lastDirection: r.last_direction,
        deliveryStatus: r.last_delivery_status ?? undefined,
        leadTemperature: r.lead_temperature ?? undefined,
        replyIntent: r.reply_intent ?? undefined,
        intentReason: r.intent_reason ?? undefined,
        bookingLinkSent: Boolean(r.booking_link_sent),
        nextActionStatus: r.next_action_status ?? undefined,
      };
    });
}

/**
 * Load one complete email thread across Supabase `email_ledger` (Resend sent + delivery events)
 * and live Composio Gmail (`getGmailThreadMessages`), deduplicated and chronologically ordered.
 */
export async function getUnifiedEmailThread(threadRef: string): Promise<UnifiedEmailThreadResult> {
  const cleanRef = threadRef.trim();
  if (!cleanRef) {
    return { ok: false, threadId: '', subject: '', messages: [], lead: null, error: 'threadId required' };
  }

  const ledgerId = parseLedgerThreadId(cleanRef);
  let threadRow: EmailThreadRecord | null = null;
  let ledgerMessages: EmailMessageRecord[] = [];

  if (supabaseRestConfig()) {
    try {
      if (ledgerId) {
        const rows = await sbRest<EmailThreadRecord[]>(`email_threads?id=eq.${ledgerId}&limit=1`);
        threadRow = rows?.[0] ?? null;
      } else {
        const rows = await sbRest<EmailThreadRecord[]>(
          `email_threads?gmail_thread_id=eq.${encodeURIComponent(cleanRef)}&limit=1`,
        );
        threadRow = rows?.[0] ?? null;
      }

      if (threadRow) {
        const msgs = await sbRest<EmailMessageRecord[]>(
          `email_messages?thread_id=eq.${threadRow.id}&order=sent_at.asc&limit=100`,
        );
        ledgerMessages = msgs ?? [];
      }
    } catch {
      // fall back cleanly to Gmail thread fetch below
    }
  }

  const gmailThreadId = threadRow?.gmail_thread_id || (!ledgerId ? cleanRef : null);
  const [gmailThread, leads] = await Promise.all([
    gmailThreadId ? getGmailThreadMessages(gmailThreadId) : Promise.resolve(null),
    fetchTedoraLeads().catch(() => [] as TedoraLead[]),
  ]);

  if (!threadRow && (!gmailThread || !gmailThread.ok)) {
    return {
      ok: false,
      threadId: cleanRef,
      subject: '',
      messages: [],
      lead: null,
      error: gmailThread?.error || 'Email thread not found',
    };
  }

  const mergedMessages = mergeThreadMessages(ledgerMessages, gmailThread?.ok ? gmailThread.messages : []);
  const latestRfc = [...ledgerMessages]
    .reverse()
    .find((m) => m.rfc_message_id)?.rfc_message_id ?? undefined;
  const replyTo = gmailThread?.replyTo || threadRow?.contact_email;
  const matchedLead = threadRow?.lead_id
    ? leads.find((l) => l.id === threadRow.lead_id) ?? (replyTo ? matchEmailToLead(replyTo, leads)?.lead ?? null : null)
    : replyTo
      ? matchEmailToLead(replyTo, leads)?.lead ?? null
      : null;

  return {
    ok: true,
    threadId: cleanRef,
    ledgerThreadId: threadRow?.id,
    gmailThreadId,
    subject: gmailThread?.subject || threadRow?.subject || '(no subject)',
    replyTo,
    inReplyTo: gmailThread?.inReplyTo || latestRfc,
    status: threadRow?.status,
    lastDeliveryStatus: threadRow?.last_delivery_status,
    leadTemperature: threadRow?.lead_temperature ?? null,
    replyIntent: threadRow?.reply_intent ?? null,
    intentReason: threadRow?.intent_reason ?? null,
    bookingLinkSent: Boolean(threadRow?.booking_link_sent),
    nextActionStatus: threadRow?.next_action_status ?? null,
    messages: mergedMessages,
    lead: matchedLead
      ? {
          id: matchedLead.id,
          name: matchedLead.client_name,
          company: matchedLead.company_name,
          status: matchedLead.status,
        }
      : null,
  };
}
