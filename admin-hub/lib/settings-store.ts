/**
 * Durable settings store backed by `founderos.settings` — the cloud credential
 * store declared in supabase/founderos-schema.sql and created by
 * supabase/migrations/20261114_connections_cloud_store.sql.
 *
 * On Vercel (no .env.local), integration API keys and non-secret config that
 * needs to persist across deployments live here. Keys are plain strings — the
 * catalog's env-key names (e.g. "SLACK_BOT_TOKEN") plus namespaced metadata
 * (e.g. "composio:github:account_id"); values are the raw secret or a
 * JSON-stringified payload.
 *
 * Resolution order for credentials lives in lib/creds.ts: .env.local first,
 * then process.env, then this table (via the cached overlay). Bootstrap
 * secrets (DATABASE_URL, SUPABASE_*, session secrets) are never served from
 * the overlay — the DB cannot hold the key that unlocks the DB.
 *
 * Falls back gracefully: when the cloud store is not configured (no
 * DATABASE_URL), reads return null/{} and writes are no-ops.
 */
import { getSql, pgConfigured } from '@/lib/db/pg';

export async function getSetting(key: string): Promise<string | null> {
  if (!pgConfigured()) return null;
  try {
    const rows = await getSql()`SELECT value FROM settings WHERE key = ${key} LIMIT 1`;
    return rows[0]?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: string): Promise<boolean> {
  if (!pgConfigured()) return false;
  try {
    await getSql()`
      INSERT INTO settings (key, value, updated_at)
      VALUES (${key}, ${value}, ${new Date().toISOString()})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
    `;
    return true;
  } catch {
    return false;
  }
}

export async function deleteSetting(key: string): Promise<boolean> {
  if (!pgConfigured()) return false;
  try {
    await getSql()`DELETE FROM settings WHERE key = ${key}`;
    return true;
  } catch {
    return false;
  }
}

export async function getAllSettings(): Promise<Record<string, string>> {
  if (!pgConfigured()) return {};
  try {
    const rows = await getSql()`SELECT key, value FROM settings`;
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}

/** Read all settings with a prefix (e.g. "composio:"). */
export async function getSettingsWithPrefix(prefix: string): Promise<Record<string, string>> {
  if (!pgConfigured()) return {};
  try {
    const rows = await getSql()`SELECT key, value FROM settings WHERE key LIKE ${prefix + '%'}`;
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}
