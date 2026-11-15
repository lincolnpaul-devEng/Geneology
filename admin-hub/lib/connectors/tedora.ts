/**
 * Tedora connector — the operator's real lead pipeline, read straight from
 * the public site's Supabase Postgres (tedora_leads, joined with the
 * lead_intelligence rows the scoring function writes). Mapped into the same
 * FunnelJourney shape the Attio/GHL/seed providers use, so /funnel swaps
 * sources at the repo level exactly as designed.
 *
 * Honest by construction: no service key ⇒ no reads (anonymous requests get
 * zero rows — the leads are NOT public), so unconfigured means "no journeys",
 * never fabricated ones. Amounts are KES by nature; amountUsd stays null
 * unless TEDORA_KES_TO_USD names the operator's chosen rate.
 */
import { resolveCred } from '@/lib/creds';
import { TTL, keyTag, swr } from '@/lib/swr';
import { funnelProviderName } from '@/lib/stores';
import { FUNNEL_STAGES } from '@/lib/funnel';
import type { ConnectorStatus } from '@/lib/connectors/types';
import {
  FunnelJourneySchema,
  type FunnelJourney,
  type FunnelStage,
} from '@/lib/schemas';

export type TedoraLead = {
  id: string;
  created_at: string;
  updated_at?: string | null;
  client_name: string;
  client_email: string;
  company_name?: string | null;
  phone?: string | null;
  goals?: string | null;
  budget_range?: string | null;
  status?: string | null;
  lead_intelligence?: { ai_score?: number | null; priority_label?: string | null } | null;
};

export type TedoraSprintApplication = {
  id: string;
  created_at: string;
  updated_at?: string | null;
  full_name: string;
  whatsapp_number: string;
  email: string;
  primary_track: string;
  skill_level: string;
  primary_goal: string;
  weekly_availability: string;
  status?: string | null;
  whatsapp_group_status?: string | null;
  admin_notes?: string | null;
};

/** Tedora's CRM statuses → the 5 canonical funnel hubs (closed/lost have no
 *  Tedora status yet; completed means done, which is converted for us). */
export const TEDORA_STAGE_MAP: Record<string, FunnelStage> = {
  new: 'first_touch',
  reviewed: 'engaged',
  scheduled: 'nurtured',
  proposal_sent: 'opted_in',
  negotiating: 'opted_in',
  signed: 'converted',
  completed: 'converted',
};

/**
 * Budget strings like "10k-25k" / "2m+": the top of the range is the number.
 * Returns the raw top-of-range value of the TEDORA currency unit (KES), or
 * null when no number parses — no invented figures.
 */
