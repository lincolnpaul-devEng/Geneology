import type { Campaign } from '@/lib/creative-engine/schemas';
import { CampaignSchema } from '@/lib/creative-engine/schemas';
import { readEnvLocal } from '@/lib/creds';

function getSupabaseConfig(): { url: string; key: string } | null {
  const env = readEnvLocal();
  const url = process.env.SUPABASE_URL || env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ''), key };
}

export async function syncCampaignToSupabase(campaign: Campaign): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;

  const payload = {
    id: campaign.id,
    name: campaign.name,
    origin: campaign.origin,
    concept: campaign.concept,
    research: campaign.research ?? null,
    angles: campaign.angles ?? [],
    scripts: campaign.scripts ?? [],
    briefs: campaign.briefs ?? [],
    generations: campaign.generations ?? [],
    assets: campaign.assets ?? [],
    ads_wanted: campaign.adsWanted ?? 0,
    created_at: campaign.createdAt,
    updated_at: campaign.updatedAt,
  };

  try {
    const res = await fetch(`${cfg.url}/rest/v1/campaigns`, {
      method: 'POST',
      headers: {
        'apikey': cfg.key,
        'Authorization': `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates',
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchCampaignFromSupabase(id: string): Promise<Campaign | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(`${cfg.url}/rest/v1/campaigns?id=eq.${encodeURIComponent(id)}&select=*`, {
      headers: {
        'apikey': cfg.key,
        'Authorization': `Bearer ${cfg.key}`,
      },
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    const parsed = CampaignSchema.safeParse({
      id: row.id,
      name: row.name,
      origin: row.origin,
      concept: row.concept,
      research: row.research,
      angles: row.angles,
      scripts: row.scripts,
      briefs: row.briefs,
      generations: row.generations,
      assets: row.assets,
      adsWanted: row.ads_wanted ?? 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function fetchAllCampaignsFromSupabase(): Promise<Campaign[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) return [];

  try {
    const res = await fetch(`${cfg.url}/rest/v1/campaigns?select=*&order=updated_at.desc`, {
      headers: {
        'apikey': cfg.key,
        'Authorization': `Bearer ${cfg.key}`,
      },
    });
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    const out: Campaign[] = [];
    for (const row of rows) {
      const parsed = CampaignSchema.safeParse({
        id: row.id,
        name: row.name,
        origin: row.origin,
        concept: row.concept,
        research: row.research,
        angles: row.angles,
        scripts: row.scripts,
        briefs: row.briefs,
        generations: row.generations,
        assets: row.assets,
        adsWanted: row.ads_wanted ?? 0,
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

export async function deleteCampaignFromSupabase(id: string): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;

  try {
    const res = await fetch(`${cfg.url}/rest/v1/campaigns?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        'apikey': cfg.key,
        'Authorization': `Bearer ${cfg.key}`,
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}
