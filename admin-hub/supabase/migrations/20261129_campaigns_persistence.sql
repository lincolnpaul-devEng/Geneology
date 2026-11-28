-- Migration: Persist Creative Engine Campaigns in Supabase
-- Target tables: founderos.campaigns & public.campaigns

CREATE SCHEMA IF NOT EXISTS founderos;

CREATE TABLE IF NOT EXISTS founderos.campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'live',
  concept JSONB NOT NULL DEFAULT '{}'::jsonb,
  research JSONB,
  angles JSONB NOT NULL DEFAULT '[]'::jsonb,
  scripts JSONB NOT NULL DEFAULT '[]'::jsonb,
  briefs JSONB NOT NULL DEFAULT '[]'::jsonb,
  generations JSONB NOT NULL DEFAULT '[]'::jsonb,
  assets JSONB NOT NULL DEFAULT '[]'::jsonb,
  ads_wanted INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS campaigns_updated_at_idx
  ON founderos.campaigns (updated_at DESC);

CREATE INDEX IF NOT EXISTS campaigns_origin_idx
  ON founderos.campaigns (origin);

CREATE INDEX IF NOT EXISTS campaigns_concept_gin_idx
  ON founderos.campaigns USING gin (concept);

ALTER TABLE founderos.campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service role manages campaigns" ON founderos.campaigns;
CREATE POLICY "service role manages campaigns"
  ON founderos.campaigns FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Public schema table for PostgREST & Supabase client access
CREATE TABLE IF NOT EXISTS public.campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'live',
  concept JSONB NOT NULL DEFAULT '{}'::jsonb,
  research JSONB,
  angles JSONB NOT NULL DEFAULT '[]'::jsonb,
  scripts JSONB NOT NULL DEFAULT '[]'::jsonb,
  briefs JSONB NOT NULL DEFAULT '[]'::jsonb,
  generations JSONB NOT NULL DEFAULT '[]'::jsonb,
  assets JSONB NOT NULL DEFAULT '[]'::jsonb,
  ads_wanted INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS campaigns_public_updated_at_idx
  ON public.campaigns (updated_at DESC);

CREATE INDEX IF NOT EXISTS campaigns_public_origin_idx
  ON public.campaigns (origin);

CREATE INDEX IF NOT EXISTS campaigns_public_concept_gin_idx
  ON public.campaigns USING gin (concept);

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service role manages public campaigns" ON public.campaigns;
CREATE POLICY "service role manages public campaigns"
  ON public.campaigns FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