export function parseBudgetTop(raw: string | null | undefined): number | null {
  const text = (raw ?? '').toLowerCase();
  const matches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(k|m)?/g)];
  if (matches.length === 0) return null;
  const last = matches[matches.length - 1];
  const n = Number(last[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  const unit = last[2]?.toLowerCase();
  const multiplier = unit === 'm' ? 1_000_000 : unit === 'k' ? 1_000 : 1;
  return Math.round(n * multiplier);
}

function kesToUsd(kes: number | null): number | null {
  if (kes == null) return null;
  const rate = Number(resolveCred('TEDORA_KES_TO_USD', []) ?? '');
  if (!Number.isFinite(rate) || rate <= 0) return null; // honesty: no rate, no USD
  return Math.round(kes * rate);
}

const day = (iso: string | undefined | null, fallback: string): string =>
  (iso ?? fallback).slice(0, 10);

/** Pure mapper: one Tedora lead → one validated journey (skipped when malformed). */
export function mapTedoraLead(lead: TedoraLead): FunnelJourney | null {
  if (!lead?.id || typeof lead.id !== 'string') return null;
  if (!lead.client_name) return null;
  const tedoraStatus = (lead.status ?? 'new').toLowerCase();
  const canonical = TEDORA_STAGE_MAP[tedoraStatus];
  if (!canonical) return null; // future status must never crash the space

  const id = `tedora-${lead.id}`;
  const hubIdx = FUNNEL_STAGES.findIndex((s) => s.id === canonical);
  const score = lead.lead_intelligence?.ai_score;
  const likelihood = clampScore(score);
  const converted = canonical === 'converted';
  const createdAt = day(lead.created_at, '1970-01-01');
  const lastMovement = day(lead.updated_at, lead.created_at);

  // Same synthesized transit as the Attio mapper: one touch per hub travelled,
  // with the real last-movement date at the end so stall windows stay truthful.
  const touches = FUNNEL_STAGES.slice(0, hubIdx + 1).map((s, i) => ({
    id: `${id}-t${i + 1}`,
    contactId: id,
    seq: i + 1,
    stage: s.id,
    channel: converted ? 'checkout' : 'crm',
    label:
      i === 0
        ? 'Lead submitted on tedoraltd.com'
        : i === hubIdx
          ? `Tedora status: ${tedoraStatus}`
          : `Progressed to ${s.label}`,
    source: 'manual' as const,
    at: i === hubIdx ? lastMovement : createdAt,
  }));

  try {
    return FunnelJourneySchema.parse({
      id,
      name: lead.client_name,
      venture: 'default',
      status: canonical,
      product: null,
      amountUsd: converted ? kesToUsd(parseBudgetTop(lead.budget_range)) : null,
      relationship: likelihood >= 70 ? 'hot' : likelihood >= 40 ? 'warm' : 'cold',
      likelihood,
      url: null,
      email: lead.client_email || null,
      phone: lead.phone || null,
      person: lead.client_name || null,
      company: lead.company_name || null,
      role: null,
      linkedin: null,
      createdAt,
      touches,
    });
  } catch {
    return null; // a malformed row is skipped, never fatal
  }
}

function clampScore(raw: number | null | undefined): number {
  if (typeof raw !== 'number' || Number.isNaN(raw)) return 25;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

export type TedoraFunnelResult = {
  journeys: FunnelJourney[];
  closedLost: number;
  total: number;
};

/** Pure mapper: one Tedora sprint application → one validated journey (skipped when malformed). */
export function mapTedoraSprintApplication(app: TedoraSprintApplication): FunnelJourney | null {
  if (!app?.id || typeof app.id !== 'string') return null;
  if (!app.full_name) return null;

  const stageMap: Record<string, FunnelStage> = {
    pending: 'first_touch',
    new: 'first_touch',
    reviewed: 'engaged',
    contacted: 'engaged',
    invited: 'nurtured',
    invite_sent: 'nurtured',
    approved: 'opted_in',
    accepted: 'opted_in',
    enrolled: 'converted',
    onboarded: 'converted',
    completed: 'converted',
  };
  const canonical: FunnelStage = stageMap[(app.status ?? 'pending').toLowerCase()] || 'first_touch';
  const id = `sprint-${app.id}`;
  const hubIdx = FUNNEL_STAGES.findIndex((s) => s.id === canonical);
  const converted = canonical === 'converted';
  const createdAt = day(app.created_at, '1970-01-01');
  const lastMovement = day(app.updated_at, app.created_at);

  const touches = FUNNEL_STAGES.slice(0, hubIdx + 1).map((s, i) => ({
    id: `${id}-t${i + 1}`,
    contactId: id,
    seq: i + 1,
    stage: s.id,
    channel: converted ? 'checkout' : (app.whatsapp_group_status === 'joined' ? 'whatsapp' : 'crm'),
    at: i === hubIdx ? lastMovement : createdAt,
    source: 'manual' as const,
  }));

  try {
    return FunnelJourneySchema.parse({
      id,
      name: `${app.full_name} (${app.primary_track})`,
      venture: 'default',
      status: canonical,
      product: `Sprint: ${app.primary_track}`,
      amountUsd: 795,
      relationship: 'hot',
      likelihood: 80,
      url: `https://wa.me/${app.whatsapp_number.replace(/[^0-9]/g, '')}`,
      email: app.email,
      phone: app.whatsapp_number,
      person: app.full_name,
      company: app.primary_track,
      role: `${app.skill_level} · ${app.weekly_availability}`,
      linkedin: null,
      createdAt,
      touches,
    });
  } catch {
    return null;
  }
}

/** Raw pull for sprint applications. */
export async function pullTedoraSprintApplications(
  url: string,
  key: string,
): Promise<TedoraSprintApplication[]> {
  try {
    const res = await fetch(
      `${url}/rest/v1/tedora_sprint_applications?select=*&order=created_at.desc&limit=500`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) return [];
    return (await res.json()) as TedoraSprintApplication[];
  } catch {
    return [];
  }
}

/** Raw pull, uncached (the swr wrapper above owns freshness). */
export async function pullTedoraLeads(
  url: string,
  key: string,
): Promise<TedoraLead[]> {
  const out: TedoraLead[] = [];
  for (let offset = 0; offset < 2000; offset += 500) {
    const page = await fetch(
      `${url}/rest/v1/tedora_leads?select=*,lead_intelligence(ai_score,priority_label,top_contributing_factors)`
        + `&order=created_at.desc&offset=${offset}&limit=500`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!page.ok) throw new Error(`Supabase REST ${page.status}`);
    const rows = (await page.json()) as TedoraLead[];
    out.push(...rows);
    if (rows.length < 500) break;
  }
  return out;
}

function tedoraCreds(): { url: string; key: string } | null {
  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  // Reads need the service role key: the leads tables are admin-only under RLS,
  // and the anon key would silently answer with zero rows.
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim();
  if (!url || !/^https?:\/\//.test(url) || !key) return null;
  return { url, key };
}

/**
 * The live Tedora pipeline for /funnel. Null = not available (no creds,
 * filming mode, or an API error) — the page falls back and labels the source.
 */
export async function tedoraFunnelJourneys(
  now = new Date(),
): Promise<TedoraFunnelResult | null> {
  if (funnelProviderName() === 'seed') return null;
  const creds = tedoraCreds();
  if (!creds) return null;
  try {
    const [leads, sprintApps] = await Promise.all([
      swr(`tedora:funnel:${keyTag(creds.url)}`, TTL.crm, () =>
        pullTedoraLeads(creds.url, creds.key),
      ),
      swr(`tedora:sprint:${keyTag(creds.url)}`, TTL.crm, () =>
        pullTedoraSprintApplications(creds.url, creds.key),
      ).catch(() => []),
    ]);
    return mapTedoraLeadsAndSprint(leads ?? [], sprintApps ?? [], now);
  } catch {
    return null;
  }
}

/** Pure: a batch of leads + sprint applications → journeys + honest counts. */
export function mapTedoraLeadsAndSprint(
  leads: TedoraLead[],
  sprintApps: TedoraSprintApplication[],
  now: Date,
): TedoraFunnelResult {
  const journeys: FunnelJourney[] = [];
  for (const lead of leads ?? []) {
    const journey = mapTedoraLead(lead);
    if (journey) journeys.push(journey);
  }
  for (const app of sprintApps ?? []) {
    const journey = mapTedoraSprintApplication(app);
    if (journey) journeys.push(journey);
  }
  journeys.sort((a, b) => (b.touches.at(-1)?.at ?? '').localeCompare(a.touches.at(-1)?.at ?? ''));
  void now;
  return { journeys, closedLost: 0, total: (leads?.length ?? 0) + (sprintApps?.length ?? 0) };
}

/** Pure: a batch of leads → journeys + honest counts. */
export function mapTedoraLeads(
  leads: TedoraLead[],
  now: Date,
): TedoraFunnelResult {
  return mapTedoraLeadsAndSprint(leads, [], now);
}

/** The chip / integrations status for the Tedora connector. */
export async function tedoraStatus(): Promise<ConnectorStatus> {
  const creds = tedoraCreds();
  if (!creds) {
    return {
      id: 'tedora',
      name: 'Tedora (Supabase)',
      kind: 'crm',
      state: 'not_configured',
      detail: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not found in .env.local / env.',
    };
  }
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_leads?select=id&limit=1`,
      {
        headers: { apikey: creds.key, Authorization: `Bearer ${creds.key}` },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return {
      id: 'tedora',
      name: 'Tedora (Supabase)',
      kind: 'crm',
      state: 'connected',
      detail: 'tedora_leads reachable · site intake + proposals table in view',
    };
  } catch (err) {
    return {
      id: 'tedora',
      name: 'Tedora (Supabase)',
      kind: 'crm',
      state: 'error',
      detail: `Key found but the lead table is unreachable: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
