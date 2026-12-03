import { getActiveComposioAccount, composioProxyCall } from '@/lib/composio';
import { sendEmailDirect } from '@/lib/connectors/email';
import { chat as llmChat } from '@/lib/connectors/llm';
import { resolveCred } from '@/lib/creds';
import type { EmailMessageRecord, EmailThreadRecord } from '@/lib/email-ledger';
import { createManualLearningRule, getEmailLearningSnapshot } from '@/lib/email-learning';
import type { ThreadMessage } from '@/lib/inbox';
import { draftReplyForThread, matchEmailToLead } from '@/lib/lead-reply-agent';
import { getSetting, setSetting } from '@/lib/settings-store';
import { fetchTedoraLeads, type TedoraLead } from '@/lib/tedora-leads';

export type LeadTemperature = 'hot' | 'warm' | 'cold';

export type ReplyIntent =
  | 'interested'
  | 'meeting_request'
  | 'question'
  | 'objection'
  | 'not_interested'
  | 'unsubscribe'
  | 'out_of_office'
  | 'referral'
  | 'other';

export type NextActionStatus =
  | 'reply_scheduled'
  | 'followup_scheduled'
  | 'paused'
  | 'completed'
  | 'needs_review';

export type ReplyClassification = {
  intent: ReplyIntent;
  temperature: LeadTemperature;
  confidence: number;
  reason: string;
  doNotContact: boolean;
  returnDateISO?: string | null;
};

