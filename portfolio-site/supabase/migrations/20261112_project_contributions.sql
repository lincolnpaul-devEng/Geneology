-- Portfolio project contribution days (GitHub-style skyline on the public site).
-- Managed from FounderOS → Settings → Tedora portfolio.

CREATE TABLE IF NOT EXISTS public.tedora_portfolio_projects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tedora_project_contributions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.tedora_portfolio_projects(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  count INTEGER NOT NULL CHECK (count >= 0),
  note TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (project_id, day)
);

CREATE INDEX IF NOT EXISTS tedora_project_contributions_day_idx
  ON public.tedora_project_contributions (day);

ALTER TABLE public.tedora_portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tedora_project_contributions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read portfolio projects" ON public.tedora_portfolio_projects;
CREATE POLICY "Public read portfolio projects"
  ON public.tedora_portfolio_projects FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Authenticated manage portfolio projects" ON public.tedora_portfolio_projects;
CREATE POLICY "Authenticated manage portfolio projects"
  ON public.tedora_portfolio_projects FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Public read project contributions" ON public.tedora_project_contributions;
CREATE POLICY "Public read project contributions"
  ON public.tedora_project_contributions FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Authenticated manage project contributions" ON public.tedora_project_contributions;
CREATE POLICY "Authenticated manage project contributions"
  ON public.tedora_project_contributions FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
