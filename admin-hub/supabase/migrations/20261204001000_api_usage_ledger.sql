-- Durable ledger for AI & third-party API accounting:
-- tracks latency, retries, bandwidth bytes, AI tokens, estimated USD spend, cache outcomes, and circuit states.

CREATE TABLE IF NOT EXISTS public.api_usage_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider text NOT NULL,
  operation text NOT NULL,
  model text,
  status_code integer,
  ok boolean NOT NULL DEFAULT true,
  error_class text,
  latency_ms integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 1,
  bytes_in integer NOT NULL DEFAULT 0,
  bytes_out integer NOT NULL DEFAULT 0,
  prompt_tokens integer NOT NULL DEFAULT 0,
  completion_tokens integer NOT NULL DEFAULT 0,
  total_tokens integer NOT NULL DEFAULT 0,
  estimated_cost_usd double precision NOT NULL DEFAULT 0,
  cache_status text NOT NULL DEFAULT 'miss'
    CHECK (cache_status IN ('miss', 'hit', 'stale', 'stale_if_error', 'coalesced')),
  circuit_state text NOT NULL DEFAULT 'closed',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_usage_events_created_at
  ON public.api_usage_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_usage_events_provider_created_at
  ON public.api_usage_events (provider, created_at DESC);

ALTER TABLE public.api_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_usage_events FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.api_usage_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.api_usage_events_id_seq FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.api_usage_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.api_usage_events_id_seq TO service_role;
