import { chat as llmChat } from '@/lib/connectors/llm';
import {
  loadLeadContext,
  splitProblemStatement,
  type BusinessContext,
  type LeadSignals,
} from '@/lib/lead-context';
import type { TedoraLead } from '@/lib/tedora-leads';

/**
 * Outreach draft generation grounded in the prospect's business problem.
 * A draft is only written when there is evidence of a business problem; with
 * none, generateOutreachDraft returns null and the caller skips the send
 * rather than falling back to a generic email.
 */

export type DraftSequenceInput = {
  lead_id: string | null;
  contact_name: string | null;
  contact_email: string;
  current_step: number;
  max_steps: number;
  angle_tag: string;
  cta_tag: string;
  subject_seed: string;
};

export type DraftEvidence = {
  summary: string;
  audience: string;
  problems: Array<{ problem: string; evidence: string }>;
  /** Ad / booking / site signals. Supporting detail only, never the opener. */
  supporting: string[];
  source: 'lead_context' | 'lead_notes';
};

const MIN_HUMAN_NOTES = 20;

function supportingFromSignals(signals: Partial<LeadSignals> | null | undefined): string[] {
  if (!signals) return [];
  const out: string[] = [];
  if (signals.adSignals?.length) out.push(`Ad/tracking tags seen: ${signals.adSignals.join(', ')}`);
  if (signals.bookingTools?.length) out.push(`Booking/chat tools seen: ${signals.bookingTools.join(', ')}`);
  else if (signals.adSignals?.length) out.push('No online booking or chat tool seen on the site');
  if (signals.painSignals?.length) out.push(`Site observations: ${signals.painSignals.join('; ')}`);
  return out;
}

/**
 * Decide what the model may write about. Stored business context wins; a
 * lead's own written problem notes (website form) are the next best; scan
 * output alone (ad pixels, tech stack) is NOT enough, so null is returned.
 */
export function resolveDraftEvidence(
  lead: TedoraLead | null,
  context: { business_context: BusinessContext | null; signals: Partial<LeadSignals> } | null,
): DraftEvidence | null {
  if (context?.business_context) {
    const bc = context.business_context;
    return {
      summary: bc.summary,
      audience: bc.audience,
      problems: bc.problems,
      supporting: supportingFromSignals(context.signals),
      source: 'lead_context',
    };
  }

  const { human, scan } = splitProblemStatement(lead?.problem_statement);
  if (human.length >= MIN_HUMAN_NOTES) {
    return {
      summary: human.slice(0, 400),
      audience: '',
      problems: [],
      supporting: scan ? [scan.slice(0, 300)] : [],
      source: 'lead_notes',
    };
  }
  return null;
}

/** Phrases that mean a sentence is about tracking/ad tech rather than the business. */
const AD_TECH_OPENER =
  /\b(pixel|gtm|tag manager|google analytics|tracking (code|tag|script)|retarget|fbq|meta ads?|ad spend|your ads?)\b/i;

/** True when the first sentence of the body leads with an ad/tracking signal. */
export function opensWithAdSignal(body: string): boolean {
  const lines = body
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  // Skip a bare greeting line ("Hi Sam,").
  const firstLine = lines.find((l) => !/^(hi|hey|hello|dear)\b[^.!?]{0,40}[,!]?$/i.test(l)) ?? lines[0] ?? '';
  const firstSentence = firstLine.split(/(?<=[.!?])\s/)[0] ?? firstLine;
  return AD_TECH_OPENER.test(firstSentence);
}

