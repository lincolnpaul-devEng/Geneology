-- Migration: Persist Creative Engine Workflows in Supabase
-- Target tables: founderos.creative_workflows & public.workflows

CREATE SCHEMA IF NOT EXISTS founderos;

CREATE TABLE IF NOT EXISTS founderos.creative_workflows (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  name TEXT NOT NULL,
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  run_started_at TIMESTAMPTZ,
  run_scope JSONB,
  layout_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS creative_workflows_campaign_idx
  ON founderos.creative_workflows (campaign_id);

CREATE INDEX IF NOT EXISTS creative_workflows_updated_at_idx
  ON founderos.creative_workflows (updated_at DESC);

ALTER TABLE founderos.creative_workflows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service role manages creative_workflows" ON founderos.creative_workflows;
CREATE POLICY "service role manages creative_workflows"
  ON founderos.creative_workflows FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Public schema table for PostgREST & Supabase client access
CREATE TABLE IF NOT EXISTS public.workflows (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  name TEXT NOT NULL,
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  run_started_at TIMESTAMPTZ,
  run_scope JSONB,
  layout_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workflows_public_campaign_idx
  ON public.workflows (campaign_id);

CREATE INDEX IF NOT EXISTS workflows_public_updated_at_idx
  ON public.workflows (updated_at DESC);

ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service role manages public workflows" ON public.workflows;
CREATE POLICY "service role manages public workflows"
  ON public.workflows FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
