-- Migration: Create schema for Tedora Builder Sprint Applications
-- Collects Identity & Routing Basics, Skill & Role Segmentation, Commitment & Monetization Signals

CREATE TABLE IF NOT EXISTS public.tedora_sprint_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  
  -- Identity & Routing Basics
  full_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  email TEXT NOT NULL,
  
  -- Skill & Role Segmentation (For Group Routing)
  primary_track TEXT NOT NULL,
  skill_level TEXT NOT NULL,
  
  -- Commitment & Monetization Signals
  primary_goal TEXT NOT NULL,
  weekly_availability TEXT NOT NULL,
  
  -- Admin & Workflow Status
  status TEXT DEFAULT 'pending' NOT NULL,
  whatsapp_group_status TEXT DEFAULT 'not_invited' NOT NULL,
  admin_notes TEXT
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.tedora_sprint_applications ENABLE ROW LEVEL SECURITY;

-- Policy 1: Allow public / anonymous visitors to submit sprint applications
DROP POLICY IF EXISTS "Allow public insert sprint applications" ON public.tedora_sprint_applications;
CREATE POLICY "Allow public insert sprint applications"
  ON public.tedora_sprint_applications
  FOR INSERT
  WITH CHECK (true);

-- Policy 2: Allow authenticated users / staff to view and manage all applications
DROP POLICY IF EXISTS "Allow authenticated manage sprint applications" ON public.tedora_sprint_applications;
CREATE POLICY "Allow authenticated manage sprint applications"
  ON public.tedora_sprint_applications
  FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Policy 3: Allow Tedora admins to view sprint applications by email match
DROP POLICY IF EXISTS "Admins can view sprint applications" ON public.tedora_sprint_applications;
CREATE POLICY "Admins can view sprint applications"
  ON public.tedora_sprint_applications
  FOR SELECT
  USING (((auth.jwt() ->> 'email'::text) IN (SELECT email FROM tedora_admins)));

-- Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_tedora_sprint_applications_modtime ON public.tedora_sprint_applications;
CREATE TRIGGER update_tedora_sprint_applications_modtime
  BEFORE UPDATE ON public.tedora_sprint_applications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Performance and routing indexes
CREATE INDEX IF NOT EXISTS idx_sprint_applications_created_at ON public.tedora_sprint_applications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sprint_applications_email ON public.tedora_sprint_applications (email);
CREATE INDEX IF NOT EXISTS idx_sprint_applications_primary_track ON public.tedora_sprint_applications (primary_track);
CREATE INDEX IF NOT EXISTS idx_sprint_applications_status ON public.tedora_sprint_applications (status);
