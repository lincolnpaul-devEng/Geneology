-- Daily Autonomous High-Converting Lead Finder:
-- stores scheduled ICP hunts (`lead_finder_campaigns`), daily execution ledger (`lead_finder_runs`),
-- and registers a daily `pg_cron` schedule invoking `email-autonomy-cron` with `job = 'lead_finder_daily'`.

CREATE TABLE IF NOT EXISTS public.lead_finder_campaigns (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  icp text NOT NULL,
  locations text[] NOT NULL DEFAULT '{}',
  offer text NOT NULL DEFAULT 'AI automation, web systems, and growth sprints',
  lookalike_urls text[] NOT NULL DEFAULT '{}',
  source text NOT NULL DEFAULT 'auto'
    CHECK (source IN ('auto', 'firecrawl', 'exa', 'serper', 'google_places')),
  daily_target integer NOT NULL DEFAULT 5 CHECK (daily_target BETWEEN 1 AND 25),
  min_ai_score integer NOT NULL DEFAULT 68 CHECK (min_ai_score BETWEEN 40 AND 95),
  require_reachable boolean NOT NULL DEFAULT true,
  require_verified_email boolean NOT NULL DEFAULT false,
  auto_enroll_sequence boolean NOT NULL DEFAULT true,
  sequence_mode text NOT NULL DEFAULT 'copilot' CHECK (sequence_mode IN ('copilot', 'autopilot')),
  enabled boolean NOT NULL DEFAULT true,
  schedule_hour_utc integer NOT NULL DEFAULT 6 CHECK (schedule_hour_utc BETWEEN 0 AND 23),
  last_run_at timestamptz,
  total_saved integer NOT NULL DEFAULT 0,
  total_enrolled integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lead_finder_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id bigint REFERENCES public.lead_finder_campaigns(id) ON DELETE CASCADE,
  campaign_name text NOT NULL DEFAULT '',
  trigger text NOT NULL DEFAULT 'manual' CHECK (trigger IN ('cron', 'manual', 'agent')),
  query_used text NOT NULL DEFAULT '',
  location_used text,
  lookalike_used text,
  providers_used text[] NOT NULL DEFAULT '{}',
  seeds_discovered integer NOT NULL DEFAULT 0,
  passed_quality_gate integer NOT NULL DEFAULT 0,
  saved_count integer NOT NULL DEFAULT 0,
  enrolled_count integer NOT NULL DEFAULT 0,
  rejected_reasons jsonb NOT NULL DEFAULT '{}'::jsonb,
  winner_signals jsonb NOT NULL DEFAULT '{}'::jsonb,
  saved_leads jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('running', 'completed', 'partial', 'failed')),
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_lead_finder_campaigns_enabled_last_run
  ON public.lead_finder_campaigns (enabled, last_run_at ASC NULLS FIRST);

CREATE INDEX IF NOT EXISTS idx_lead_finder_runs_campaign_started
  ON public.lead_finder_runs (campaign_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_lead_finder_runs_started
  ON public.lead_finder_runs (started_at DESC);

ALTER TABLE public.lead_finder_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_finder_campaigns FORCE ROW LEVEL SECURITY;
ALTER TABLE public.lead_finder_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_finder_runs FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.lead_finder_campaigns FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.lead_finder_runs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.lead_finder_campaigns_id_seq FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.lead_finder_runs_id_seq FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.lead_finder_campaigns TO service_role;
GRANT ALL ON TABLE public.lead_finder_runs TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.lead_finder_campaigns_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.lead_finder_runs_id_seq TO service_role;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT jobid FROM cron.job WHERE jobname = 'lead_finder_daily_hunt'
  LOOP
    PERFORM cron.unschedule(r.jobid);
  END LOOP;

  PERFORM cron.schedule(
    'lead_finder_daily_hunt',
    '30 6 * * *',
    $cmd$SELECT public.invoke_email_autonomy_cron('lead_finder_daily');$cmd$
  );
END;
$$;
