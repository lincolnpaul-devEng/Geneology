/**
 * Portfolio project contribution days in Tedora Supabase
 * (`tedora_portfolio_projects` + `tedora_project_contributions`).
 * FounderOS writes via service role; the public site reads with anon.
 */
import { tedoraSiteCreds } from '@/lib/tedora-site-settings';

export type PortfolioProject = {
  id: string;
  name: string;
  slug: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  total?: number;
};

export type ContributionRow = {
  id: string;
  project_id: string;
  day: string;
  count: number;
  note: string | null;
  updated_at: string;
};

function authHeaders(key: string, extra?: HeadersInit): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

function missingTablesHint(status: number): string | undefined {
  if (status === 404 || status === 406) {
    return 'Tables missing — run portfolio-site/supabase/migrations/20261112_project_contributions.sql in Supabase';
  }
  return undefined;
}

export async function listProjects(): Promise<{
  ok: boolean;
  configured: boolean;
  projects: PortfolioProject[];
  error?: string;
}> {
  const creds = tedoraSiteCreds();
  if (!creds) {
    return {
      ok: false,
      configured: false,
      projects: [],
      error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured',
    };
  }
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_portfolio_projects?select=*&order=created_at.desc`,
      {
        headers: authHeaders(creds.key),
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      },
    );
    const hint = missingTablesHint(res.status);
    if (hint) return { ok: false, configured: true, projects: [], error: hint };
    if (!res.ok) throw new Error(`Supabase REST ${res.status}`);
    const projects = (await res.json()) as PortfolioProject[];

    // Attach totals (sum of counts) for the admin list.
    if (projects.length) {
      const ids = projects.map((p) => p.id);
      const filter = ids.map((id) => `project_id.eq.${id}`).join(',');
      const cRes = await fetch(
        `${creds.url}/rest/v1/tedora_project_contributions?or=(${filter})&select=project_id,count`,
        {
          headers: authHeaders(creds.key),
          signal: AbortSignal.timeout(8000),
          cache: 'no-store',
        },
      );
      if (cRes.ok) {
        const rows = (await cRes.json()) as Array<{ project_id: string; count: number }>;
        const totals = new Map<string, number>();
        for (const r of rows) {
          totals.set(r.project_id, (totals.get(r.project_id) ?? 0) + Number(r.count || 0));
        }
        for (const p of projects) p.total = totals.get(p.id) ?? 0;
      }
    }

    return { ok: true, configured: true, projects };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      projects: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function createProject(name: string, slug?: string | null): Promise<{
  ok: boolean;
  project?: PortfolioProject;
  error?: string;
}> {
  const creds = tedoraSiteCreds();
  if (!creds) return { ok: false, error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured' };
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: 'Name is required' };
  const body = {
    name: trimmed,
    slug: slug?.trim() || trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    is_active: true,
    updated_at: new Date().toISOString(),
  };
  try {
    const res = await fetch(`${creds.url}/rest/v1/tedora_portfolio_projects`, {
      method: 'POST',
      headers: authHeaders(creds.key, { Prefer: 'return=representation' }),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Supabase REST ${res.status}: ${t.slice(0, 200)}`);
    }
    const rows = (await res.json()) as PortfolioProject[];
    return { ok: true, project: rows[0] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function updateProject(
  id: string,
  patch: { name?: string; is_active?: boolean; slug?: string | null },
): Promise<{ ok: boolean; project?: PortfolioProject; error?: string }> {
  const creds = tedoraSiteCreds();
  if (!creds) return { ok: false, error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured' };
  if (!id) return { ok: false, error: 'Project id required' };
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) body.name = patch.name.trim();
  if (patch.is_active !== undefined) body.is_active = patch.is_active;
  if (patch.slug !== undefined) body.slug = patch.slug;
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_portfolio_projects?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: authHeaders(creds.key, { Prefer: 'return=representation' }),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Supabase REST ${res.status}: ${t.slice(0, 200)}`);
    }
    const rows = (await res.json()) as PortfolioProject[];
    return { ok: true, project: rows[0] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function listContributions(projectId: string): Promise<{
  ok: boolean;
  configured: boolean;
  rows: ContributionRow[];
  error?: string;
}> {
  const creds = tedoraSiteCreds();
  if (!creds) {
    return {
      ok: false,
      configured: false,
      rows: [],
      error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured',
    };
  }
  if (!projectId) return { ok: false, configured: true, rows: [], error: 'projectId required' };
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_project_contributions?project_id=eq.${encodeURIComponent(projectId)}&select=*&order=day.desc`,
      {
        headers: authHeaders(creds.key),
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      },
    );
    const hint = missingTablesHint(res.status);
    if (hint) return { ok: false, configured: true, rows: [], error: hint };
    if (!res.ok) throw new Error(`Supabase REST ${res.status}`);
    const rows = (await res.json()) as ContributionRow[];
    return { ok: true, configured: true, rows };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      rows: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Upsert one day count for a project. */
export async function upsertContribution(input: {
  projectId: string;
  day: string;
  count: number;
  note?: string | null;
}): Promise<{ ok: boolean; row?: ContributionRow; error?: string }> {
  const creds = tedoraSiteCreds();
  if (!creds) return { ok: false, error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured' };
  const day = input.day.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, error: 'day must be YYYY-MM-DD' };
  if (!input.projectId) return { ok: false, error: 'projectId required' };
  const count = Math.max(0, Math.floor(Number(input.count)));
  if (!Number.isFinite(count)) return { ok: false, error: 'Invalid count' };
  const body = {
    project_id: input.projectId,
    day,
    count,
    note: input.note?.trim() || null,
    updated_at: new Date().toISOString(),
  };
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_project_contributions?on_conflict=project_id,day`,
      {
        method: 'POST',
        headers: authHeaders(creds.key, {
          Prefer: 'resolution=merge-duplicates,return=representation',
        }),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Supabase REST ${res.status}: ${t.slice(0, 200)}`);
    }
    const rows = (await res.json()) as ContributionRow[];
    return { ok: true, row: rows[0] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function deleteContribution(id: string): Promise<{ ok: boolean; error?: string }> {
  const creds = tedoraSiteCreds();
  if (!creds) return { ok: false, error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured' };
  if (!id) return { ok: false, error: 'id required' };
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_project_contributions?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: authHeaders(creds.key),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Supabase REST ${res.status}: ${t.slice(0, 200)}`);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
