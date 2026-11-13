-- Migration: 2026 Intelligence Hub
-- Author: Tedora Admin
-- Description: Core tables and RLS for the Self-Learning Lead Scoring Engine

-- 1. Admins Table (Whitelist)
CREATE TABLE IF NOT EXISTS public.tedora_admins (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    role TEXT DEFAULT 'admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Leads Table
CREATE TABLE IF NOT EXISTS public.tedora_leads (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    company_name TEXT,
    phone TEXT,
    goals TEXT,
    problem_statement TEXT,
    budget_range TEXT,
    timeline TEXT,
    status TEXT DEFAULT 'new', -- 'new', 'scheduled', 'proposal_sent', 'negotiating', 'signed', 'completed'
    scheduled_call TIMESTAMP WITH TIME ZONE,
    proposal_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Lead Intelligence Table (For XAI and the Feedback Loop)
CREATE TABLE IF NOT EXISTS public.lead_intelligence (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    lead_id UUID REFERENCES public.tedora_leads(id) ON DELETE CASCADE UNIQUE NOT NULL,
    ai_score INTEGER DEFAULT 0,
    priority_label TEXT DEFAULT 'Cold', -- 'Hot', 'Warm', 'Cold'
    top_contributing_factors JSONB DEFAULT '[]'::jsonb,
    manual_score_override INTEGER DEFAULT NULL,
    behavioral_logs JSONB DEFAULT '[]'::jsonb,
    last_analyzed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Proposals Table
CREATE TABLE IF NOT EXISTS public.tedora_proposals (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    lead_id UUID REFERENCES public.tedora_leads(id) ON DELETE CASCADE,
    executive_summary TEXT,
    problem_statement TEXT,
    proposed_solution TEXT,
    scope_of_work JSONB DEFAULT '[]'::jsonb,
    timeline JSONB DEFAULT '[]'::jsonb,
    investment JSONB DEFAULT '[]'::jsonb,
    terms TEXT,
    status TEXT DEFAULT 'sent',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Row Level Security (RLS)
-- Force everything to be secure. Only authenticated users whose email exists in `tedora_admins` can interact.
ALTER TABLE public.tedora_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tedora_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_intelligence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tedora_proposals ENABLE ROW LEVEL SECURITY;

-- Create an RLS policy function to check admin status
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.tedora_admins WHERE email = auth.jwt() ->> 'email'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Apply Policies
DROP POLICY IF EXISTS "Admins can view and edit leads" ON public.tedora_leads;
CREATE POLICY "Admins can view and edit leads" ON public.tedora_leads FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view and edit intelligence" ON public.lead_intelligence;
CREATE POLICY "Admins can view and edit intelligence" ON public.lead_intelligence FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view and edit proposals" ON public.tedora_proposals;
CREATE POLICY "Admins can view and edit proposals" ON public.tedora_proposals FOR ALL USING (public.is_admin());

-- Allow external (anon) inserts to tedora_leads for inbound forms
DROP POLICY IF EXISTS "Anon can insert leads" ON public.tedora_leads;
CREATE POLICY "Anon can insert leads" ON public.tedora_leads FOR INSERT WITH CHECK (true);

-- Triggers to auto-update 'updated_at'
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_tedora_leads_modtime ON public.tedora_leads;
CREATE TRIGGER update_tedora_leads_modtime
BEFORE UPDATE ON public.tedora_leads
FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