export function buildDraftPrompts(
  seq: DraftSequenceInput,
  lead: TedoraLead | null,
  evidence: DraftEvidence,
  baseSubject: string,
): { system: string; user: string } {
  const isFirstStep = seq.current_step <= 1;

  const system = [
    'You write short, human, conversational 1:1 founder emails for Tedora Limited.',
    'Rules:',
    '- FIRST sentence after the greeting must name the prospect\'s specific business problem, in plain words about their customers, bookings, follow-up or operations. It must come from the evidence below.',
    '- Ad pixels, tracking tags, tech stack and missing booking tools are SUPPORTING detail only. Use at most one short clause of them, only if it backs the problem, and never in the first sentence. Do not say you scanned their site or code.',
    '- NEVER invent facts, numbers, tools, customers or results. If the evidence does not support a concrete business problem, output {"skip":true,"reason":"..."} instead of an email.',
    '- Maximum 3 to 4 short sentences. Sound like a real person typing on mobile or laptop, NOT a marketing campaign.',
    '- NEVER include any calendar/booking link or "schedule a time" URL on cold outreach or unprompted follow-ups.',
    isFirstStep
      ? '- Subject: 3 to 6 words naming the business problem or its outcome. No clickbait, no "Quick question".'
      : '- This is a follow-up: refer to the same problem from a fresh angle in one sentence; do not repeat the first email.',
    `- Strategy angle: ${seq.angle_tag}. End with a low-friction ${seq.cta_tag} question.`,
    '- Output strictly JSON: {"subject":"...","body":"..."} or {"skip":true,"reason":"..."}',
  ].join('\n');

  const user = [
    `Recipient: ${seq.contact_name || seq.contact_email} (${seq.contact_email})`,
    `Step: ${seq.current_step} of ${seq.max_steps}`,
    `Subject seed: ${baseSubject}`,
    ...(lead?.company_name ? [`Company: ${lead.company_name}`] : []),
    ...(lead?.goals ? [`Goals: ${lead.goals}`] : []),
    `What the business does: ${evidence.summary}`,
    ...(evidence.audience ? [`Who it serves: ${evidence.audience}`] : []),
    ...(evidence.problems.length > 0
      ? [
          'Likely business problems (each with the observed evidence):',
          ...evidence.problems.map((p, i) => `${i + 1}. ${p.problem} (evidence: ${p.evidence})`),
        ]
      : ['Problem notes written by the prospect or team: see "What the business does" above.']),
    ...(evidence.supporting.length > 0
      ? ['Supporting signals (use sparingly, never as the opener):', ...evidence.supporting.map((s) => `- ${s}`)]
      : []),
  ].join('\n');

  return { system, user };
}

type ParsedDraft =
  | { kind: 'draft'; subject: string; body: string }
  | { kind: 'skip'; reason: string }
  | { kind: 'invalid' };

function parseDraft(raw: string): ParsedDraft {
  let text = raw.trim();
  const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
  if (fenced) text = fenced[1].trim();
  try {
    const parsed = JSON.parse(text) as { subject?: string; body?: string; skip?: boolean; reason?: string };
    if (parsed.skip) return { kind: 'skip', reason: String(parsed.reason ?? 'no evidence').slice(0, 200) };
    const body = parsed.body?.trim() ?? '';
    if (!body) return { kind: 'invalid' };
    return { kind: 'draft', subject: parsed.subject?.trim() ?? '', body };
  } catch {
    return { kind: 'invalid' };
  }
}

/**
 * Draft an outreach email about the prospect's business problem.
 * Returns null (caller skips the send) when there is no evidence, the model
 * declines, the model call fails, or the draft still opens with ad tech after
 * one correction attempt. Never returns a generic fallback email.
 */
export async function generateOutreachDraft(
  seq: DraftSequenceInput,
  lead: TedoraLead | null,
  opts: { stripBooking: (body: string) => string },
): Promise<{ subject: string; body: string } | null> {
  const isFirstStep = seq.current_step <= 1;
  const baseSubject =
    seq.subject_seed.trim() || `${lead?.company_name || seq.contact_name || 'Your business'}`;
  const followUpSubject = /^re:/i.test(baseSubject) ? baseSubject : `Re: ${baseSubject}`;

  const ctx = await loadLeadContext(seq.lead_id ?? lead?.id ?? null);
  const evidence = resolveDraftEvidence(lead, ctx);
  if (!evidence) {
    console.warn(`[email-draft] skipped ${seq.contact_email}: no business-problem evidence`);
    return null;
  }

  const { system, user } = buildDraftPrompts(seq, lead, evidence, baseSubject);

  let correction = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    let parsed: ParsedDraft;
    try {
      const res = await llmChat({
        system,
        messages: [{ role: 'user', content: user + correction }],
      });
      parsed = parseDraft(res.text);
    } catch (err) {
      console.warn(`[email-draft] skipped ${seq.contact_email}: model call failed (${(err as Error).message})`);
      return null;
    }

    if (parsed.kind === 'skip') {
      console.warn(`[email-draft] skipped ${seq.contact_email}: ${parsed.reason}`);
      return null;
    }
    if (parsed.kind === 'invalid') {
      console.warn(`[email-draft] skipped ${seq.contact_email}: model returned no usable draft`);
      return null;
    }
    if (opensWithAdSignal(parsed.body)) {
      correction =
        '\n\nYour previous draft opened with an ad/tracking signal. Rewrite so the first sentence states the business problem; mention ad or tracking detail at most once, later.';
      continue;
    }

    const body = opts.stripBooking(parsed.body);
    if (!body) return null;
    return {
      subject: isFirstStep ? parsed.subject || baseSubject : followUpSubject,
      body,
    };
  }

  console.warn(`[email-draft] skipped ${seq.contact_email}: draft kept opening with ad/tracking detail`);
  return null;
}
