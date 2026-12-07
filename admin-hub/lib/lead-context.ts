import { chat as llmChat } from '@/lib/connectors/llm';
import { resolveCred } from '@/lib/creds';

/**
 * Lead context: what a prospect's business does and the problems we can
 * support with evidence. Ad/tracking/tech signals are kept in `signals`, apart
 * from the business problem, so they can back a claim but never replace it.
 */

export type BusinessProblem = {
  problem: string;
  evidence: string;
};

export type BusinessContext = {
  summary: string;
  audience: string;
  problems: BusinessProblem[];
  confidence: 'low' | 'medium' | 'high';
};

export type LeadSignals = {
  adSignals: string[];
  techStack: string[];
  bookingTools: string[];
  painSignals: string[];
  loadMs: number | null;
};

export type LeadContextRecord = {
  lead_id: string;
  business_context: BusinessContext | null;
  signals: LeadSignals;
  category: string | null;
  website: string | null;
};

export type BusinessContextInput = {
  companyName: string;
  category: string | null;
  website: string | null;
  address: string | null;
  rating: number | null;
  reviewCount: number | null;
  /** Site description + page excerpt + provider snippet, already joined. */
  siteText: string;
  signals: LeadSignals;
  /** The offer/ICP the outreach is for, so problems are framed relevantly. */
  offer?: string | null;
};

const MAX_SITE_TEXT = 1800;

