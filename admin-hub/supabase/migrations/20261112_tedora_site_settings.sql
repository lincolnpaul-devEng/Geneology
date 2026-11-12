-- Site-wide public settings for the Tedora portfolio (countdown, banners, etc.)
CREATE TABLE IF NOT EXISTS public.tedora_site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.tedora_site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read site settings" ON public.tedora_site_settings;
CREATE POLICY "Public read site settings"
  ON public.tedora_site_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Authenticated manage site settings" ON public.tedora_site_settings;
CREATE POLICY "Authenticated manage site settings"
  ON public.tedora_site_settings FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Seed a next opening ~4d 7h 7m from migration time (admin can override in FounderOS).
INSERT INTO public.tedora_site_settings (key, value)
VALUES (
  'next_opening_at',
  (timezone('utc', now()) + interval '4 days 7 hours 7 minutes')::text
)
ON CONFLICT (key) DO NOTHING;
