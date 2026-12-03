/**
 * Durable settings store backed by `founderos.settings` — the cloud credential
 * store declared in supabase/founderos-schema.sql and created by
 * supabase/migrations/20261114_connections_cloud_store.sql.
 *
 * Uses direct Postgres (`DATABASE_URL`) when configured and automatically falls
 * back to `service_role`-only Supabase REST RPCs (`founderos_*`) when
 * `DATABASE_URL` is absent (for example in local or serverless environments
 * that only provide `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`).
 */
import { readEnvLocal } from '@/lib/creds';
import { getSql, pgConfigured } from '@/lib/db/pg';

function supabaseRestCreds(): { url: string; serviceKey: string } | null {
  const local = readEnvLocal();
  const url = (
    process.env.SUPABASE_URL ||
    local.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    local.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  const serviceKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    local.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

async function callSettingsRpc<T>(
  fnName: 'founderos_get_settings' | 'founderos_set_setting' | 'founderos_delete_setting',
  body: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false }> {
  const creds = supabaseRestCreds();
  if (!creds) return { ok: false };
  try {
    const res = await fetch(`${creds.url}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: creds.serviceKey,
        Authorization: `Bearer ${creds.serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

export async function getSetting(key: string): Promise<string | null> {
  if (pgConfigured()) {
    try {
      const rows = await getSql()`SELECT value FROM settings WHERE key = ${key} LIMIT 1`;
      return rows[0]?.value ?? null;
    } catch {
      // Fall through to Supabase REST RPC
    }
  }
  const rpc = await callSettingsRpc<Array<{ key: string; value: string }>>(
    'founderos_get_settings',
    { p_prefix: key },
  );
  if (!rpc.ok || !Array.isArray(rpc.data)) return null;
  return rpc.data.find((r) => r.key === key)?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<boolean> {
  if (pgConfigured()) {
    try {
      await getSql()`
        INSERT INTO settings (key, value, updated_at)
        VALUES (${key}, ${value}, ${new Date().toISOString()})
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
      `;
      return true;
    } catch {
      // Fall through to Supabase REST RPC
    }
  }
  const rpc = await callSettingsRpc<boolean>('founderos_set_setting', {
    p_key: key,
    p_value: value,
  });
  return rpc.ok && rpc.data === true;
}

export async function deleteSetting(key: string): Promise<boolean> {
  if (pgConfigured()) {
    try {
      await getSql()`DELETE FROM settings WHERE key = ${key}`;
      return true;
    } catch {
      // Fall through to Supabase REST RPC
    }
  }
  const rpc = await callSettingsRpc<boolean>('founderos_delete_setting', { p_key: key });
  return rpc.ok && rpc.data === true;
}

export async function getAllSettings(): Promise<Record<string, string>> {
  if (pgConfigured()) {
    try {
      const rows = await getSql()`SELECT key, value FROM settings`;
      return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    } catch {
      // Fall through to Supabase REST RPC
    }
  }
  const rpc = await callSettingsRpc<Array<{ key: string; value: string }>>(
    'founderos_get_settings',
    { p_prefix: null },
  );
  if (!rpc.ok || !Array.isArray(rpc.data)) return {};
  return Object.fromEntries(rpc.data.map((r) => [r.key, r.value]));
}

/** Read all settings with a prefix (e.g. "composio:"). */
export async function getSettingsWithPrefix(prefix: string): Promise<Record<string, string>> {
  if (pgConfigured()) {
    try {
      const rows = await getSql()`SELECT key, value FROM settings WHERE key LIKE ${prefix + '%'}`;
      return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    } catch {
      // Fall through to Supabase REST RPC
    }
  }
  const rpc = await callSettingsRpc<Array<{ key: string; value: string }>>(
    'founderos_get_settings',
    { p_prefix: prefix },
  );
  if (!rpc.ok || !Array.isArray(rpc.data)) return {};
  return Object.fromEntries(rpc.data.map((r) => [r.key, r.value]));
}
