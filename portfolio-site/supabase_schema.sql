-- SQL Schema for Tedora Limited shared database
-- Run this in your Supabase SQL Editor

-- 1. Create Projects Table
CREATE TABLE IF NOT EXISTS public.tedora_projects (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Software Development',
    image_url TEXT,
    link TEXT,
    is_featured BOOLEAN DEFAULT false
);

-- 2. Create Insights Table
CREATE TABLE IF NOT EXISTS public.tedora_insights (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    title TEXT NOT NULL,
    summary TEXT,
    content TEXT,
    link TEXT,
    tags TEXT[]
);

-- 3. Create Leads Table (Lead Capture & CRM)
CREATE TABLE IF NOT EXISTS public.tedora_leads (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    company_name TEXT,
    problem_statement TEXT, -- 'What business problem is driving this project?'
    goals TEXT, -- 'What does success look like?'
    target_audience TEXT, -- 'Who is your target audience?'
    budget_range TEXT,
    timeline TEXT,
    proposal_sent BOOLEAN DEFAULT false,
    status TEXT DEFAULT 'new', -- 'new', 'reviewed', 'scheduled', 'completed'
    scheduled_call TIMESTAMP WITH TIME ZONE,
    admin_notes TEXT
);

-- 4. Site settings (portfolio countdown — public read)
CREATE TABLE IF NOT EXISTS public.tedora_site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.tedora_site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read-only access to site settings"
ON public.tedora_site_settings FOR SELECT
USING (true);

CREATE POLICY "Allow authenticated to manage site settings"
ON public.tedora_site_settings FOR ALL
USING (auth.role() = 'authenticated')
WITH CHECK (auth.role() = 'authenticated');

INSERT INTO public.tedora_site_settings (key, value)
VALUES (
  'next_opening_at',
  (timezone('utc', now()) + interval '4 days 7 hours 7 minutes')::text
)
ON CONFLICT (key) DO NOTHING;

-- 5. Enable Row Level Security
ALTER TABLE public.tedora_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tedora_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read-only access to projects" 
ON public.tedora_projects FOR SELECT 
USING (true);

CREATE POLICY "Allow public read-only access to insights" 
ON public.tedora_insights FOR SELECT 
USING (true);

-- 5. Leads Security
ALTER TABLE public.tedora_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public to submit inquiries" 
ON public.tedora_leads FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Allow admins to manage leads" 
ON public.tedora_leads FOR ALL
USING (auth.role() = 'authenticated');

-- 4. Sample Data (Optional)
-- INSERT INTO public.tedora_projects (title, category, image_url) 
-- VALUES ('Mobile Banking App', 'Mobile Development', 'https://example.com/image.jpg');