export type EmailSequenceRecord = {
  id: number;
  thread_id: number | null;
  lead_id: string | null;
  contact_email: string;
  contact_name: string | null;
  campaign_name: string;
  status: 'active' | 'paused' | 'replied' | 'completed' | 'bounced' | 'unsubscribed';
  mode: 'copilot' | 'autopilot';
  current_step: number;
  max_steps: number;
  step_delays_days: number[];
  angle_tag: string;
  cta_tag: string;
  subject_seed: string;
  pending_subject: string | null;
  pending_body: string | null;
  pending_includes_booking_link: boolean;
  next_send_at: string;
  last_sent_at: string | null;
  pause_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type WinningAngleMetric = {
  angleTag: string;
  ctaTag: string;
  sent: number;
  replies: number;
  interested: number;
  replyRate: number;
  interestedRate: number;
};

export type EmailSelfEvaluationRecord = {
  id: number;
  window_start: string;
  window_end: string;
  emails_sent: number;
  delivered_count: number;
  opened_count: number;
  bounced_count: number;
  replied_count: number;
  interested_count: number;
  not_interested_count: number;
  booking_links_sent: number;
  draft_approval_rate: number;
  avg_edit_ratio: number;
  winning_angles: WinningAngleMetric[];
  summary: string;
  recommendations: string[];
  rules_promoted: number;
  created_at: string;
};

export type AutonomyConfig = {
  mode: 'copilot' | 'autopilot';
  dailyCap: number;
  autoBook: boolean;
  bookingUrl: string;
};

export type AutonomySnapshot = {
  config: AutonomyConfig;
  bookingSource: 'settings' | 'calendly' | 'none';
  stats: {
    hotThreads: number;
    notInterestedThreads: number;
    bookingLinksSent: number;
    replyScheduledCount: number;
    activeSequences: number;
    sentToday: number;
  };
  sequences: EmailSequenceRecord[];
  evaluations: EmailSelfEvaluationRecord[];
  lastCronTick: string | null;
};

const SAFE_COLD_ANGLES: Array<{ angleTag: string; ctaTag: string }> = [
  { angleTag: 'direct_question', ctaTag: 'soft_question' },
  { angleTag: 'workflow_pain', ctaTag: 'interest_check' },
  { angleTag: 'case_study', ctaTag: 'soft_question' },
  { angleTag: 'permission_check', ctaTag: 'open_ended' },
];

const UNSUBSCRIBE_RE =
  /\b(unsubscribe|remove me|take me off|stop emailing|opt[\s-]?out|do not contact|don't email|do not email|stop contacting)\b/i;

const NOT_INTERESTED_RE =
  /\b(not interested|no thanks|no thank you|not a fit|pass for now|not looking right now|not at this time|already have a provider|we're good|we are good|no need at the moment|please close my file)\b/i;

const OOO_RE =
  /\b(out of office|automatic reply|auto-?reply|away from the office|on annual leave|on vacation|limited access to email)\b/i;

const GENERIC_BOOKING_URL_RE =
  /https?:\/\/(?:www\.)?(?:calendly\.com|cal\.com|savvycal\.com|tidycal\.com|meetings\.hubspot\.com|acuityscheduling\.com|oncehub\.com)\/[^\s<>"')\]]+/gi;

const REPLY_INTENTS: readonly ReplyIntent[] = [
  'interested',
  'meeting_request',
  'question',
  'objection',
  'not_interested',
  'unsubscribe',
  'out_of_office',
  'referral',
  'other',
];

function extractReturnDateIso(text: string): string | null {
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    const parsed = Date.parse(`${isoMatch[1]}T09:00:00Z`);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  }
  const monthMatch = text.match(
    /\b(?:back|returning|return)\s+(?:on\s+)?((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,\s*20\d{2})?)/i,
  );
  if (monthMatch) {
    const candidate = /\d{4}/.test(monthMatch[1])
      ? monthMatch[1]
      : `${monthMatch[1]}, ${new Date().getFullYear()}`;
    const parsed = Date.parse(`${candidate} 09:00:00 UTC`);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  }
  return null;
}

/** Deterministic pre-LLM classifier for clear opt-outs, explicit rejections, and OOO auto-replies. */
export function detectDeterministicIntent(text: string): ReplyClassification | null {
  const clean = text.trim();
  if (!clean) return null;

  if (UNSUBSCRIBE_RE.test(clean)) {
    return {
      intent: 'unsubscribe',
      temperature: 'cold',
      confidence: 0.99,
      reason: 'Prospect asked to unsubscribe or stop contact',
      doNotContact: true,
    };
  }

  if (NOT_INTERESTED_RE.test(clean)) {
    return {
      intent: 'not_interested',
      temperature: 'cold',
      confidence: 0.96,
      reason: 'Prospect explicitly declined interest',
      doNotContact: true,
    };
  }

  if (OOO_RE.test(clean)) {
    return {
      intent: 'out_of_office',
      temperature: 'warm',
      confidence: 0.97,
      reason: 'Automatic out-of-office reply detected',
      doNotContact: false,
      returnDateISO: extractReturnDateIso(clean),
    };
  }

  return null;
}

/** Parse LLM semantic classification JSON safely into typed Explee badges & intent. */
export function parseIntentClassifierResponse(raw: string): ReplyClassification {
  let text = raw.trim();
  const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
  if (fenced) text = fenced[1].trim();
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first !== -1 && last > first) text = text.slice(first, last + 1);

  try {
    const parsed = JSON.parse(text) as {
      intent?: unknown;
      temperature?: unknown;
      confidence?: unknown;
      reason?: unknown;
    };
    const rawIntent = typeof parsed.intent === 'string' ? parsed.intent.trim().toLowerCase() : 'other';
    const intent = REPLY_INTENTS.includes(rawIntent as ReplyIntent) ? (rawIntent as ReplyIntent) : 'other';
    const rawTemp = typeof parsed.temperature === 'string' ? parsed.temperature.trim().toLowerCase() : '';
    const temperature: LeadTemperature =
      rawTemp === 'hot' || rawTemp === 'warm' || rawTemp === 'cold'
        ? rawTemp
        : intent === 'interested' || intent === 'meeting_request'
          ? 'hot'
          : intent === 'not_interested' || intent === 'unsubscribe'
            ? 'cold'
            : 'warm';
    const confNum = typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence) ? parsed.confidence : 0.7;
    const confidence = Math.max(0, Math.min(1, Math.round(confNum * 100) / 100));
    const doNotContact = intent === 'unsubscribe' || intent === 'not_interested';
    const reason =
      typeof parsed.reason === 'string' && parsed.reason.trim()
        ? parsed.reason.trim().slice(0, 220)
        : `Classified as ${intent}`;

    return { intent, temperature, confidence, reason, doNotContact };
  } catch {
    return {
      intent: 'other',
      temperature: 'warm',
      confidence: 0.5,
      reason: 'Could not classify reply clearly',
      doNotContact: false,
    };
  }
}

/**
 * HARD BOOKING GATE: a booking link may ONLY be sent when the prospect actually
 * expressed interest (`interested` or `meeting_request`), is marked `hot`, has
 * confidence >= 0.72, is not suppressed, and hasn't already been sent the link.
 */
export function isBookingLinkEligible(
  classification: Pick<ReplyClassification, 'intent' | 'temperature' | 'confidence' | 'doNotContact'>,
  alreadySent = false,
): boolean {
  if (alreadySent || classification.doNotContact) return false;
  if (classification.temperature !== 'hot') return false;
  if (classification.confidence < 0.72) return false;
  return classification.intent === 'interested' || classification.intent === 'meeting_request';
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Detect whether an email body contains any scheduling/booking link. */
export function containsBookingUrl(text: string, configuredUrl?: string | null): boolean {
  if (!text) return false;
  if (configuredUrl && configuredUrl.trim() && text.toLowerCase().includes(configuredUrl.trim().toLowerCase())) {
    return true;
  }
  GENERIC_BOOKING_URL_RE.lastIndex = 0;
  return GENERIC_BOOKING_URL_RE.test(text);
}

/**
 * Enforce booking gate on outgoing copy: when `eligible` is false, remove any
 * configured or third-party scheduling URL so cold/uninterested/questioning leads
 * never receive an unsolicited calendar link.
 */
export function stripBookingLinksIfIneligible(
  body: string,
  bookingUrl: string | null | undefined,
  eligible: boolean,
): string {
  if (eligible) return body;
  let cleaned = body;
  if (bookingUrl && bookingUrl.trim()) {
    const customRe = new RegExp(escapeRegExp(bookingUrl.trim()), 'gi');
    cleaned = cleaned.replace(customRe, '');
  }
  cleaned = cleaned.replace(GENERIC_BOOKING_URL_RE, '');
  return cleaned
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Pick next sequence strategy: 80% winning angle (never `booking_link` on cold steps), 20% exploration. */
export function selectNextStrategy(
  latestEval: EmailSelfEvaluationRecord | null,
  rand = Math.random(),
): { angleTag: string; ctaTag: string } {
  const winners = (latestEval?.winning_angles ?? []).filter(
    (w) => w.ctaTag !== 'booking_link' && w.sent > 0,
  );
  if (winners.length > 0 && rand < 0.8) {
    const sorted = [...winners].sort((a, b) => b.interestedRate - a.interestedRate || b.replyRate - a.replyRate);
    return { angleTag: sorted[0].angleTag, ctaTag: sorted[0].ctaTag };
  }
  const idx = Math.floor((rand * 100) % SAFE_COLD_ANGLES.length);
  return SAFE_COLD_ANGLES[Math.abs(idx)] ?? SAFE_COLD_ANGLES[0];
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
    const err = await res.text().catch(() => String(res.status));
    throw new Error(`Supabase REST ${res.status}: ${err.slice(0, 240)}`);
  }
  const txt = await res.text().catch(() => '');
  return txt ? (JSON.parse(txt) as T) : null;
}

/** Resolve booking URL from `BOOKING_LINK_URL` or connected Composio Calendly account. */
export async function resolveBookingUrl(): Promise<{
  url: string | null;
  source: 'settings' | 'calendly' | 'none';
}> {
  const configured = ((await getSetting('BOOKING_LINK_URL')) || resolveCred('BOOKING_LINK_URL', []) || '').trim();
  if (configured) {
    return { url: configured, source: 'settings' };
  }

  try {
    const acc = await getActiveComposioAccount('calendly');
    if (acc && acc.status === 'ACTIVE') {
      const raw = await composioProxyCall({
        endpoint: '/users/me',
        method: 'GET',
        toolkitSlug: 'calendly',
        connectedAccountId: acc.id,
      });
      const payload = ((raw as { data?: unknown })?.data ?? raw) as {
        resource?: { scheduling_url?: string };
      };
      const calUrl = payload?.resource?.scheduling_url?.trim();
      if (calUrl) {
        await setSetting('BOOKING_LINK_URL', calUrl).catch(() => {});
        return { url: calUrl, source: 'calendly' };
      }
    }
  } catch {
    // optional Calendly fallback
  }

  return { url: null, source: 'none' };
}

export async function getAutonomyConfig(): Promise<AutonomyConfig> {
  const [rawMode, rawCap, rawAutoBook, resolvedBooking] = await Promise.all([
    getSetting('AUTONOMY_MODE'),
    getSetting('AUTONOMY_DAILY_CAP'),
    getSetting('AUTONOMY_AUTO_BOOK'),
    resolveBookingUrl(),
  ]);
  const capParsed = Number.parseInt(rawCap ?? '20', 10);
  return {
    mode: rawMode === 'autopilot' ? 'autopilot' : 'copilot',
    dailyCap: Number.isFinite(capParsed) && capParsed > 0 ? Math.min(capParsed, 200) : 20,
    autoBook: rawAutoBook !== '0',
    bookingUrl: resolvedBooking.url ?? '',
  };
}

export async function saveAutonomyConfig(patch: Partial<AutonomyConfig>): Promise<AutonomyConfig> {
  if (patch.mode === 'copilot' || patch.mode === 'autopilot') {
    await setSetting('AUTONOMY_MODE', patch.mode);
  }
  if (typeof patch.dailyCap === 'number' && Number.isFinite(patch.dailyCap)) {
    const clamped = Math.max(1, Math.min(200, Math.round(patch.dailyCap)));
    await setSetting('AUTONOMY_DAILY_CAP', String(clamped));
  }
  if (typeof patch.autoBook === 'boolean') {
    await setSetting('AUTONOMY_AUTO_BOOK', patch.autoBook ? '1' : '0');
  }
  if (typeof patch.bookingUrl === 'string') {
    await setSetting('BOOKING_LINK_URL', patch.bookingUrl.trim());
  }
  return await getAutonomyConfig();
}

/** Read full email reply content and classify prospect interest (`Hot`, `Not Interested`, etc.). */
export async function classifyProspectReply(params: {
  subject: string;
  latestBody: string;
  history?: ThreadMessage[];
}): Promise<ReplyClassification> {
  const deterministic = detectDeterministicIntent(params.latestBody);
  if (deterministic) return deterministic;

  const historySnippet = (params.history ?? [])
    .slice(-4)
    .map((m) => `[${m.from === 'me' ? 'Us' : 'Prospect'}] ${m.text.slice(0, 400)}`)
    .join('\n');

  const system = [
    'You classify B2B email replies from prospects just like Explee does.',
    'Carefully distinguish true buying interest from polite declines, vague questions, or out-of-office messages.',
    'Rules:',
    '- Mark intent="interested" + temperature="hot" ONLY when the prospect wants to talk, see a demo/proposal, explore working together, or asks about pricing/next steps positively.',
    '- Mark intent="meeting_request" + temperature="hot" when they explicitly ask for a call, times, or a booking link.',
    '- Mark intent="not_interested" + temperature="cold" if they decline, say no budget/not now/already solved, even politely.',
    '- Mark intent="question" + temperature="warm" if they ask a clarification question without yet asking for a call.',
    '- Output strictly valid JSON: {"intent":"interested|meeting_request|question|objection|not_interested|unsubscribe|out_of_office|referral|other","temperature":"hot|warm|cold","confidence":0.0_to_1.0,"reason":"under 100 chars"}',
  ].join('\n');

  const user = [
    `Subject: ${params.subject}`,
    ...(historySnippet ? ['', 'Recent conversation:', historySnippet] : []),
    '',
    'Latest reply from prospect:',
    params.latestBody.slice(0, 2000),
  ].join('\n');

  try {
    const res = await llmChat({
      system,
      messages: [{ role: 'user', content: user }],
    });
    return parseIntentClassifierResponse(res.text);
  } catch {
    return {
      intent: 'other',
      temperature: 'warm',
      confidence: 0.5,
      reason: 'Pending manual review (classifier unavailable)',
      doNotContact: false,
    };
  }
}

/**
 * Classify a newly arrived inbound email reply, update Explee thread badges,
 * stop any active outreach sequences, and queue/send a booking-link reply ONLY
 * if the prospect is genuinely interested (`Hot` + `interested`/`meeting_request`).
 */
export async function handleClassifiedReply(params: {
  threadId: number;
  gmailThreadId?: string | null;
  contactEmail: string;
  contactName?: string | null;
  subject: string;
  latestBody: string;
  inReplyTo?: string | null;
  history?: ThreadMessage[];
}): Promise<ReplyClassification | null> {
  if (!supabaseRestConfig()) return null;

  try {
    const threadRows = await sbRest<EmailThreadRecord[]>(`email_threads?id=eq.${params.threadId}&limit=1`);
    const thread = threadRows?.[0];
    if (!thread) return null;

    const classification = await classifyProspectReply({
      subject: params.subject,
      latestBody: params.latestBody,
      history: params.history,
    });

    const activeSeqs = await sbRest<EmailSequenceRecord[]>(
      `email_sequences?contact_email=eq.${encodeURIComponent(params.contactEmail.toLowerCase())}&status=eq.active`,
    ).then((r) => r ?? []);

    const bookingEligible = isBookingLinkEligible(classification, thread.booking_link_sent);
    const config = await getAutonomyConfig();
    const bookingUrl = config.bookingUrl.trim() || null;

    let nextActionStatus: NextActionStatus = 'needs_review';
    let nextActionAt: string | null = null;
    let bookingSentNow = false;
    const nowIso = new Date().toISOString();

    if (classification.doNotContact) {
      nextActionStatus = 'completed';
      for (const seq of activeSeqs) {
        await sbRest(`email_sequences?id=eq.${seq.id}`, {
          method: 'PATCH',
          body: {
            status: classification.intent === 'unsubscribe' ? 'unsubscribed' : 'paused',
            pause_reason: classification.reason,
            updated_at: nowIso,
          },
        });
      }
    } else if (classification.intent === 'out_of_office') {
      const resumeAt =
        classification.returnDateISO && Date.parse(classification.returnDateISO) > Date.now()
          ? new Date(Date.parse(classification.returnDateISO) + 86_400_000).toISOString()
          : new Date(Date.now() + 5 * 86_400_000).toISOString();
      nextActionStatus = 'followup_scheduled';
      nextActionAt = resumeAt;
      for (const seq of activeSeqs) {
        await sbRest(`email_sequences?id=eq.${seq.id}`, {
          method: 'PATCH',
          body: { next_send_at: resumeAt, updated_at: nowIso },
        });
      }
    } else {
      // Genuine human reply (interested, meeting_request, question, objection, referral): pause cold sequence.
      for (const seq of activeSeqs) {
        await sbRest(`email_sequences?id=eq.${seq.id}`, {
          method: 'PATCH',
          body: {
            status: 'replied',
            pause_reason: `Reply: ${classification.intent}`,
            updated_at: nowIso,
          },
        });
      }

      const historyForDraft: ThreadMessage[] =
        params.history && params.history.length > 0
          ? params.history
          : [{ from: 'them', author: params.contactName || params.contactEmail, text: params.latestBody, ts: nowIso }];

      const instruction = bookingEligible && bookingUrl
        ? `Prospect is interested and wants to move forward. Reply warmly and include our booking link naturally: ${bookingUrl}`
        : 'Prospect is asking a question or raising a point before committing. Answer clearly with one low-friction question and DO NOT include any scheduling/booking URL.';

      const drafted = await draftReplyForThread({
        to: params.contactEmail,
        senderName: params.contactName ?? undefined,
        subject: params.subject,
        messages: historyForDraft,
        instruction,
      }).catch(() => null);

      if (drafted?.draft) {
        const finalBody = stripBookingLinksIfIneligible(drafted.draft, bookingUrl, bookingEligible);
        const includesBookingLink = bookingEligible && containsBookingUrl(finalBody, bookingUrl);

        if (
          config.mode === 'autopilot' &&
          config.autoBook &&
          bookingEligible &&
          includesBookingLink &&
          classification.confidence >= 0.8
        ) {
          const sent = await sendEmailDirect({
            to: params.contactEmail,
            subject: drafted.subject,
            body: finalBody,
            threadId: params.gmailThreadId || `ledger:${params.threadId}`,
            inReplyTo: params.inReplyTo ?? undefined,
            angleTag: 'booking_reply',
            ctaTag: 'booking_link',
            bookingUrlUsed: bookingUrl,
          }).catch(() => ({ ok: false }));

          if (sent.ok) {
            bookingSentNow = true;
            nextActionStatus = 'completed';
          }
        }

        if (!bookingSentNow) {
          const scheduledAt = new Date(Date.now() + 15 * 60_000).toISOString();
          nextActionStatus = 'reply_scheduled';
          nextActionAt = scheduledAt;

          await sbRest('email_sequences', {
            method: 'POST',
            body: {
              thread_id: params.threadId,
              lead_id: thread.lead_id,
              contact_email: params.contactEmail.toLowerCase(),
              contact_name: params.contactName ?? thread.contact_name,
              campaign_name: includesBookingLink ? 'Interested Booking Queue' : 'Reply Queue',
              status: 'active',
              mode: config.mode,
              current_step: 1,
              max_steps: 1,
              step_delays_days: [0],
              angle_tag: includesBookingLink ? 'booking_reply' : 'answer_reply',
              cta_tag: includesBookingLink ? 'booking_link' : 'soft_question',
              subject_seed: drafted.subject,
              pending_subject: drafted.subject,
              pending_body: finalBody,
              pending_includes_booking_link: includesBookingLink,
              next_send_at: scheduledAt,
            },
          });
        }
      }
    }

    await sbRest(`email_threads?id=eq.${params.threadId}`, {
      method: 'PATCH',
      body: {
        lead_temperature: classification.temperature,
        reply_intent: classification.intent,
        intent_confidence: classification.confidence,
        intent_reason: classification.reason,
        do_not_contact: classification.doNotContact,
        next_action_status: nextActionStatus,
        next_action_at: nextActionAt,
        ...(bookingSentNow
          ? {
              booking_link_sent: true,
              booking_link_sent_at: nowIso,
              booking_url_used: bookingUrl,
            }
          : {}),
        updated_at: nowIso,
      },
    });

    return classification;
  } catch (err) {
    console.warn('[email-autonomy] handleClassifiedReply skipped:', (err as Error).message);
    return null;
  }
}

async function generateFollowUpDraft(seq: EmailSequenceRecord, lead: TedoraLead | null): Promise<{
  subject: string;
  body: string;
}> {
  const isFirstStep = seq.current_step <= 1;
  const baseSubject = seq.subject_seed.trim() || `${lead?.company_name || seq.contact_name || 'Quick question'} - AI workflow`;
  const subject = isFirstStep
    ? baseSubject
    : /^re:/i.test(baseSubject)
      ? baseSubject
      : `Re: ${baseSubject}`;

  const system = [
    'You write short, human, conversational 1:1 founder emails for Tedora Limited.',
    'Rules:',
    '- Maximum 3 to 4 short sentences. Sound like a real person typing on mobile or laptop, NOT a marketing campaign.',
    '- NEVER include any calendar/booking link or "schedule a time" URL on cold outreach or unprompted follow-ups.',
    `- Strategy angle: ${seq.angle_tag}. End with a low-friction ${seq.cta_tag} question.`,
    '- Output strictly JSON: {"subject":"...","body":"..."}',
  ].join('\n');

  const user = [
    `Recipient: ${seq.contact_name || seq.contact_email} (${seq.contact_email})`,
    `Step: ${seq.current_step} of ${seq.max_steps}`,
    `Subject seed: ${subject}`,
    ...(lead
      ? [
          `Company: ${lead.company_name || 'Unknown'}`,
          lead.goals ? `Goals: ${lead.goals}` : '',
          lead.problem_statement ? `Problem notes: ${lead.problem_statement.slice(0, 400)}` : '',
        ].filter(Boolean)
      : []),
  ].join('\n');

  try {
    const res = await llmChat({
      system,
      messages: [{ role: 'user', content: user }],
    });
    let text = res.text.trim();
    const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
    if (fenced) text = fenced[1].trim();
    const parsed = JSON.parse(text) as { subject?: string; body?: string };
    return {
      subject: parsed.subject?.trim() || subject,
      body: stripBookingLinksIfIneligible(parsed.body?.trim() || '', null, false),
    };
  } catch {
    const first = (seq.contact_name || '').split(' ')[0] || 'there';
    const fallbackBody = isFirstStep
      ? `Hi ${first},\n\nQuick question — are you looking to automate repetitive client intake or follow-up workflows this quarter?\n\nHappy to share what worked for similar teams if useful.`
      : `Hi ${first},\n\nJust floating this back up in case it got buried this week. Still worth exploring or should I close the loop for now?`;
    return { subject, body: fallbackBody };
  }
}

export async function enrollLeadInSequence(params: {
  leadId?: string | null;
  contactEmail: string;
  contactName?: string | null;
  campaignName?: string;
  mode?: 'copilot' | 'autopilot';
  subjectSeed?: string;
  maxSteps?: number;
  stepDelaysDays?: number[];
}): Promise<{ ok: boolean; sequence?: EmailSequenceRecord; error?: string }> {
  if (!supabaseRestConfig()) return { ok: false, error: 'Supabase credentials not configured' };

  const contactEmail = params.contactEmail.trim().toLowerCase();
  if (!contactEmail) return { ok: false, error: 'contactEmail is required' };

  const blocked = await sbRest<Array<Pick<EmailThreadRecord, 'id' | 'do_not_contact' | 'status'>>>(
    `email_threads?contact_email=eq.${encodeURIComponent(contactEmail)}&or=(do_not_contact.eq.true,status.eq.bounced)&limit=1`,
  );
  if (blocked && blocked.length > 0) {
    return { ok: false, error: 'Contact is suppressed (do_not_contact or bounced)' };
  }

  const [config, latestEvalRows, leads] = await Promise.all([
    getAutonomyConfig(),
    sbRest<EmailSelfEvaluationRecord[]>('email_self_evaluations?order=created_at.desc&limit=1').then((r) => r ?? []),
    fetchTedoraLeads().catch(() => [] as TedoraLead[]),
  ]);

  const strategy = selectNextStrategy(latestEvalRows[0] ?? null);
  const lead =
    (params.leadId ? leads.find((l) => l.id === params.leadId) : null) ??
    matchEmailToLead(contactEmail, leads)?.lead ??
    null;

  const delays = params.stepDelaysDays?.length ? params.stepDelaysDays : [0, 3, 7, 14];
  const maxSteps = Math.max(1, Math.min(params.maxSteps ?? delays.length, 6));
  const mode = params.mode ?? config.mode;
  const nowIso = new Date().toISOString();

  const existingThread = await sbRest<Array<Pick<EmailThreadRecord, 'id'>>>(
    `email_threads?contact_email=eq.${encodeURIComponent(contactEmail)}&order=last_message_at.desc&limit=1`,
  );

  const draftSeed: EmailSequenceRecord = {
    id: 0,
    thread_id: existingThread?.[0]?.id ?? null,
    lead_id: lead?.id ?? params.leadId ?? null,
    contact_email: contactEmail,
    contact_name: params.contactName ?? lead?.client_name ?? null,
    campaign_name: params.campaignName?.trim() || 'Explee Autonomous Outreach',
    status: 'active',
    mode,
    current_step: 1,
    max_steps: maxSteps,
    step_delays_days: delays,
    angle_tag: strategy.angleTag,
    cta_tag: strategy.ctaTag,
    subject_seed: params.subjectSeed?.trim() || `${lead?.company_name || params.contactName || 'Quick question'} - automation`,
    pending_subject: null,
    pending_body: null,
    pending_includes_booking_link: false,
    next_send_at: nowIso,
    last_sent_at: null,
    pause_reason: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const drafted = await generateFollowUpDraft(draftSeed, lead);
  const safeBody = stripBookingLinksIfIneligible(drafted.body, config.bookingUrl, false);

  const inserted = await sbRest<EmailSequenceRecord[]>('email_sequences', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      thread_id: draftSeed.thread_id,
      lead_id: draftSeed.lead_id,
      contact_email: draftSeed.contact_email,
      contact_name: draftSeed.contact_name,
      campaign_name: draftSeed.campaign_name,
      status: 'active',
      mode: draftSeed.mode,
      current_step: 1,
      max_steps: draftSeed.max_steps,
      step_delays_days: draftSeed.step_delays_days,
      angle_tag: draftSeed.angle_tag,
      cta_tag: draftSeed.cta_tag,
      subject_seed: drafted.subject,
      pending_subject: drafted.subject,
      pending_body: safeBody,
      pending_includes_booking_link: false,
      next_send_at: nowIso,
    },
  });

  return { ok: true, sequence: inserted?.[0] };
}

export async function approveAndSendSequenceStep(
  sequenceId: number,
  override?: { subject?: string; body?: string },
): Promise<{ ok: boolean; mode?: string; bookingLinkIncluded?: boolean; error?: string }> {
  if (!supabaseRestConfig()) return { ok: false, error: 'Supabase credentials not configured' };

  const seqRows = await sbRest<EmailSequenceRecord[]>(`email_sequences?id=eq.${sequenceId}&limit=1`);
  const seq = seqRows?.[0];
  if (!seq) return { ok: false, error: 'Sequence not found' };
  if (seq.status !== 'active') return { ok: false, error: `Sequence is ${seq.status}` };

  const [config, threadRows] = await Promise.all([
    getAutonomyConfig(),
    seq.thread_id
      ? sbRest<EmailThreadRecord[]>(`email_threads?id=eq.${seq.thread_id}&limit=1`)
      : Promise.resolve(null),
  ]);
  const thread = threadRows?.[0] ?? null;

  if (thread?.do_not_contact || thread?.status === 'bounced') {
    await sbRest(`email_sequences?id=eq.${seq.id}`, {
      method: 'PATCH',
      body: { status: 'paused', pause_reason: 'Contact suppressed or bounced', updated_at: new Date().toISOString() },
    });
    return { ok: false, error: 'Contact is suppressed or bounced' };
  }

  // Re-verify hard booking link gate right before dispatch
  const classificationFromThread: ReplyClassification = {
    intent: thread?.reply_intent ?? 'other',
    temperature: thread?.lead_temperature ?? 'cold',
    confidence: thread?.intent_confidence ?? 0,
    reason: thread?.intent_reason ?? '',
    doNotContact: Boolean(thread?.do_not_contact),
  };
  const bookingEligible = isBookingLinkEligible(classificationFromThread, Boolean(thread?.booking_link_sent));
  const bookingUrl = config.bookingUrl.trim() || null;

  const subject = override?.subject?.trim() || seq.pending_subject?.trim() || seq.subject_seed || 'Following up';
  const rawBody = override?.body?.trim() || seq.pending_body?.trim() || '';
  if (!rawBody) return { ok: false, error: 'No drafted body ready to send' };

  const safeBody = stripBookingLinksIfIneligible(rawBody, bookingUrl, bookingEligible);
  const includedBooking = bookingEligible && containsBookingUrl(safeBody, bookingUrl);

  const sent = await sendEmailDirect({
    to: seq.contact_email,
    subject,
    body: safeBody,
    threadId: thread?.gmail_thread_id || (thread ? `ledger:${thread.id}` : undefined),
    angleTag: seq.angle_tag,
    ctaTag: includedBooking ? 'booking_link' : seq.cta_tag,
    stepNumber: seq.current_step,
    bookingUrlUsed: includedBooking ? bookingUrl : null,
  });

  if (!sent.ok) {
    return { ok: false, error: sent.error || 'Email send failed' };
  }

  const nowIso = new Date().toISOString();
  const nextStep = seq.current_step + 1;
  const done = nextStep > seq.max_steps || seq.angle_tag === 'booking_reply' || seq.angle_tag === 'answer_reply';
  const delayDays = seq.step_delays_days[nextStep - 1] ?? 4;
  const nextSendAt = done ? nowIso : new Date(Date.now() + delayDays * 86_400_000).toISOString();

  await sbRest(`email_sequences?id=eq.${seq.id}`, {
    method: 'PATCH',
    body: {
      status: done ? 'completed' : 'active',
      current_step: done ? seq.current_step : nextStep,
      pending_subject: null,
      pending_body: null,
      pending_includes_booking_link: false,
      last_sent_at: nowIso,
      next_send_at: nextSendAt,
      updated_at: nowIso,
    },
  });

  if (thread) {
    await sbRest(`email_threads?id=eq.${thread.id}`, {
      method: 'PATCH',
      body: {
        next_action_status: done ? 'completed' : 'followup_scheduled',
        next_action_at: done ? null : nextSendAt,
        updated_at: nowIso,
      },
    });
  }

  return { ok: true, mode: sent.mode, bookingLinkIncluded: includedBooking };
}

export async function runAutonomyTick(opts?: { limit?: number }): Promise<{
  ok: boolean;
  syncResult: Awaited<ReturnType<typeof import('@/lib/email-ledger').syncGmailRepliesToLedger>>;
  processed: number;
  sent: number;
  queued: number;
}> {
  const { syncGmailRepliesToLedger } = await import('@/lib/email-ledger');
  const syncResult = await syncGmailRepliesToLedger({ limit: opts?.limit ?? 30 });

  if (!supabaseRestConfig()) {
    return { ok: false, syncResult, processed: 0, sent: 0, queued: 0 };
  }

  const config = await getAutonomyConfig();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [sentTodayRows, dueSeqs, leads] = await Promise.all([
    sbRest<Array<{ id: number }>>(
      `email_messages?select=id&direction=eq.outbound&sent_at=gte.${encodeURIComponent(startOfDay.toISOString())}`,
    ).then((r) => r ?? []),
    sbRest<EmailSequenceRecord[]>(
      `email_sequences?status=eq.active&next_send_at=lte.${encodeURIComponent(new Date().toISOString())}&order=next_send_at.asc&limit=15`,
    ).then((r) => r ?? []),
    fetchTedoraLeads().catch(() => [] as TedoraLead[]),
  ]);

  let remainingCap = Math.max(0, config.dailyCap - sentTodayRows.length);
  let processed = 0;
  let sent = 0;
  let queued = 0;

  for (const seq of dueSeqs) {
    processed++;
    let thread: EmailThreadRecord | null = null;
    if (seq.thread_id) {
      const rows = await sbRest<EmailThreadRecord[]>(`email_threads?id=eq.${seq.thread_id}&limit=1`);
      thread = rows?.[0] ?? null;
    }

    if (thread?.do_not_contact || thread?.status === 'bounced') {
      await sbRest(`email_sequences?id=eq.${seq.id}`, {
        method: 'PATCH',
        body: { status: 'paused', pause_reason: 'Suppressed or bounced', updated_at: new Date().toISOString() },
      });
      continue;
    }

    if (!seq.pending_body) {
      const lead =
        (seq.lead_id ? leads.find((l) => l.id === seq.lead_id) : null) ??
        matchEmailToLead(seq.contact_email, leads)?.lead ??
        null;
      const drafted = await generateFollowUpDraft(seq, lead);
      const safeBody = stripBookingLinksIfIneligible(drafted.body, config.bookingUrl, false);
      seq.pending_subject = drafted.subject;
      seq.pending_body = safeBody;
      await sbRest(`email_sequences?id=eq.${seq.id}`, {
        method: 'PATCH',
        body: {
          pending_subject: drafted.subject,
          pending_body: safeBody,
          pending_includes_booking_link: false,
          updated_at: new Date().toISOString(),
        },
      });
    }

    const effectiveMode = seq.mode || config.mode;
    if (effectiveMode === 'autopilot' && remainingCap > 0) {
      const res = await approveAndSendSequenceStep(seq.id);
      if (res.ok) {
        sent++;
        remainingCap--;
      }
    } else {
      queued++;
      if (thread) {
        await sbRest(`email_threads?id=eq.${thread.id}`, {
          method: 'PATCH',
          body: {
            next_action_status: 'reply_scheduled',
            next_action_at: seq.next_send_at,
            updated_at: new Date().toISOString(),
          },
        });
      }
    }
  }

  await setSetting('autonomy:last_cron_tick', new Date().toISOString()).catch(() => {});
  return { ok: true, syncResult, processed, sent, queued };
}

/** Run weekly performance evaluation across angles, CTAs, replies, interested rate, and edit distance. */
export async function runWeeklySelfEvaluation(opts?: { windowDays?: number }): Promise<{
  ok: boolean;
  evaluation?: EmailSelfEvaluationRecord;
  error?: string;
}> {
  if (!supabaseRestConfig()) return { ok: false, error: 'Supabase credentials not configured' };

  const windowDays = Math.max(1, Math.min(opts?.windowDays ?? 7, 30));
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowDays * 86_400_000).toISOString();
  const windowEnd = now.toISOString();

  const [messages, threads, learning] = await Promise.all([
    sbRest<EmailMessageRecord[]>(
      `email_messages?sent_at=gte.${encodeURIComponent(windowStart)}&order=sent_at.desc&limit=500`,
    ).then((r) => r ?? []),
    sbRest<EmailThreadRecord[]>(
      `email_threads?last_message_at=gte.${encodeURIComponent(windowStart)}&order=last_message_at.desc&limit=500`,
    ).then((r) => r ?? []),
    getEmailLearningSnapshot(),
  ]);

  const outbound = messages.filter((m) => m.direction === 'outbound');
  const deliveredCount = outbound.filter((m) =>
    ['delivered', 'opened', 'clicked'].includes(m.delivery_status),
  ).length;
  const openedCount = outbound.filter((m) => ['opened', 'clicked'].includes(m.delivery_status)).length;
  const bouncedCount = outbound.filter((m) => m.delivery_status === 'bounced' || m.delivery_status === 'complained').length;
  const repliedThreads = threads.filter((t) => t.status === 'replied' || Boolean(t.reply_intent));
  const interestedThreads = threads.filter(
    (t) => t.lead_temperature === 'hot' || t.reply_intent === 'interested' || t.reply_intent === 'meeting_request',
  );
  const notInterestedThreads = threads.filter((t) => t.reply_intent === 'not_interested' || t.reply_intent === 'unsubscribe');
  const bookingLinksSent = threads.filter((t) => t.booking_link_sent).length;

  const threadById = new Map(threads.map((t) => [t.id, t]));
  const bucketMap = new Map<string, { angleTag: string; ctaTag: string; sent: number; replies: number; interested: number }>();

  for (const m of outbound) {
    const angle = m.angle_tag || 'general';
    const cta = m.cta_tag || 'soft_question';
    const key = `${angle}::${cta}`;
    const cur = bucketMap.get(key) ?? { angleTag: angle, ctaTag: cta, sent: 0, replies: 0, interested: 0 };
    cur.sent++;
    const thr = threadById.get(m.thread_id);
    if (thr && (thr.status === 'replied' || thr.reply_intent)) cur.replies++;
    if (thr && (thr.lead_temperature === 'hot' || thr.reply_intent === 'interested' || thr.reply_intent === 'meeting_request')) {
      cur.interested++;
    }
    bucketMap.set(key, cur);
  }

  const winningAngles: WinningAngleMetric[] = Array.from(bucketMap.values())
    .map((b) => ({
      ...b,
      replyRate: b.sent > 0 ? Math.round((b.replies / b.sent) * 1000) / 10 : 0,
      interestedRate: b.sent > 0 ? Math.round((b.interested / b.sent) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.interestedRate - a.interestedRate || b.replyRate - a.replyRate)
    .slice(0, 6);

  let summary = `Last ${windowDays} days: ${outbound.length} sent, ${repliedThreads.length} replies, ${interestedThreads.length} hot interested, ${bookingLinksSent} booking links sent.`;
  let recommendations: string[] = [];
  let rulesPromoted = 0;

  try {
    const res = await llmChat({
      system: [
        'You evaluate B2B outbound & reply email performance over the past week.',
        'Output strictly JSON: {"summary":"concise 2-sentence critique","recommendations":["action 1","action 2"],"candidateRule":"optional single imperative rule under 150 chars or null"}',
      ].join('\n'),
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            windowDays,
            sent: outbound.length,
            delivered: deliveredCount,
            opened: openedCount,
            bounced: bouncedCount,
            replied: repliedThreads.length,
            interestedHot: interestedThreads.length,
            notInterested: notInterestedThreads.length,
            bookingLinksSent,
            draftApprovalRate: learning.approvalRate,
            avgEditRatio: learning.avgEditRatio,
            angles: winningAngles,
          }),
        },
      ],
    });
    let txt = res.text.trim();
    const fenced = txt.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
    if (fenced) txt = fenced[1].trim();
    const parsed = JSON.parse(txt) as { summary?: string; recommendations?: unknown; candidateRule?: unknown };
    if (parsed.summary?.trim()) summary = parsed.summary.trim().slice(0, 500);
    if (Array.isArray(parsed.recommendations)) {
      recommendations = parsed.recommendations.map(String).filter(Boolean).slice(0, 4);
    }
    if (typeof parsed.candidateRule === 'string' && parsed.candidateRule.trim().length >= 12) {
      const added = await createManualLearningRule({
        ruleText: parsed.candidateRule.trim(),
        category: 'general',
        scope: 'global',
      }).catch(() => null);
      if (added) rulesPromoted++;
    }
  } catch {
    recommendations = [
      interestedThreads.length === 0
        ? 'Focus first-touch questions on one concrete workflow pain rather than broad capability pitches.'
        : 'Continue routing booking links exclusively to Hot interested replies while keeping initial touches conversational.',
    ];
  }

  const inserted = await sbRest<EmailSelfEvaluationRecord[]>('email_self_evaluations', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      window_start: windowStart,
      window_end: windowEnd,
      emails_sent: outbound.length,
      delivered_count: deliveredCount,
      opened_count: openedCount,
      bounced_count: bouncedCount,
      replied_count: repliedThreads.length,
      interested_count: interestedThreads.length,
      not_interested_count: notInterestedThreads.length,
      booking_links_sent: bookingLinksSent,
      draft_approval_rate: learning.approvalRate,
      avg_edit_ratio: learning.avgEditRatio,
      winning_angles: winningAngles,
      summary,
      recommendations,
      rules_promoted: rulesPromoted,
    },
  });

  return { ok: true, evaluation: inserted?.[0] };
}

