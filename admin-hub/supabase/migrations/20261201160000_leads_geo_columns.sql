ALTER TABLE public.tedora_leads
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS idx_tedora_leads_geo
  ON public.tedora_leads (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
