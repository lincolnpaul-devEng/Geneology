-- Migration: Autonomous Multi-Site Shopping Agent tables in founderos schema
-- Replaces Convex tables with Supabase Postgres parity + cascade deletes.

CREATE SCHEMA IF NOT EXISTS founderos;

CREATE TABLE IF NOT EXISTS founderos.shopping_profiles (
  id TEXT PRIMARY KEY,
  browserbase_context_id TEXT,
  browserbase_session_id TEXT,
  live_view_url TEXT,
  current_url TEXT,
  monthly_run_limit INTEGER NOT NULL DEFAULT 500,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS founderos.shopping_conversations (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  title TEXT NOT NULL,
  last_message_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_conversations_profile_last_idx
  ON founderos.shopping_conversations (profile_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS founderos.shopping_runs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES founderos.shopping_conversations(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL,
  status TEXT NOT NULL,
  counts_toward_quota BOOLEAN NOT NULL DEFAULT FALSE,
  pause_requested BOOLEAN NOT NULL DEFAULT FALSE,
  help_request TEXT,
  step_count INTEGER NOT NULL DEFAULT 0,
  tokens_in INTEGER NOT NULL DEFAULT 0,
  tokens_out INTEGER NOT NULL DEFAULT 0,
  browser_seconds INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  started_at BIGINT NOT NULL,
  segment_started_at BIGINT NOT NULL,
  ended_at BIGINT,
  add_to_cart_product_id TEXT
);

CREATE INDEX IF NOT EXISTS shopping_runs_profile_started_idx
  ON founderos.shopping_runs (profile_id, started_at DESC);

CREATE INDEX IF NOT EXISTS shopping_runs_profile_counted_idx
  ON founderos.shopping_runs (profile_id, counts_toward_quota, started_at);

CREATE INDEX IF NOT EXISTS shopping_runs_conv_idx
  ON founderos.shopping_runs (conversation_id, started_at);

CREATE TABLE IF NOT EXISTS founderos.shopping_run_steps (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES founderos.shopping_runs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_run_steps_run_idx
  ON founderos.shopping_run_steps (run_id, created_at);

CREATE TABLE IF NOT EXISTS founderos.shopping_products (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES founderos.shopping_conversations(id) ON DELETE CASCADE,
  run_id TEXT NOT NULL REFERENCES founderos.shopping_runs(id) ON DELETE CASCADE,
  retailer TEXT NOT NULL,
  retailer_product_id TEXT NOT NULL,
  title TEXT NOT NULL,
  price DOUBLE PRECISION NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  image_url TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  rating DOUBLE PRECISION,
  review_count INTEGER,
  specs_json JSONB,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_products_conv_idx
  ON founderos.shopping_products (conversation_id, created_at);

CREATE INDEX IF NOT EXISTS shopping_products_run_idx
  ON founderos.shopping_products (run_id);

CREATE TABLE IF NOT EXISTS founderos.shopping_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES founderos.shopping_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  text TEXT,
  run_id TEXT,
  product_ids_json JSONB,
  best_pick_id TEXT,
  comparison_ids_json JSONB,
  cart_json JSONB,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_messages_conv_idx
  ON founderos.shopping_messages (conversation_id, created_at);

CREATE INDEX IF NOT EXISTS shopping_messages_run_idx
  ON founderos.shopping_messages (run_id);

ALTER TABLE founderos.shopping_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE founderos.shopping_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE founderos.shopping_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE founderos.shopping_run_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE founderos.shopping_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE founderos.shopping_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service role manages shopping_profiles" ON founderos.shopping_profiles;
CREATE POLICY "service role manages shopping_profiles"
  ON founderos.shopping_profiles FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "service role manages shopping_conversations" ON founderos.shopping_conversations;
CREATE POLICY "service role manages shopping_conversations"
  ON founderos.shopping_conversations FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "service role manages shopping_runs" ON founderos.shopping_runs;
CREATE POLICY "service role manages shopping_runs"
  ON founderos.shopping_runs FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "service role manages shopping_run_steps" ON founderos.shopping_run_steps;
CREATE POLICY "service role manages shopping_run_steps"
  ON founderos.shopping_run_steps FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "service role manages shopping_products" ON founderos.shopping_products;
CREATE POLICY "service role manages shopping_products"
  ON founderos.shopping_products FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "service role manages shopping_messages" ON founderos.shopping_messages;
CREATE POLICY "service role manages shopping_messages"
  ON founderos.shopping_messages FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
