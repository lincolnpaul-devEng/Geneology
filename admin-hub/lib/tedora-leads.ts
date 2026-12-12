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
  address: string | null;
  latitude: number | null;
  longitude: number | null;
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

function parseCoord(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function rowToTedoraLead(r: Record<string, unknown>, fallbackNow = ''): TedoraLead {
  return {
    id: String(r.id),
    client_name: String(r.client_name ?? ''),
    client_email: String(r.client_email ?? ''),
    company_name: r.company_name ? String(r.company_name) : null,
    phone: parsePhone(r.phone, r.problem_statement),
    address: r.address ? String(r.address) : null,
    latitude: parseCoord(r.latitude),
    longitude: parseCoord(r.longitude),
    goals: r.goals ? String(r.goals) : null,
    problem_statement: r.problem_statement ? String(r.problem_statement) : null,
    budget_range: r.budget_range ? String(r.budget_range) : null,
    timeline: r.timeline ? String(r.timeline) : null,
    status: String(r.status ?? 'new'),
    scheduled_call: r.scheduled_call ? String(r.scheduled_call) : null,
    proposal_sent: Boolean(r.proposal_sent),
    created_at: String(r.created_at ?? fallbackNow),
    updated_at: String(r.updated_at ?? r.created_at ?? fallbackNow),
  };
}

export type TedoraLeadsResult = { leads: TedoraLead[]; error?: string };

async function fetchLeadsViaRest(): Promise<TedoraLeadsResult> {
  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim() || resolveCred('SUPABASE_ANON_KEY', [])?.trim();
  if (!url || !key) {
    return { leads: [], error: 'No Supabase connection is configured (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or DATABASE_URL), so the prospect list cannot be read.' };
  }

  try {
    const res = await fetch(`${url}/rest/v1/tedora_leads?select=*&order=created_at.desc`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 140);
      return { leads: [], error: `Supabase refused the prospect query (${res.status}${detail ? `: ${detail}` : ''}).` };
    }
    const rows = (await res.json()) as Record<string, unknown>[];
    return { leads: rows.map((r) => rowToTedoraLead(r)) };
  } catch (err) {
    console.warn('[tedora-leads] REST fetch failed:', (err as Error).message);
    return { leads: [], error: `Could not reach Supabase to read prospects (${(err as Error).message}).` };
  }
}

/**
 * Read all tedora_leads, newest first, and say WHY when it comes back empty.
 * An unreachable database used to look identical to "zero prospects".
 */
export async function fetchTedoraLeadsChecked(): Promise<TedoraLeadsResult> {
  let pgError: string | undefined;
  if (databaseUrl()) {
    try {
      const postgres = (await import('postgres')).default;
      const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
      const rows = await sql`
        SELECT id, client_name, client_email, company_name, phone, address, latitude, longitude,
               goals, problem_statement, budget_range, timeline, status,
               scheduled_call, proposal_sent, created_at, updated_at
        FROM public.tedora_leads
        ORDER BY created_at DESC
      `;
      await sql.end({ timeout: 1 });
      return { leads: rows.map((r) => rowToTedoraLead(r)) };
    } catch (err) {
      pgError = (err as Error).message;
      console.warn('[tedora-leads] Postgres fetch failed, trying REST:', pgError);
    }
  }
  const rest = await fetchLeadsViaRest();
  if (rest.error && pgError) rest.error = `${rest.error} (Postgres: ${pgError.slice(0, 120)})`;
  return rest;
}

/** Read all tedora_leads from the public schema, newest first. */
export async function fetchTedoraLeads(): Promise<TedoraLead[]> {
  return (await fetchTedoraLeadsChecked()).leads;
}

