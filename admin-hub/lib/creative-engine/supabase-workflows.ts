import type { Workflow } from '@/lib/creative-engine/schemas';
import { WorkflowSchema } from '@/lib/creative-engine/schemas';
import { readEnvLocal } from '@/lib/creds';

function getSupabaseConfig(): { url: string; key: string } | null {
  const env = readEnvLocal();
  const url = process.env.SUPABASE_URL || env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ''), key };
}

export async function syncWorkflowToSupabase(w: Workflow): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;

  const payload = {
    id: w.id,
    campaign_id: w.campaignId,
    name: w.name,
    nodes: w.nodes,
    edges: w.edges,
    run_started_at: w.runStartedAt ?? null,
    run_scope: w.runScope ?? null,
    layout_at: w.layoutAt ?? null,
    created_at: w.createdAt,
    updated_at: w.updatedAt,
  };

  try {
    const res = await fetch(`${cfg.url}/rest/v1/workflows`, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchWorkflowFromSupabase(id: string): Promise<Workflow | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/workflows?id=eq.${encodeURIComponent(id)}&select=*`,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    const parsed = WorkflowSchema.safeParse({
      id: row.id,
      campaignId: row.campaign_id,
      name: row.name,
      nodes: row.nodes,
      edges: row.edges,
      runStartedAt: row.run_started_at,
      runScope: row.run_scope,
      layoutAt: row.layout_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function fetchWorkflowsFromSupabase(campaignId?: string | null): Promise<Workflow[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) return [];

  try {
    const query = campaignId
      ? `campaign_id=eq.${encodeURIComponent(campaignId)}&select=*&order=updated_at.desc`
      : 'select=*&order=updated_at.desc';
    const res = await fetch(`${cfg.url}/rest/v1/workflows?${query}`, {
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
    });
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    const out: Workflow[] = [];
    for (const row of rows) {
      const parsed = WorkflowSchema.safeParse({
        id: row.id,
        campaignId: row.campaign_id,
        name: row.name,
        nodes: row.nodes,
        edges: row.edges,
        runStartedAt: row.run_started_at,
        runScope: row.run_scope,
        layoutAt: row.layout_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
      if (parsed.success) out.push(parsed.data);
    }
    return out;
  } catch {
    return [];
  }
}

export async function deleteWorkflowFromSupabase(id: string): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;

  try {
    const res = await fetch(`${cfg.url}/rest/v1/workflows?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}
