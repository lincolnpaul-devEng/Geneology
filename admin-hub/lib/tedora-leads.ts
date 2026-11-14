/**
 * Tedora leads: sprint form submissions from the portfolio site.
 * These live in the `public.tedora_leads` table (not the founderos schema),
 * queried directly via the shared Postgres handle with an explicit schema.
 */
import { databaseUrl } from '@/lib/db/pg';
import { resolveCred } from '@/lib/creds';

export type TedoraLead = {
  id: string;
  client_name: string;
  client_email: string;
  company_name: string | null;
  phone: string | null;
  goals: string | null;
  problem_statement: string | null;
  budget_range: string | null;
  timeline: string | null;
  status: string;
  scheduled_call: string | null;
  proposal_sent: boolean;
  created_at: string;
  updated_at: string;
};

export type LeadIntelligence = {
  id: string;
  lead_id: string;
  ai_score: number;
  priority_label: string;
  top_contributing_factors: unknown[];
  last_analyzed_at: string;
};

function parsePhone(rawPhone: unknown, problem: unknown): string | null {
  if (typeof rawPhone === 'string' && rawPhone.trim()) return rawPhone.trim();
  if (typeof problem === 'string') {
    const m = problem.match(/\[Phone \/ WhatsApp:\s*([^\]]+)\]/i);
    if (m && m[1].trim()) return m[1].trim();
  }
  return null;
}

async function fetchLeadsViaRest(): Promise<TedoraLead[]> {
  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim() || resolveCred('SUPABASE_ANON_KEY', [])?.trim();
  if (!url || !key) return [];

  try {
    const res = await fetch(`${url}/rest/v1/tedora_leads?select=*&order=created_at.desc`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      client_name: String(r.client_name ?? ''),
      client_email: String(r.client_email ?? ''),
      company_name: r.company_name ? String(r.company_name) : null,
      phone: parsePhone(r.phone, r.problem_statement),
      goals: r.goals ? String(r.goals) : null,
      problem_statement: r.problem_statement ? String(r.problem_statement) : null,
      budget_range: r.budget_range ? String(r.budget_range) : null,
      timeline: r.timeline ? String(r.timeline) : null,
      status: String(r.status ?? 'new'),
      scheduled_call: r.scheduled_call ? String(r.scheduled_call) : null,
      proposal_sent: Boolean(r.proposal_sent),
      created_at: String(r.created_at ?? ''),
      updated_at: String(r.updated_at ?? r.created_at ?? ''),
    }));
  } catch (err) {
    console.warn('[tedora-leads] REST fetch failed:', (err as Error).message);
    return [];
  }
}

/** Read all tedora_leads from the public schema, newest first. */
export async function fetchTedoraLeads(): Promise<TedoraLead[]> {
  if (databaseUrl()) {
    try {
      const postgres = (await import('postgres')).default;
      const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
      const rows = await sql`
        SELECT id, client_name, client_email, company_name, phone, goals,
               problem_statement, budget_range, timeline, status,
               scheduled_call, proposal_sent, created_at, updated_at
        FROM public.tedora_leads
        ORDER BY created_at DESC
      `;
      await sql.end({ timeout: 1 });
      return rows.map((r) => ({
        id: String(r.id),
        client_name: String(r.client_name),
        client_email: String(r.client_email),
        company_name: r.company_name ? String(r.company_name) : null,
        phone: parsePhone(r.phone, r.problem_statement),
        goals: r.goals ? String(r.goals) : null,
        problem_statement: r.problem_statement ? String(r.problem_statement) : null,
        budget_range: r.budget_range ? String(r.budget_range) : null,
        timeline: r.timeline ? String(r.timeline) : null,
        status: String(r.status ?? 'new'),
        scheduled_call: r.scheduled_call ? String(r.scheduled_call) : null,
        proposal_sent: Boolean(r.proposal_sent),
        created_at: String(r.created_at),
        updated_at: String(r.updated_at),
      }));
    } catch (err) {
      console.warn('[tedora-leads] Postgres fetch failed, trying REST:', (err as Error).message);
    }
  }

  // Fallback to Supabase REST API
  return fetchLeadsViaRest();
}

/** Read intelligence for a set of lead IDs. */
export async function fetchLeadIntelligence(leadIds: string[]): Promise<LeadIntelligence[]> {
  if (!databaseUrl() || leadIds.length === 0) return [];
  try {
    const postgres = (await import('postgres')).default;
    const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
    const rows = await sql`
      SELECT id, lead_id, ai_score, priority_label, top_contributing_factors, last_analyzed_at
      FROM public.lead_intelligence
      WHERE lead_id = ANY(${leadIds}::uuid[])
    `;
    await sql.end({ timeout: 1 });
    return rows.map((r) => ({
      id: String(r.id),
      lead_id: String(r.lead_id),
      ai_score: Number(r.ai_score ?? 0),
      priority_label: String(r.priority_label ?? 'Cold'),
      top_contributing_factors: Array.isArray(r.top_contributing_factors) ? r.top_contributing_factors : [],
      last_analyzed_at: String(r.last_analyzed_at),
    }));
  } catch (err) {
    console.warn('[tedora-leads] intelligence fetch failed:', (err as Error).message);
    return [];
  }
}
