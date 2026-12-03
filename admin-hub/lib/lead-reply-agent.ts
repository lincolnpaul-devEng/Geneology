import type { CommsItem } from '@/lib/comms';
import {
  parseGmailAddress,
  searchComposioGmailMessages,
  type ComposioGmailMessage,
} from '@/lib/connectors/email';
import { chat as llmChat } from '@/lib/connectors/llm';
import { buildHumanPromptAddendum, getActiveLearningContext } from '@/lib/email-learning';
import type { ThreadMessage } from '@/lib/inbox';
import { fetchTedoraLeads, type TedoraLead } from '@/lib/tedora-leads';

export const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'me.com',
  'live.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
]);

export type LeadMatchResult = {
  lead: TedoraLead;
  matchType: 'exact_email' | 'company_domain';
};

export type CapturedLeadReply = {
  lead: TedoraLead;
  email: ComposioGmailMessage;
  matchType: 'exact_email' | 'company_domain';
};

function emailDomain(email: string): string {
  const at = email.trim().toLowerCase().lastIndexOf('@');
  return at !== -1 ? email.trim().toLowerCase().slice(at + 1) : '';
}

export function normalizeReplySubject(subject: string): string {
  const clean = subject.replace(/[\r\n]+/g, ' ').trim();
  if (!clean) return 'Re: Follow-up';
  return /^re:/i.test(clean) ? clean : `Re: ${clean}`;
}

function cleanDraftOutput(raw: string): string {
  let text = raw.trim();
  const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
  if (fenced) text = fenced[1].trim();
  text = text.replace(/^Subject:\s*[^\n]*\n+/i, '').trim();
  return text;
}

/** Match an inbound email address against Tedora CRM leads (exact email first, then corporate domain). */
export function matchEmailToLead(fromEmail: string, leads: TedoraLead[]): LeadMatchResult | null {
  const normalized = parseGmailAddress(fromEmail).email || fromEmail.trim().toLowerCase();
  if (!normalized) return null;

  for (const lead of leads) {
    const leadEmail = (lead.client_email ?? '').trim().toLowerCase();
    if (leadEmail && leadEmail === normalized) {
      return { lead, matchType: 'exact_email' };
    }
  }

  const domain = emailDomain(normalized);
  if (!domain || FREE_EMAIL_DOMAINS.has(domain)) return null;

  for (const lead of leads) {
    const leadEmail = (lead.client_email ?? '').trim().toLowerCase();
    if (leadEmail && emailDomain(leadEmail) === domain) {
      return { lead, matchType: 'company_domain' };
    }
  }

  return null;
}

/** Attach CRM lead references onto email CommsItems when sender matches a known lead. */
export function annotateLeadMatches(items: CommsItem[], leads: TedoraLead[]): CommsItem[] {
  if (leads.length === 0) return items;
  return items.map((item) => {
    if (item.source !== 'email') return item;
    const address = item.replyTo || parseGmailAddress(item.title).email;
    if (!address) return item;
    const hit = matchEmailToLead(address, leads);
    if (!hit) return item;
    return {
      ...item,
      lead: {
        id: hit.lead.id,
        name: hit.lead.client_name,
        company: hit.lead.company_name,
        status: hit.lead.status,
      },
    };
  });
}

/** Scan recent inbound Gmail messages via Composio and capture replies from known CRM leads. */
export async function captureLeadReplies(opts?: { limit?: number }): Promise<CapturedLeadReply[]> {
  const [leads, messages] = await Promise.all([
    fetchTedoraLeads().catch(() => [] as TedoraLead[]),
    searchComposioGmailMessages('in:inbox -from:me', opts?.limit ?? 30),
  ]);
  if (leads.length === 0 || messages.length === 0) return [];

  const captured: CapturedLeadReply[] = [];
  for (const email of messages) {
    const hit = matchEmailToLead(email.fromEmail, leads);
    if (hit) {
      captured.push({ lead: hit.lead, email, matchType: hit.matchType });
    }
  }

  return captured.sort((a, b) => Date.parse(b.email.date) - Date.parse(a.email.date));
}

