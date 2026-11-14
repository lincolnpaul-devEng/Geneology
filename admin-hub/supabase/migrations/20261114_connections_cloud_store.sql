-- Connections cloud store (2026-11-14): the Connections board's pasted API
-- keys persist in founderos.settings — the cloud credential store declared in
-- supabase/founderos-schema.sql ("replaces .env.local on read-only serverless
-- filesystems"). Idempotent: safe to re-run.
--
-- Access model: the app connects with DATABASE_URL (table owner, RLS bypass),
-- so writes work from the admin hub. The service-role policy below is
-- defense-in-depth for anything reaching the table through PostgREST — the
-- anon/authenticated roles can neither read nor write it. Bootstrap secrets
-- (DATABASE_URL, SUPABASE_* keys, LEGACYAI_SESSION_SECRET) stay in env vars —
-- the DB cannot hold the key that unlocks the DB.

CREATE TABLE IF NOT EXISTS founderos.settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (now()::text)
);

ALTER TABLE founderos.settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service role manages settings" ON founderos.settings;
CREATE POLICY "service role manages settings"
  ON founderos.settings FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- getSettingsWithPrefix filters with key LIKE 'prefix%' — a text_pattern_ops
-- index lets Postgres use the btree for that pattern under any collation.
CREATE INDEX IF NOT EXISTS settings_key_prefix_idx
  ON founderos.settings (key text_pattern_ops);