/** Update an existing lead in public.tedora_leads */
export async function updateTedoraLead(
  leadId: string,
  updates: {
    status?: string;
    phone?: string | null;
    company_name?: string | null;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    scheduled_call?: string | null;
    proposal_sent?: boolean;
    problem_statement?: string | null;
    goals?: string | null;
    budget_range?: string | null;
    timeline?: string | null;
  }
): Promise<boolean> {
  const now = new Date().toISOString();
  if (databaseUrl()) {
    try {
      const postgres = (await import('postgres')).default;
      const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
      const payload: Record<string, unknown> = {
        ...updates,
        updated_at: now,
      };
      const updated = await sql`
        UPDATE public.tedora_leads
        SET ${sql(payload)}
        WHERE id = ${leadId}
        RETURNING id
      `;
      await sql.end({ timeout: 1 });
      return updated.length > 0; // zero rows = no such lead, not a success
    } catch (err) {
      console.warn('[tedora-leads] Postgres update failed, trying REST:', (err as Error).message);
    }
  }

  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim() || resolveCred('SUPABASE_ANON_KEY', [])?.trim();
  if (!url || !key) {
    console.warn('[tedora-leads] missing Supabase credentials for update');
    return false;
  }

  const payload: Record<string, unknown> = {
    ...updates,
    updated_at: now,
  };

  try {
    const res = await fetch(`${url}/rest/v1/tedora_leads?id=eq.${encodeURIComponent(leadId)}`, {
      method: 'PATCH',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return false;
    const changed = (await res.json().catch(() => [])) as unknown[];
    return Array.isArray(changed) && changed.length > 0;
  } catch (err) {
    console.warn('[tedora-leads] REST patch failed:', (err as Error).message);
    return false;
  }
}

/** Read a single lead by ID */
export async function getTedoraLead(leadId: string): Promise<TedoraLead | null> {
  const all = await fetchTedoraLeads();
  return all.find((l) => l.id === leadId) ?? null;
}

export type InsertTedoraLeadInput = {
  client_name: string;
  client_email: string;
  company_name?: string | null;
  phone?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  goals?: string | null;
  problem_statement?: string | null;
  budget_range?: string | null;
  timeline?: string | null;
  status?: string;
  priority_label?: 'Hot' | 'Warm' | 'Cold' | 'New';
};

/** Add a new prospective client directly into public.tedora_leads */
export async function insertTedoraLead(input: InsertTedoraLeadInput): Promise<TedoraLead | null> {
  const now = new Date().toISOString();
  const dbPayload = {
    client_name: input.client_name.trim(),
    client_email: input.client_email.trim().toLowerCase(),
    company_name: input.company_name?.trim() || null,
    phone: input.phone?.trim() || null,
    address: input.address?.trim() || null,
    latitude: typeof input.latitude === 'number' && Number.isFinite(input.latitude) ? input.latitude : null,
    longitude: typeof input.longitude === 'number' && Number.isFinite(input.longitude) ? input.longitude : null,
    goals: input.goals?.trim() || null,
    problem_statement: input.problem_statement?.trim() || null,
    budget_range: input.budget_range?.trim() || null,
    timeline: input.timeline?.trim() || null,
    status: input.status?.trim() || 'new',
    proposal_sent: false,
    created_at: now,
    updated_at: now,
  };

  if (databaseUrl()) {
    try {
      const postgres = (await import('postgres')).default;
      const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
      const rows = await sql`
        INSERT INTO public.tedora_leads (
          client_name, client_email, company_name, phone, address, latitude, longitude,
          goals, problem_statement, budget_range, timeline, status, proposal_sent,
          created_at, updated_at
        ) VALUES (
          ${dbPayload.client_name}, ${dbPayload.client_email}, ${dbPayload.company_name},
          ${dbPayload.phone}, ${dbPayload.address}, ${dbPayload.latitude}, ${dbPayload.longitude},
          ${dbPayload.goals}, ${dbPayload.problem_statement},
          ${dbPayload.budget_range}, ${dbPayload.timeline}, ${dbPayload.status},
          false, ${now}, ${now}
        )
        RETURNING id, client_name, client_email, company_name, phone, address, latitude, longitude,
                  goals, problem_statement, budget_range, timeline, status,
                  scheduled_call, proposal_sent, created_at, updated_at
      `;
      await sql.end({ timeout: 1 });
      if (rows && rows[0]) {
        return rowToTedoraLead(rows[0], now);
      }
    } catch (err) {
      console.warn('[tedora-leads] Postgres insert failed, trying REST:', (err as Error).message);
    }
  }

  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim() || resolveCred('SUPABASE_ANON_KEY', [])?.trim();
  if (!url || !key) {
    console.warn('[tedora-leads] missing Supabase credentials for insert');
    return null;
  }

  try {
    const res = await fetch(`${url}/rest/v1/tedora_leads`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(dbPayload),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      console.warn('[tedora-leads] insert failed:', res.status, errTxt);
      return null;
    }

    const rows = (await res.json()) as Record<string, unknown>[];
    const r = rows[0];
    if (!r) return null;

    const newLead = rowToTedoraLead(r, now);

    // Optionally create an intelligence record for priority
    if (input.priority_label) {
      const score = input.priority_label === 'Hot' ? 85 : input.priority_label === 'Warm' ? 60 : 30;
      await fetch(`${url}/rest/v1/lead_intelligence`, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          lead_id: newLead.id,
          ai_score: score,
          priority_label: input.priority_label,
          top_contributing_factors: [`Prospect created with ${input.priority_label} priority`],
          last_analyzed_at: now,
        }),
        signal: AbortSignal.timeout(4000),
      }).catch(() => null);
    }

    return newLead;
  } catch (err) {
    console.warn('[tedora-leads] REST insert exception:', (err as Error).message);
    return null;
  }
}

