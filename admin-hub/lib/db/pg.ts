import postgres from 'postgres';
import { readEnvLocal } from '@/lib/creds';

/**
 * The cloud store: the Tedora Supabase project's Postgres, `founderos` schema
 * (supabase/founderos-schema.sql). Server-side only — never import from a
 * client component.
 *
 * The URL comes from DATABASE_URL (Supabase → Connect → transaction pooler),
 * read from process.env or .env.local like every setting. prepare:false is
 * REQUIRED on the pooler: it does not support server-side prepared statements.
 * Every query names tables unqualified; the search_path points at founderos so
 * the repo layer stays dialect-shaped like the SQLite original. Nothing here
 * connects until the first query — a missing DATABASE_URL must fail the first
 * touch loudly, not at import time.
 */

let instance: ReturnType<typeof createPg> | null = null;

/** DATABASE_URL from process.env or .env.local (process.env wins on conflict). */
export function databaseUrl(): string | undefined {
  const fromProcess = process.env.DATABASE_URL?.trim();
  if (fromProcess) return fromProcess;
  return readEnvLocal().DATABASE_URL?.trim() || undefined;
}

/** Whether the cloud store is configured — the migration seam's switch. */
export function pgConfigured(): boolean {
  return databaseUrl() !== undefined;
}

function createPg() {
  const url = databaseUrl();
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set — the cloud store is unreachable. Set it to the Supabase transaction-pooler URI (Settings → Database → Connection string), then apply supabase/founderos-schema.sql.',
    );
  }
  return postgres(url, {
    prepare: false, // transaction pooler requirement
    max: 10, // stay inside the project's connection quota when serverless scales out
    idle_timeout: 20,
    connect_timeout: 10,
    connection: { search_path: 'founderos,public' },
  });
}

/** The shared Postgres handle (postgres.js SQL tagged template). */
export function getSql(): postgres.Sql {
  if (!instance) instance = createPg();
  return instance;
}

/** Test hook: drop the singleton so a new DATABASE_URL takes effect. */
export function resetPg(): void {
  const sql = instance;
  instance = null;
  if (sql) sql.end({ timeout: 1 }).catch(() => {});
}

/** Liveness/readiness probe for the diagnostics page and deploy checks. */
export async function pgHealthy(): Promise<boolean> {
  try {
    await getSql()`select 1`;
    return true;
  } catch {
    return false;
  }
}