export async function updateSequenceState(
  sequenceId: number,
  action: 'pause' | 'resume' | 'discard',
): Promise<EmailSequenceRecord | null> {
  if (!supabaseRestConfig()) return null;
  const nextStatus = action === 'pause' ? 'paused' : action === 'resume' ? 'active' : 'completed';
  const rows = await sbRest<EmailSequenceRecord[]>(`email_sequences?id=eq.${sequenceId}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: {
      status: nextStatus,
      pause_reason: action === 'pause' ? 'Paused by operator' : action === 'discard' ? 'Discarded by operator' : null,
      updated_at: new Date().toISOString(),
    },
  });
  return rows?.[0] ?? null;
}

export async function getAutonomySnapshot(): Promise<AutonomySnapshot> {
  const [config, bookingResolved, lastCronTick] = await Promise.all([
    getAutonomyConfig(),
    resolveBookingUrl(),
    getSetting('autonomy:last_cron_tick'),
  ]);

  if (!supabaseRestConfig()) {
    return {
      config,
      bookingSource: bookingResolved.source,
      stats: {
        hotThreads: 0,
        notInterestedThreads: 0,
        bookingLinksSent: 0,
        replyScheduledCount: 0,
        activeSequences: 0,
        sentToday: 0,
      },
      sequences: [],
      evaluations: [],
      lastCronTick,
    };
  }

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [threads, sequences, evaluations, sentTodayRows] = await Promise.all([
    sbRest<EmailThreadRecord[]>('email_threads?select=id,lead_temperature,reply_intent,booking_link_sent,next_action_status&limit=400').then((r) => r ?? []),
    sbRest<EmailSequenceRecord[]>('email_sequences?order=updated_at.desc&limit=60').then((r) => r ?? []),
    sbRest<EmailSelfEvaluationRecord[]>('email_self_evaluations?order=created_at.desc&limit=8').then((r) => r ?? []),
    sbRest<Array<{ id: number }>>(`email_messages?select=id&direction=eq.outbound&sent_at=gte.${encodeURIComponent(startOfDay.toISOString())}`).then((r) => r ?? []),
  ]);

  return {
    config,
    bookingSource: bookingResolved.source,
    stats: {
      hotThreads: threads.filter((t) => t.lead_temperature === 'hot').length,
      notInterestedThreads: threads.filter((t) => t.reply_intent === 'not_interested' || t.reply_intent === 'unsubscribe').length,
      bookingLinksSent: threads.filter((t) => t.booking_link_sent).length,
      replyScheduledCount: threads.filter((t) => t.next_action_status === 'reply_scheduled' || t.next_action_status === 'followup_scheduled').length,
      activeSequences: sequences.filter((s) => s.status === 'active').length,
      sentToday: sentTodayRows.length,
    },
    sequences,
    evaluations,
    lastCronTick,
  };
}
