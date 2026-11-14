/**
 * Durable settings store backed by the Tedora Supabase project.
 *
 * On Vercel (no .env.local), integration metadata and non-secret config that
 * needs to persist across deployments lives here. Keys are plain strings
 * (e.g. "composio:github:account_id"), values are JSON-stringified.
 *
 * Falls back gracefully: when Supabase is not configured (local dev without
 * credentials), reads return null and writes are no-ops.
 */
import { resolveCred } from '@/lib/creds';

type SettingsCreds = { url: string; key: string };

function settingsCreds(): SettingsCreds | null {
  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim();
  if (!url || !/^https?:\/\//.test(url) || !key) return null;
  return { url, key };
}

function headers(key: string): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

// ---- Ensure table exists (idempotent, runs once per process) ----

let _ensured = false;

async function ensureTable(creds: SettingsCreds): Promise<boolean> {
  if (_ensured) return true;
  try {
    // Try a simple read; if the table doesn't exist, create it via RPC or
    // just let the first write fail and log a warning.
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admin_settings?select=key&limit=1`,
      { headers: headers(creds.key), signal: AbortSignal.timeout(4000) },
    );
    if (res.ok) {
      _ensured = true;
      return true;
    }
    // Table doesn't exist — try to create it
    if (res.status === 404 || (await res.text()).includes('does not exist')) {
      const createRes = await fetch(`${creds.url}/rest/v1/rpc/exec_sql`, {
        method: 'POST',
        headers: headers(creds.key),
        body: JSON.stringify({
          sql: `
            CREATE TABLE IF NOT EXISTS public.tedora_admin_settings (
              key text PRIMARY KEY,
              value text NOT NULL DEFAULT '',
              updated_at timestamptz NOT NULL DEFAULT now()
            );
            ALTER TABLE public.tedora_admin_settings ENABLE ROW LEVEL SECURITY;
            CREATE POLICY "service_role_only" ON public.tedora_admin_settings
              USING (auth.role() = 'service_role')
              WITH CHECK (auth.role() = 'service_role');
          `,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (createRes.ok) {
        _ensured = true;
        return true;
      }
      // exec_sql RPC might not exist — log warning, user will need to create table manually
      console.warn('[settings-store] Could not auto-create tedora_admin_settings table. Create it manually.');
      return false;
    }
    return false;
  } catch (err) {
    console.warn('[settings-store] ensureTable failed:', err instanceof Error ? err.message : err);
    return false;
  }
}

// ---- Public API ----

export async function getSetting(key: string): Promise<string | null> {
  const creds = settingsCreds();
  if (!creds) return null;
  if (!(await ensureTable(creds))) return null;

  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admin_settings?key=eq.${encodeURIComponent(key)}&select=value&limit=1`,
      { headers: headers(creds.key), signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { value: string }[];
    return rows[0]?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: string): Promise<boolean> {
  const creds = settingsCreds();
  if (!creds) return false;
  if (!(await ensureTable(creds))) return false;

  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admin_settings`,
      {
        method: 'POST',
        headers: {
          ...headers(creds.key),
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(4000),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteSetting(key: string): Promise<boolean> {
  const creds = settingsCreds();
  if (!creds) return false;
  if (!(await ensureTable(creds))) return false;

  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admin_settings?key=eq.${encodeURIComponent(key)}`,
      { method: 'DELETE', headers: headers(creds.key), signal: AbortSignal.timeout(4000) },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const creds = settingsCreds();
  if (!creds) return {};
  if (!(await ensureTable(creds))) return {};

  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admin_settings?select=key,value`,
      { headers: headers(creds.key), signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) return {};
    const rows = (await res.json()) as { key: string; value: string }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}

/** Read all settings with a prefix (e.g. "composio:"). */
export async function getSettingsWithPrefix(prefix: string): Promise<Record<string, string>> {
  const creds = settingsCreds();
  if (!creds) return {};
  if (!(await ensureTable(creds))) return {};

  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admin_settings?key=like.${encodeURIComponent(prefix + '%')}&select=key,value`,
      { headers: headers(creds.key), signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) return {};
    const rows = (await res.json()) as { key: string; value: string }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}