export async function draftReplyForThread(params: {
  to: string;
  senderName?: string;
  subject: string;
  messages: ThreadMessage[];
  instruction?: string;
  lead?: TedoraLead | null;
}): Promise<{
  subject: string;
  draft: string;
  lead: TedoraLead | null;
  rulesAppliedIds: number[];
  contextSummary: string;
}> {
  let lead = params.lead;
  if (lead === undefined) {
    const leads = await fetchTedoraLeads().catch(() => [] as TedoraLead[]);
    lead = matchEmailToLead(params.to, leads)?.lead ?? null;
  }

  const subject = normalizeReplySubject(params.subject);
  const recentMessages = params.messages.slice(-6).map((m) => {
    const who = m.from === 'me' ? 'Us (Sender)' : m.author || params.senderName || params.to;
    const body = m.text.trim().slice(0, 1800);
    return `[${who} · ${m.ts}]\n${body}`;
  });

  const leadContext = lead
    ? [
        `CRM Lead Name: ${lead.client_name}`,
        `Company: ${lead.company_name || 'Unknown'}`,
        `Pipeline Status: ${lead.status}`,
        lead.budget_range ? `Budget Range: ${lead.budget_range}` : null,
        lead.goals ? `Goals: ${lead.goals}` : null,
        lead.problem_statement ? `Problem / Notes: ${lead.problem_statement.slice(0, 600)}` : null,
      ]
        .filter(Boolean)
        .join('\n')
    : 'No existing CRM lead record matched.';

  const queryForLearning = [
    subject,
    lead?.company_name ?? '',
    lead?.goals ?? '',
    recentMessages.slice(-2).join(' ').slice(0, 400),
  ].join(' ');
  const learningCtx = await getActiveLearningContext(queryForLearning).catch(() => ({
    rules: [],
    examples: [],
  }));
  const addendum = buildHumanPromptAddendum(learningCtx.rules, learningCtx.examples);
  const rulesAppliedIds = learningCtx.rules
    .filter((r) => r.status === 'active')
    .slice(0, 12)
    .map((r) => r.id);

  const systemPrompt = [
    'You are the FounderOS executive email drafting assistant for Tedora.',
    'Write a clear, concise, human-sounding email reply ready for the operator to review and send.',
    'Rules:',
    '1. Directly answer any questions or points raised in the latest inbound email.',
    '2. Only reference facts present in the conversation history or CRM lead context. NEVER invent pricing, dates, metrics, or commitments.',
    '3. End with one clear, low-friction next step.',
    '4. Do NOT include placeholder brackets like [Name], [Your Name], or [Date]. Use the real recipient name if known, or a simple natural greeting.',
    '5. Output ONLY the plain-text email body ready to send. Do NOT include a Subject: line and do NOT wrap in markdown code fences.',
    '',
    addendum,
  ].join('\n');

  const userPrompt = [
    `Recipient: ${params.senderName ? `${params.senderName} <${params.to}>` : params.to}`,
    `Reply Subject: ${subject}`,
    '',
    '=== CRM Lead Context ===',
    leadContext,
    '',
    '=== Email Thread (oldest to newest) ===',
    recentMessages.length > 0 ? recentMessages.join('\n\n---\n\n') : '(No prior message body loaded)',
    ...(params.instruction?.trim() ? ['', `=== Operator Instruction ===\n${params.instruction.trim()}`] : []),
  ].join('\n');

  const res = await llmChat({
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });

  const contextSummary = [
    lead?.company_name ? `${lead.company_name} (${lead.status})` : params.senderName || params.to,
    subject,
  ]
    .filter(Boolean)
    .join(' - ');

  return {
    subject,
    draft: cleanDraftOutput(res.text),
    lead,
    rulesAppliedIds,
    contextSummary,
  };
}
