/**
 * SQLite DDL for the Autonomous Multi-Site Shopping Agent (idempotent).
 * Exact schema parity with supabase/migrations/20261201_shopping_agent.sql.
 */
export const SHOPPING_DDL = `
CREATE TABLE IF NOT EXISTS shopping_profiles (
  id TEXT PRIMARY KEY,
  browserbase_context_id TEXT,
  browserbase_session_id TEXT,
  live_view_url TEXT,
  current_url TEXT,
  monthly_run_limit INTEGER NOT NULL DEFAULT 500,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shopping_conversations (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  title TEXT NOT NULL,
  last_message_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_conversations_profile_last_idx
  ON shopping_conversations (profile_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS shopping_runs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  status TEXT NOT NULL,
  counts_toward_quota INTEGER NOT NULL DEFAULT 0,
  pause_requested INTEGER NOT NULL DEFAULT 0,
  help_request TEXT,
  step_count INTEGER NOT NULL DEFAULT 0,
  tokens_in INTEGER NOT NULL DEFAULT 0,
  tokens_out INTEGER NOT NULL DEFAULT 0,
  browser_seconds INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  started_at INTEGER NOT NULL,
  segment_started_at INTEGER NOT NULL,
  ended_at INTEGER,
  add_to_cart_product_id TEXT
);

CREATE INDEX IF NOT EXISTS shopping_runs_profile_started_idx
  ON shopping_runs (profile_id, started_at DESC);

CREATE INDEX IF NOT EXISTS shopping_runs_profile_counted_idx
  ON shopping_runs (profile_id, counts_toward_quota, started_at);

CREATE INDEX IF NOT EXISTS shopping_runs_conv_idx
  ON shopping_runs (conversation_id, started_at);

CREATE TABLE IF NOT EXISTS shopping_run_steps (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_run_steps_run_idx
  ON shopping_run_steps (run_id, created_at);

CREATE TABLE IF NOT EXISTS shopping_products (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  retailer TEXT NOT NULL,
  retailer_product_id TEXT NOT NULL,
  title TEXT NOT NULL,
  price REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  image_url TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  rating REAL,
  review_count INTEGER,
  specs_json TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_products_conv_idx
  ON shopping_products (conversation_id, created_at);

CREATE INDEX IF NOT EXISTS shopping_products_run_idx
  ON shopping_products (run_id);

CREATE TABLE IF NOT EXISTS shopping_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role TEXT NOT NULL,
  text TEXT,
  run_id TEXT,
  product_ids_json TEXT,
  best_pick_id TEXT,
  comparison_ids_json TEXT,
  cart_json TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS shopping_messages_conv_idx
  ON shopping_messages (conversation_id, created_at);

CREATE INDEX IF NOT EXISTS shopping_messages_run_idx
  ON shopping_messages (run_id);
`;