export type BulkInsertTedoraLeadsResult = {
  inserted: TedoraLead[];
  skippedExisting: number;
  failed: number;
};

/** Add a batch of leads from CSV import into public.tedora_leads. */
export async function bulkInsertTedoraLeads(
  inputs: InsertTedoraLeadInput[],
  opts?: { skipDuplicates?: boolean },
): Promise<BulkInsertTedoraLeadsResult> {
  if (inputs.length === 0) {
    return { inserted: [], skippedExisting: 0, failed: 0 };
  }

  const skipDuplicates = opts?.skipDuplicates ?? true;
  const now = new Date().toISOString();
  const normalized = inputs.map((input) => ({
    client_name: input.client_name.trim(),
    client_email: input.client_email.trim().toLowerCase(),
    company_name: input.company_name?.trim() || null,
    phone: input.phone?.trim() || null,
    address: input.address?.trim() || null,
    latitude: typeof input.latitude === 'number' && Number.isFinite(input.latitude) ? input.latitude : null,
    longitude: typeof input.longitude === 'number' && Number.isFinite(input.longitude) ? input.longitude : null,
    goals: input.goals?.trim() || null,
    problem_statement: input.problem_statement?.trim() || null,
    budget_range: input.budget_range?.trim() || null,
    timeline: input.timeline?.trim() || null,
    status: input.status?.trim() || 'new',
    proposal_sent: false,
    created_at: now,
    updated_at: now,
  }));

  const CHUNK_SIZE = 200;

  if (databaseUrl()) {
    const postgres = (await import('postgres')).default;
    const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
    try {
      let pending = normalized;
      let skippedExisting = 0;

      if (skipDuplicates) {
        const emails = Array.from(new Set(normalized.map((n) => n.client_email).filter((e) => e.length > 0)));
        if (emails.length > 0) {
          const existingRows = await sql`
            SELECT LOWER(client_email) AS email
            FROM public.tedora_leads
            WHERE LOWER(client_email) = ANY(${emails}::text[])
          `;
          const existingSet = new Set(existingRows.map((r) => String(r.email)));
          pending = normalized.filter((n) => !n.client_email || !existingSet.has(n.client_email));
          skippedExisting = normalized.length - pending.length;
        }
      }

      const inserted: TedoraLead[] = [];
      let failed = 0;

      for (let i = 0; i < pending.length; i += CHUNK_SIZE) {
        const chunk = pending.slice(i, i + CHUNK_SIZE);
        try {
          const rows = await sql`
            INSERT INTO public.tedora_leads ${sql(
              chunk,
              'client_name',
              'client_email',
              'company_name',
              'phone',
              'address',
              'latitude',
              'longitude',
              'goals',
              'problem_statement',
              'budget_range',
              'timeline',
              'status',
              'proposal_sent',
              'created_at',
              'updated_at',
            )}
            RETURNING id, client_name, client_email, company_name, phone, address, latitude, longitude,
                      goals, problem_statement, budget_range, timeline, status,
                      scheduled_call, proposal_sent, created_at, updated_at
          `;
          for (const r of rows) {
            inserted.push(rowToTedoraLead(r, now));
          }
        } catch (err) {
          console.warn('[tedora-leads] Postgres batch insert chunk failed:', (err as Error).message);
          failed += chunk.length;
        }
      }

      return { inserted, skippedExisting, failed };
    } catch (err) {
      console.warn('[tedora-leads] Postgres bulk insert failed, trying REST:', (err as Error).message);
    } finally {
      await sql.end({ timeout: 1 }).catch(() => {});
    }
  }

  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim() || resolveCred('SUPABASE_ANON_KEY', [])?.trim();
  if (!url || !key) {
    console.warn('[tedora-leads] missing Supabase credentials for bulk insert');
    return { inserted: [], skippedExisting: 0, failed: normalized.length };
  }

  let pending = normalized;
  let skippedExisting = 0;
  if (skipDuplicates) {
    const existing = (await fetchLeadsViaRest()).leads;
    const existingSet = new Set(
      existing.map((e) => e.client_email.trim().toLowerCase()).filter((e) => e.length > 0),
    );
    pending = normalized.filter((n) => !n.client_email || !existingSet.has(n.client_email));
    skippedExisting = normalized.length - pending.length;
  }

  const inserted: TedoraLead[] = [];
  let failed = 0;

  for (let i = 0; i < pending.length; i += CHUNK_SIZE) {
    const chunk = pending.slice(i, i + CHUNK_SIZE);
    try {
      const res = await fetch(`${url}/rest/v1/tedora_leads`, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify(chunk),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        console.warn('[tedora-leads] REST batch insert failed:', res.status, errTxt);
        failed += chunk.length;
        continue;
      }
      const rows = (await res.json()) as Record<string, unknown>[];
      for (const r of rows) {
        inserted.push(rowToTedoraLead(r, now));
      }
    } catch (err) {
      console.warn('[tedora-leads] REST batch insert exception:', (err as Error).message);
      failed += chunk.length;
    }
  }

  return { inserted, skippedExisting, failed };
}