/** Segment prefixes that mark scan output (not a human-stated business problem). */
const SIGNAL_SEGMENT =
  /^(audit signals|ad pixels|tech|site|rating|location|category|source|linkedin|email|\[phone)/i;

/**
 * Split a stored problem_statement into the human-written part and the scan
 * output part. Older autopilot leads stored scan output ("Audit signals: ...
 * Ad pixels: ...") in problem_statement; website-form leads store the
 * prospect's own words. Only the latter counts as business-problem evidence.
 */
export function splitProblemStatement(text: string | null | undefined): {
  human: string;
  scan: string;
} {
  if (!text) return { human: '', scan: '' };
  const human: string[] = [];
  const scan: string[] = [];
  for (const seg of text.split(' · ')) {
    const t = seg.trim();
    if (!t) continue;
    (SIGNAL_SEGMENT.test(t) ? scan : human).push(t);
  }
  return { human: human.join(' · '), scan: scan.join(' · ') };
}

function stripFences(text: string): string {
  const t = text.trim();
  const fenced = t.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
  return fenced ? fenced[1].trim() : t;
}

function clean(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Validate/normalise model output into a BusinessContext; null if nothing usable. */
export function parseBusinessContext(raw: string): BusinessContext | null {
  let data: unknown;
  try {
    data = JSON.parse(stripFences(raw));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  // The page is an article, directory, listing or other non-business: not a lead.
  if (o.isBusiness === false) return null;

  const summary = clean(o.summary, 320);
  const audience = clean(o.audience, 200);
  const problems: BusinessProblem[] = [];
  if (Array.isArray(o.problems)) {
    for (const p of o.problems) {
      if (!p || typeof p !== 'object') continue;
      const rec = p as Record<string, unknown>;
      const problem = clean(rec.problem, 240);
      const evidence = clean(rec.evidence, 240);
      // A problem with no cited evidence is a guess; drop it.
      if (problem && evidence) problems.push({ problem, evidence });
      if (problems.length >= 2) break;
    }
  }
  if (!summary || problems.length === 0) return null;

  const confidence =
    o.confidence === 'high' || o.confidence === 'medium' || o.confidence === 'low'
      ? o.confidence
      : 'low';
  return { summary, audience, problems, confidence };
}

/**
 * Ask the model what this business does, who it serves, and up to two likely
 * problems, each tied to something observed. Returns null when the evidence
 * does not support a business problem (the caller then has no context rather
 * than an invented one).
 */
export async function generateBusinessContext(
  input: BusinessContextInput,
): Promise<BusinessContext | null> {
  const siteText = input.siteText.replace(/\s+/g, ' ').trim().slice(0, MAX_SITE_TEXT);
  if (!siteText && !input.category) return null;

  const system = [
    'You are a B2B research analyst. From the observed facts only, describe a prospect business and the problems it likely has.',
    'Rules:',
    '1. Use only the observed facts given. NEVER invent revenue, customers, tools, or problems the facts do not support.',
    '2. A problem is about the BUSINESS (losing enquiries, slow follow-up, manual admin, weak repeat bookings, unclear offer), not about tracking pixels or site tech.',
    '3. Ad pixels, tech stack and missing booking tools may be cited as evidence for a problem, never as the problem itself.',
    '4. Each problem needs an "evidence" field quoting or paraphrasing the specific observed fact behind it.',
    '5. If the facts do not support any business problem, return {"summary":"","audience":"","problems":[],"confidence":"low"}.',
    '6. Respond ONLY with raw JSON: {"isBusiness":boolean,"summary":string,"audience":string,"problems":[{"problem":string,"evidence":string}],"confidence":"low"|"medium"|"high"}',
    '7. summary: one sentence on what the business does. audience: who it serves. At most 2 problems.',
    '8. Set "isBusiness" to false when the page is an article, blog, news, directory/listing, government or other non-commercial page rather than a business that sells to customers; then leave the other fields empty.',
  ].join('\n');

  const user = JSON.stringify({
    company: input.companyName,
    category: input.category,
    website: input.website,
    location: input.address,
    rating: input.rating,
    reviewCount: input.reviewCount,
    siteText,
    observedSignals: input.signals,
    ...(input.offer?.trim() ? { offerBeingPitched: input.offer.trim() } : {}),
  });

  try {
    const res = await llmChat({ system, messages: [{ role: 'user', content: user }] });
    return parseBusinessContext(res.text);
  } catch {
    return null;
  }
}

/** One-or-two sentence problem statement for tedora_leads.problem_statement. */
export function businessProblemStatement(ctx: BusinessContext): string {
  const problems = ctx.problems.map((p) => p.problem.replace(/[.\s]+$/, '')).join('; ');
  return `${ctx.summary.replace(/[.\s]+$/, '')}. Likely problem: ${problems}.`.slice(0, 480);
}

function supabaseRest(): { url: string; key: string } | null {
  const url = (
    resolveCred('SUPABASE_URL', []) ||
    resolveCred('NEXT_PUBLIC_SUPABASE_URL', []) ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  const key = (
    resolveCred('SUPABASE_SERVICE_ROLE_KEY', []) ||
    resolveCred('SUPABASE_ANON_KEY', []) ||
    ''
  ).trim();
  return url && key ? { url, key } : null;
}

/** Best-effort upsert into public.lead_context. Never throws. */
export async function saveLeadContexts(records: LeadContextRecord[]): Promise<void> {
  if (records.length === 0) return;
  const cfg = supabaseRest();
  if (!cfg) return;
  const now = new Date().toISOString();
  try {
    const res = await fetch(`${cfg.url}/rest/v1/lead_context?on_conflict=lead_id`, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(records.map((r) => ({ ...r, generated_at: now, updated_at: now }))),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.warn('[lead-context] save failed:', res.status, (await res.text().catch(() => '')).slice(0, 200));
    }
  } catch (err) {
    console.warn('[lead-context] save exception:', (err as Error).message);
  }
}

/** Load stored context for a lead; null when absent or Supabase is unavailable. */
export async function loadLeadContext(leadId: string | null | undefined): Promise<LeadContextRecord | null> {
  if (!leadId) return null;
  const cfg = supabaseRest();
  if (!cfg) return null;
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/lead_context?lead_id=eq.${encodeURIComponent(leadId)}&limit=1`,
      {
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as LeadContextRecord[];
    return rows[0] ?? null;
  } catch {
    return null;
  }
}
