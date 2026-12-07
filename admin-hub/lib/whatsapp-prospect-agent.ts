import { chat as llmChat } from '@/lib/connectors/llm';
import { stripBookingLinksIfIneligible } from '@/lib/email-autonomy';
import { buildHumanPromptAddendum, getActiveLearningContext } from '@/lib/email-learning';
import { loadLeadContext, splitProblemStatement } from '@/lib/lead-context';
import { getTedoraLead } from '@/lib/tedora-leads';
import {
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  type DraftWhatsAppResult,
  type WhatsAppProspectAngle,
  type WhatsAppProspectContext,
} from '@/lib/whatsapp-url';

export {
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  type DraftWhatsAppResult,
  type WhatsAppProspectAngle,
  type WhatsAppProspectContext,
};

function firstNameOf(name?: string | null): string {
  const clean = (name ?? '').trim();
  if (!clean) return '';
  const first = clean.split(/\s+/)[0] ?? '';
  return first.replace(/[^a-zA-Z0-9'’-]/g, '');
}

/**
 * Clean LLM output so it reads like a genuine WhatsApp message:
 * strip markdown code fences, email headers, and formal email sign-offs.
 */
export function cleanWhatsAppDraft(raw: string): string {
  let text = String(raw ?? '').trim();
  if (!text) return '';

  const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
  if (fenced) text = fenced[1].trim();

  // Strip wrapping quotes if the whole draft is quoted
  if (
    (text.startsWith('"') && text.endsWith('"') && text.length > 2) ||
    (text.startsWith("'") && text.endsWith("'") && text.length > 2)
  ) {
    text = text.slice(1, -1).trim();
  }

  // Strip leading email/message prefixes
  text = text.replace(/^(?:Subject|WhatsApp(?:\s+Message)?|Message|Draft)\s*:\s*[^\n]*\n*/i, '').trim();

  // Strip formal email sign-offs appended at the bottom
  text = text
    .replace(
      /\n+(?:Best(?:\s+regards)?|Warm(?:\s+regards)?|Kind(?:\s+regards)?|Regards|Sincerely|Cheers|Thanks(?:\s+and\s+regards)?),?\s*(?:\n+[^\n]{1,60})?\s*$/i,
      '',
    )
    .trim();

  // Collapse excessive blank lines
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  return text;
}

/**
 * Deterministic natural fallback message when the LLM is unavailable or times out.
 * Never emits bracket placeholders, emojis, or unsolicited booking links.
 */
export function buildFallbackWhatsAppMessage(ctx: WhatsAppProspectContext): string {
  const first = firstNameOf(ctx.name);
  const greeting = first ? `Hi ${first},` : 'Hi there,';
  const company = (ctx.company ?? '').trim();
  const track = (ctx.primaryTrack ?? '').trim();
  const problemSnippet = (ctx.problem ?? '')
    .replace(/\[Phone \/ WhatsApp:[^\]]+\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90)
    .replace(/[.,;:\s]+$/, '');

  if (ctx.kind === 'sprint') {
    const trackBit = track ? ` for the ${track} track` : '';
    if (ctx.angle === 'shorter') {
      return `${greeting} thanks for applying to the Tedora Sprint${trackBit}. Are you free for a quick WhatsApp chat this week about next steps?`;
    }
    return `${greeting} thanks for applying to the Tedora Sprint${trackBit}. I reviewed your application and would love to help you get set up. What questions do you have right now?`;
  }

  if (ctx.kind === 'inbox_reply') {
    const lastInbound = [...(ctx.messages ?? [])].reverse().find((m) => m.from === 'them');
    if (lastInbound?.text) {
      return `${greeting} thanks for the message. I just saw your note and wanted to follow up directly here. What works best on your end?`;
    }
    return `${greeting} thanks for getting back to me on WhatsApp. How can I help from here?`;
  }

  if (ctx.angle === 'followup') {
    const ref = company ? ` at ${company}` : '';
    return `${greeting} quick check-in on your plans${ref}. Still looking to move forward on this soon?`;
  }

  if (ctx.angle === 'shorter') {
    const topic = problemSnippet || (company ? `what you are building at ${company}` : 'your project');
    return `${greeting} saw your inquiry about ${topic}. Open to a quick chat here on WhatsApp about how we can help?`;
  }

  if (ctx.angle === 'question') {
    const topic = problemSnippet || (company ? `your goals for ${company}` : 'your project');
    return `${greeting} saw your note on ${topic}. What is your top priority to get solved first?`;
  }

  if (problemSnippet && company) {
    return `${greeting} I saw your note for ${company} regarding ${problemSnippet}. Would love to share how we can help. Is now a good time to chat briefly here?`;
  }
  if (company) {
    return `${greeting} reaching out from Tedora after seeing ${company}. Are you currently looking to improve or automate your workflow this quarter?`;
  }
  if (problemSnippet) {
    return `${greeting} I reviewed your note about ${problemSnippet}. Happy to share a couple of practical ideas here. What is your timeline looking like?`;
  }
  return `${greeting} reaching out from Tedora to connect on your project goals. Are you open to a quick chat here on WhatsApp?`;
}

function skippedWhatsAppResult(
  ctx: WhatsAppProspectContext,
  normalizedPhone: string | null,
  reason: string,
): DraftWhatsAppResult {
  return {
    draft: '',
    waUrl: null,
    normalizedPhone,
    usedFallback: false,
    rulesAppliedIds: [],
    rulesAppliedCount: 0,
    contextSummary: ['WhatsApp', ctx.company || ctx.name || normalizedPhone || ctx.phone, 'skipped']
      .filter(Boolean)
      .join(' - '),
    leadId: ctx.leadId ?? null,
    skipped: true,
    skipReason: reason,
  };
}

function angleInstructionFor(angle?: WhatsAppProspectAngle): string {
  switch (angle) {
    case 'shorter':
      return 'Keep it ultra-short: 1 to 2 punchy sentences under 160 characters.';
    case 'question':
      return 'Lead with a thoughtful, low-friction discovery question tailored to their problem or company.';
    case 'followup':
      return 'Write a warm, casual follow-up nudge checking whether this is still a priority.';
    case 'sprint_welcome':
      return 'Welcome them as a Sprint cohort applicant, acknowledge their track/goal, and ask one simple next-step question.';
    case 'intro':
    default:
      return 'Write a natural first-touch WhatsApp opener referencing one specific detail about them and ending with a simple question.';
  }
}

/**
 * Draft a personalized, human-sounding WhatsApp message for a prospect using CRM context,
 * learned operator preferences, and optional thread history.
 */
export async function draftWhatsAppProspectMessage(
  ctx: WhatsAppProspectContext,
): Promise<DraftWhatsAppResult> {
  const normalizedPhone = normalizeWhatsAppPhone(ctx.phone);

  // Enrich from Tedora CRM if leadId provided and key fields are missing
  let enriched: WhatsAppProspectContext = { ...ctx };
  if (
    ctx.leadId &&
    ctx.kind !== 'sprint' &&
    (!ctx.problem || !ctx.goals || !ctx.company)
  ) {
    const lead = await getTedoraLead(ctx.leadId).catch(() => null);
    if (lead) {
      enriched = {
        ...enriched,
        name: enriched.name || lead.client_name,
        email: enriched.email || lead.client_email,
        company: enriched.company || lead.company_name,
        problem: enriched.problem || lead.problem_statement,
        goals: enriched.goals || lead.goals,
        budget: enriched.budget || lead.budget_range,
        timeline: enriched.timeline || lead.timeline,
        address: enriched.address || lead.address,
        status: enriched.status || lead.status,
      };
    }
  }

  // What may the message say about their problem? Scan output (ad pixels, tech
  // stack, "Audit signals") is never a problem the prospect has; only text a
  // person wrote, or evidence-backed research, counts.
  const isColdKind = enriched.kind === 'prospect' || enriched.kind === 'funnel' || !enriched.kind;
  const lctx = enriched.leadId && isColdKind ? await loadLeadContext(enriched.leadId).catch(() => null) : null;
  const research = lctx?.business_context ?? null;
  const rawProblem = (enriched.problem ?? '').replace(/\[Phone \/ WhatsApp:[^\]]+\]/gi, '').trim();
  const { human: humanProblem } = splitProblemStatement(rawProblem);
  // With stored research, problem_statement holds our own inference, not their words.
  enriched = { ...enriched, problem: research ? null : humanProblem || null };

  if (isColdKind && !research && rawProblem && !humanProblem) {
    return skippedWhatsAppResult(
      enriched,
      normalizedPhone,
      'No evidence of a business problem yet (only site-scan data). Add a note about their business or re-run discovery.',
    );
  }

  const queryForLearning = [
    enriched.company ?? '',
    enriched.goals ?? '',
    enriched.problem ?? '',
    enriched.primaryTrack ?? '',
    enriched.angle ?? 'intro',
  ]
    .join(' ')
    .slice(0, 400);

  const learningCtx = await getActiveLearningContext(queryForLearning).catch(() => ({
    rules: [],
    examples: [],
  }));
  const addendum = buildHumanPromptAddendum(learningCtx.rules, learningCtx.examples);
  const rulesAppliedIds = learningCtx.rules
    .filter((r) => r.status === 'active')
    .slice(0, 12)
    .map((r) => r.id);

  const wantsBookingLink =
    ctx.kind === 'inbox_reply' ||
    /book|cal\.com|calendly|calendar|schedule|link/i.test(ctx.instruction ?? '');

  const systemPrompt = [
    'You are the FounderOS WhatsApp outreach assistant for Tedora.',
    'Write a short, natural, human WhatsApp message ready for the operator to review, tweak if needed, and send.',
    'Strict WhatsApp Formatting & Voice Rules:',
    '1. Write like a founder texting 1:1 on WhatsApp: 2 to 3 crisp conversational sentences (roughly 120 to 300 characters unless told otherwise).',
    '2. NEVER format as an email: NO "Subject:", NO "Dear", NO bullet lists, NO formal sign-offs like "Best regards" or "Tedora Team".',
    '3. Avoid hollow AI openers ("I hope this finds you well", "Thank you for reaching out") and buzzwords ("seamless", "unlock", "leverage", "revolutionize").',
    '4. Do NOT use emojis unless explicitly requested in the operator instruction.',
    '5. Never include placeholder brackets like [Name] or [Company]. Use real details provided below.',
    '6. Only state facts present in the prospect profile or conversation. Never invent metrics, pricing, or commitments.',
    wantsBookingLink
      ? '7. Only include a scheduling link if already explicitly supplied by the operator.'
      : '7. Do NOT include any calendar or booking links (no cal.com / calendly.com) on cold outreach.',
    `8. Angle guidance: ${angleInstructionFor(enriched.angle)}`,
    '9. Output ONLY the plain WhatsApp message text: no markdown fences, no commentary, no surrounding quotes.',
    ...(research
      ? [
          '10. This is COLD outreach from our own research. Open with the business problem in plain words. NEVER imply they contacted us, wrote to us or enquired, and never mention ad pixels, tracking tags, tech stack or that their site was scanned.',
        ]
      : []),
    '',
    addendum,
  ].join('\n');

  const cleanProblem = (enriched.problem ?? '')
    .replace(/\[Phone \/ WhatsApp:[^\]]+\]/gi, '')
    .trim();

  const profileLines = [
    `Channel Context: ${enriched.kind || 'prospect'}`,
    enriched.name ? `Prospect Name: ${enriched.name}` : null,
    enriched.company ? `Company: ${enriched.company}` : null,
    enriched.primaryTrack ? `Sprint Track: ${enriched.primaryTrack}` : null,
    enriched.skillLevel ? `Skill Level: ${enriched.skillLevel}` : null,
    enriched.status ? `Pipeline Status: ${enriched.status}` : null,
    enriched.priority ? `Priority: ${enriched.priority}` : null,
    enriched.goals ? `Goals: ${enriched.goals}` : null,
    cleanProblem ? `Problem / Notes: ${cleanProblem.slice(0, 600)}` : null,
    research ? `What the business does (our research, not something they told us): ${research.summary}` : null,
    ...(research
      ? research.problems.map(
          (p, i) => `Likely problem ${i + 1}: ${p.problem} (evidence: ${p.evidence})`,
        )
      : []),
    enriched.budget ? `Budget Range: ${enriched.budget}` : null,
    enriched.timeline ? `Timeline: ${enriched.timeline}` : null,
    enriched.address ? `Location: ${enriched.address}` : null,
  ].filter(Boolean);

  const threadLines = (enriched.messages ?? [])
    .slice(-6)
    .map((m) => `[${m.from === 'me' ? 'Us' : m.author || enriched.name || 'Prospect'}]: ${m.text.trim().slice(0, 600)}`);

  const userPrompt = [
    '=== Prospect Profile ===',
    profileLines.length > 0 ? profileLines.join('\n') : `Phone: ${enriched.phone}`,
    ...(threadLines.length > 0 ? ['', '=== Recent WhatsApp Conversation ===', ...threadLines] : []),
    ...(enriched.instruction?.trim()
      ? ['', `=== Operator Custom Instruction ===\n${enriched.instruction.trim()}`]
      : []),
  ].join('\n');

  let finalDraft = '';
  let usedFallback = false;

  try {
    const res = await llmChat({
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
    finalDraft = cleanWhatsAppDraft(res.text);
  } catch {
    finalDraft = '';
  }

  if (!finalDraft) {
    if (research) {
      // Cold outreach from research: a generic template would drop the business
      // problem and could imply they wrote to us, so don't send one.
      return skippedWhatsAppResult(
        enriched,
        normalizedPhone,
        'The drafting model did not return a message. Try again.',
      );
    }
    finalDraft = buildFallbackWhatsAppMessage(enriched);
    usedFallback = true;
  }

  if (!wantsBookingLink) {
    finalDraft = stripBookingLinksIfIneligible(finalDraft, null, false);
  }

  const contextSummary = [
    'WhatsApp',
    enriched.company || enriched.name || normalizedPhone || enriched.phone,
    enriched.angle || enriched.kind || 'prospect',
  ]
    .filter(Boolean)
    .join(' - ');

  return {
    draft: finalDraft,
    waUrl: buildWhatsAppUrl(enriched.phone, finalDraft),
    normalizedPhone,
    usedFallback,
    rulesAppliedIds,
    rulesAppliedCount: rulesAppliedIds.length,
    contextSummary,
    leadId: enriched.leadId ?? null,
  };
}