export type InsertLeadIntelligenceInput = {
  lead_id: string;
  ai_score: number;
  priority_label: 'Hot' | 'Warm' | 'Cold' | 'New';
  top_contributing_factors: string[];
};

/** Persist AI qualification scores and contributing proof signals into public.lead_intelligence. */
export async function insertLeadIntelligenceBatch(
  entries: InsertLeadIntelligenceInput[],
): Promise<void> {
  if (entries.length === 0) return;
  const now = new Date().toISOString();

  if (databaseUrl()) {
    const postgres = (await import('postgres')).default;
    const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
    try {
      for (const e of entries) {
        const factorsJson = JSON.stringify(e.top_contributing_factors ?? []);
        await sql`
          INSERT INTO public.lead_intelligence (
            lead_id, ai_score, priority_label, top_contributing_factors, last_analyzed_at
          ) VALUES (
            ${e.lead_id}, ${Math.round(e.ai_score)}, ${e.priority_label},
            ${factorsJson}::jsonb, ${now}
          )
        `;
      }
      return;
    } catch (err) {
      console.warn('[tedora-leads] Postgres intelligence batch failed, trying REST:', (err as Error).message);
    } finally {
      await sql.end({ timeout: 1 }).catch(() => {});
    }
  }

  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim() || resolveCred('SUPABASE_ANON_KEY', [])?.trim();
  if (!url || !key) return;

  try {
    const payload = entries.map((e) => ({
      lead_id: e.lead_id,
      ai_score: Math.round(e.ai_score),
      priority_label: e.priority_label,
      top_contributing_factors: e.top_contributing_factors ?? [],
      last_analyzed_at: now,
    }));
    await fetch(`${url}/rest/v1/lead_intelligence`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.warn('[tedora-leads] REST intelligence batch failed:', (err as Error).message);
  }
}

/** Delete a prospective client from public.tedora_leads */
export async function deleteTedoraLead(leadId: string): Promise<boolean> {
  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim();
  if (!url || !key) return false;

  try {
    const res = await fetch(`${url}/rest/v1/tedora_leads?id=eq.${encodeURIComponent(leadId)}`, {
      method: 'DELETE',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch (err) {
    console.warn('[tedora-leads] delete failed:', (err as Error).message);
    return false;
  }
}

/** Confirm / Promote a website sprint lead into the global client roster */
export async function confirmTedoraLeadToClient(
  leadId: string,
  extra?: { retainer?: boolean; slackChannel?: string | null; supersetProject?: string | null }
) {
  const lead = await getTedoraLead(leadId);
  if (!lead) throw new Error(`Lead ${leadId} not found`);

  const { dataStore } = await import('@/lib/data-store');
  const db = dataStore();

  const confirmed = await db.clientConfirmations.upsert({
    clientId: lead.id,
    name: lead.client_name,
    company: lead.company_name ?? '',
    source: 'website',
    retainer: extra?.retainer ?? false,
    slackChannel: extra?.slackChannel ?? null,
    supersetProject: extra?.supersetProject ?? null,
    confirmedAt: new Date().toISOString(),
  });

  // Keep tedora_leads status updated to signed
  await updateTedoraLead(leadId, { status: 'signed' });

  return confirmed;
}

/** Send email or draft reply back to a lead and record outreach in CRM trail */
export async function sendEmailToLead(params: {
  leadId: string;
  toEmail: string;
  subject: string;
  body: string;
  mode?: 'resend' | 'composio' | 'gsend' | 'mailto';
}): Promise<{ ok: boolean; mode: 'sent' | 'drafted' | 'mailto' | 'failed'; error?: string; mailtoUrl?: string }> {
  const { dataStore } = await import('@/lib/data-store');
  const db = dataStore();
  const id = `outreach-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  // 1. Primary professional outbound email via connected Resend
  if (!params.mode || params.mode === 'resend') {
    try {
      const { sendViaResend } = await import('@/lib/connectors/resend');
      const resendRes = await sendViaResend({
        to: params.toEmail,
        subject: params.subject,
        text: params.body,
      });
      if (resendRes.ok) {
        await db.leadOutreach.insert({
          id,
          leadId: params.leadId,
          toEmail: params.toEmail,
          subject: params.subject,
          body: params.body,
          mode: 'sent',
          createdAt: now,
        });
        await import('@/lib/email-ledger')
          .then(({ recordOutboundEmail }) =>
            recordOutboundEmail({
              leadId: params.leadId,
              toEmail: params.toEmail,
              fromEmail: resendRes.from,
              subject: params.subject,
              bodyText: params.body,
              provider: 'resend',
              providerMessageId: resendRes.messageId ?? id,
              sentAt: now,
            }),
          )
          .catch(() => null);
        await updateTedoraLead(params.leadId, { proposal_sent: true });
        return { ok: true, mode: 'sent' };
      }
    } catch (err) {
      console.warn('[tedora-leads] Resend send failed, falling back:', (err as Error).message);
    }
  }

  // 2. Try Composio Gmail if available & connected
  if (!params.mode || params.mode === 'composio' || params.mode === 'resend') {
    try {
      const { getActiveComposioAccount, composioProxyCall } = await import('@/lib/composio');
      const gmailAcc = await getActiveComposioAccount('gmail');
      if (gmailAcc && gmailAcc.status === 'ACTIVE') {
        const utf8Subject = `=?utf-8?B?${Buffer.from(params.subject).toString('base64')}?=`;
        const messageParts = [
          `To: ${params.toEmail}`,
          `Subject: ${utf8Subject}`,
          'Content-Type: text/plain; charset=utf-8',
          'MIME-Version: 1.0',
          '',
          params.body,
        ];
        const message = messageParts.join('\n');
        const raw = Buffer.from(message).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

        await composioProxyCall({
          endpoint: '/gmail/v1/users/me/messages/send',
          method: 'POST',
          toolkitSlug: 'gmail',
          connectedAccountId: gmailAcc.id,
          body: { raw },
        });

        await db.leadOutreach.insert({
          id,
          leadId: params.leadId,
          toEmail: params.toEmail,
          subject: params.subject,
          body: params.body,
          mode: 'sent',
          createdAt: now,
        });

        await updateTedoraLead(params.leadId, { proposal_sent: true });
        return { ok: true, mode: 'sent' };
      }
    } catch (err) {
      console.warn('[tedora-leads] Composio send failed, falling back:', (err as Error).message);
    }
  }

  // 2. Try gsend verified draft if available
  if (params.mode === 'gsend' || !params.mode) {
    try {
      const { sendEmailReply } = await import('@/lib/connectors/email');
      const gsendRes = await sendEmailReply({
        to: params.toEmail,
        subject: params.subject,
        text: params.body,
      });
      if (gsendRes.ok) {
        await db.leadOutreach.insert({
          id,
          leadId: params.leadId,
          toEmail: params.toEmail,
          subject: params.subject,
          body: params.body,
          mode: 'drafted',
          createdAt: now,
        });
        await updateTedoraLead(params.leadId, { proposal_sent: true });
        return { ok: true, mode: 'drafted' };
      }
    } catch {
      // Continue to mailto fallback
    }
  }

  // 3. Fallback: Generate mailto link and record outreach
  const mailtoUrl = `mailto:${encodeURIComponent(params.toEmail)}?subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.body)}`;

  await db.leadOutreach.insert({
    id,
    leadId: params.leadId,
    toEmail: params.toEmail,
    subject: params.subject,
    body: params.body,
    mode: 'mailto',
    createdAt: now,
  });

  await updateTedoraLead(params.leadId, { proposal_sent: true });
  return { ok: true, mode: 'mailto', mailtoUrl };
}

export type TedoraSprintApplication = {
  id: string;
  created_at: string;
  updated_at: string;
  full_name: string;
  whatsapp_number: string;
  email: string;
  primary_track: string;
  skill_level: string;
  primary_goal: string;
  weekly_availability: string;
  status: string;
  whatsapp_group_status: string;
  admin_notes: string | null;
};

/** Fetch all sprint applications from public.tedora_sprint_applications */
export async function fetchTedoraSprintApplications(): Promise<TedoraSprintApplication[]> {
  if (databaseUrl()) {
    try {
      const postgres = (await import('postgres')).default;
      const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
      const rows = await sql`
        SELECT id, created_at, updated_at, full_name, whatsapp_number, email,
               primary_track, skill_level, primary_goal, weekly_availability,
               status, whatsapp_group_status, admin_notes
        FROM public.tedora_sprint_applications
        ORDER BY created_at DESC
      `;
      await sql.end({ timeout: 1 });
      return rows.map((r) => ({
        id: String(r.id),
        created_at: String(r.created_at ?? ''),
        updated_at: String(r.updated_at ?? r.created_at ?? ''),
        full_name: String(r.full_name ?? ''),
        whatsapp_number: String(r.whatsapp_number ?? ''),
        email: String(r.email ?? ''),
        primary_track: String(r.primary_track ?? ''),
        skill_level: String(r.skill_level ?? ''),
        primary_goal: String(r.primary_goal ?? ''),
        weekly_availability: String(r.weekly_availability ?? ''),
        status: String(r.status ?? 'pending'),
        whatsapp_group_status: String(r.whatsapp_group_status ?? 'not_invited'),
        admin_notes: r.admin_notes ? String(r.admin_notes) : null,
      }));
    } catch (err) {
      console.warn('[tedora-sprint] Postgres fetch failed, trying REST:', (err as Error).message);
    }
  }

  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim() || resolveCred('SUPABASE_ANON_KEY', [])?.trim();
  if (!url || !key) {
    console.warn('[tedora-sprint] Missing SUPABASE_URL or key for REST fetch');
    return [];
  }

  try {
    const res = await fetch(`${url}/rest/v1/tedora_sprint_applications?select=*&order=created_at.desc`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('[tedora-sprint] REST fetch failed:', res.status, res.statusText, errText);
      return [];
    }
    const rows = (await res.json()) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      created_at: String(r.created_at ?? ''),
      updated_at: String(r.updated_at ?? r.created_at ?? ''),
      full_name: String(r.full_name ?? ''),
      whatsapp_number: String(r.whatsapp_number ?? ''),
      email: String(r.email ?? ''),
      primary_track: String(r.primary_track ?? ''),
      skill_level: String(r.skill_level ?? ''),
      primary_goal: String(r.primary_goal ?? ''),
      weekly_availability: String(r.weekly_availability ?? ''),
      status: String(r.status ?? 'pending'),
      whatsapp_group_status: String(r.whatsapp_group_status ?? 'not_invited'),
      admin_notes: r.admin_notes ? String(r.admin_notes) : null,
    }));
  } catch (err) {
    console.warn('[tedora-sprint] fetch failed:', (err as Error).message);
    return [];
  }
}

/** Update an application in public.tedora_sprint_applications */
export async function updateTedoraSprintApplication(
  id: string,
  updates: {
    status?: string;
    whatsapp_group_status?: string;
    admin_notes?: string | null;
  }
): Promise<boolean> {
  if (databaseUrl()) {
    try {
      const postgres = (await import('postgres')).default;
      const sql = postgres(databaseUrl()!, { prepare: false, max: 3, idle_timeout: 10 });
      await sql`
        UPDATE public.tedora_sprint_applications
        SET updated_at = NOW(),
            status = COALESCE(${updates.status ?? null}, status),
            whatsapp_group_status = COALESCE(${updates.whatsapp_group_status ?? null}, whatsapp_group_status),
            admin_notes = CASE WHEN ${updates.admin_notes !== undefined} THEN ${updates.admin_notes ?? null} ELSE admin_notes END
        WHERE id = ${id}
      `;
      await sql.end({ timeout: 1 });
      return true;
    } catch (err) {
      console.warn('[tedora-sprint] Postgres update failed, trying REST:', (err as Error).message);
    }
  }

  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim();
  if (!url || !key) return false;

  try {
    const res = await fetch(`${url}/rest/v1/tedora_sprint_applications?id=eq.${id}`, {
      method: 'PATCH',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(updates),
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch (err) {
    console.warn('[tedora-sprint] update failed:', (err as Error).message);
    return false;
  }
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
