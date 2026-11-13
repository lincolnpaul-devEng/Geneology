-- Production Upgrade: Interaction Tracking & Enhanced Metadata

-- 1. Extend Leads Table
ALTER TABLE public.tedora_leads 
ADD COLUMN IF NOT EXISTS tech_stack TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS last_contacted_at TIMESTAMP WITH TIME ZONE;

-- 2. Create Interactions Table
CREATE TABLE IF NOT EXISTS public.tedora_interactions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    lead_id UUID REFERENCES public.tedora_leads(id) ON DELETE CASCADE NOT NULL,
    type TEXT NOT NULL, -- 'email', 'call', 'whatsapp', 'meeting'
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Security (RLS)
ALTER TABLE public.tedora_interactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can view and log interactions" ON public.tedora_interactions;
CREATE POLICY "Admins can view and log interactions" 
ON public.tedora_interactions FOR ALL 
USING (public.is_admin());

-- 4. Pipeline Velocity View (Materialized for performance)
CREATE OR REPLACE VIEW public.pipeline_velocity AS
SELECT 
    COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days') as this_week,
    COUNT(*) FILTER (WHERE created_at < NOW() - INTERVAL '7 days' AND created_at >= NOW() - INTERVAL '14 days') as last_week
FROM public.tedora_leads;

GRANT SELECT ON public.pipeline_velocity TO authenticated;
