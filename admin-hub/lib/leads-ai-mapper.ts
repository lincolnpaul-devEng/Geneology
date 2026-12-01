import { chat as llmChat } from '@/lib/connectors/llm';
import {
  buildHeuristicMappingPlan,
  sanitizeMappingPlan,
  type LeadCsvMappingPlan,
} from '@/lib/leads-csv';

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1];
    if (fenced) {
      try {
        return JSON.parse(fenced) as Record<string, unknown>;
      } catch {
        // continue
      }
    }
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Use the dashboard's configured LLM engine (OpenRouter / Vercel AI Gateway) to map
 * arbitrary CSV headers & sample rows into the leads schema, keeping uncaptured fields null.
 */
export async function planLeadCsvMappingWithAI(
  headers: string[],
  sampleRows: string[][] = [],
): Promise<LeadCsvMappingPlan> {
  const fallback = buildHeuristicMappingPlan(headers, sampleRows);
  if (headers.length === 0 || process.env.LLM_PROVIDER === 'stub') {
    return fallback;
  }

  const compactSamples = sampleRows
    .slice(0, 5)
    .map((row) => headers.map((_, i) => String(row[i] ?? '').trim().slice(0, 120)));

  const systemPrompt = [
    'You are the FounderOS dashboard AI Lead Import Agent.',
    'Map uploaded CSV columns to Tedora lead database fields accurately using ONLY the exact CSV header strings provided.',
    'Rules:',
    '1. Only use exact strings from the `headers` array, or null when the CSV has no matching column.',
    '2. NEVER invent, guess, or fabricate missing values or nonexistent column names. If uncaptured, set null.',
    '3. Map primary fields when present: client_name, first_name, last_name, client_email, company_name, phone, budget_range, timeline, goals, problem_statement, status.',
    '4. Put valuable unmapped metadata columns (such as Job title, LinkedIn, Domain, Company size, Country, Campaign, Industry, Last reply, Source) into `context_columns` so non-empty cells enrich problem_statement cleanly.',
    '5. In `status_map`, map any observed raw status values in sample rows ONLY to: new | scheduled | proposal_sent | negotiating | signed | completed.',
    '6. Respond with ONLY raw JSON matching this exact shape (no markdown fences):',
    '{"client_name":string|null,"first_name":string|null,"last_name":string|null,"client_email":string|null,"company_name":string|null,"phone":string|null,"budget_range":string|null,"timeline":string|null,"goals":string|null,"problem_statement":string|null,"context_columns":string[],"status":string|null,"status_map":{},"summary":string}',
  ].join('\n');

  try {
    const res = await llmChat({
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            headers,
            sampleRows: compactSamples,
          }),
        },
      ],
    });
    const parsed = extractJsonObject(res.text);
    if (!parsed) return fallback;
    return sanitizeMappingPlan({ ...parsed, source: 'ai' }, headers, fallback);
  } catch (err) {
    console.warn('[leads-ai-mapper] falling back to heuristic mapper:', (err as Error).message);
    return fallback;
  }
}
