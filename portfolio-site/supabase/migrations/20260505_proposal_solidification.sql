-- Proposal Solidification Migration
-- Adds columns for client assets and digital signatures

ALTER TABLE public.tedora_proposals 
ADD COLUMN IF NOT EXISTS signature_name TEXT,
ADD COLUMN IF NOT EXISTS signature_data TEXT,
ADD COLUMN IF NOT EXISTS client_logo_url TEXT,
ADD COLUMN IF NOT EXISTS client_pr_url TEXT, -- Product Requirement (Technical Specs)
ADD COLUMN IF NOT EXISTS signed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS scope_of_work JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS timeline JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS investment JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS terms TEXT,
ADD COLUMN IF NOT EXISTS total_amount NUMERIC DEFAULT 0;

-- Create Storage Bucket for Proposal Assets if not exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('proposal_assets', 'proposal_assets', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies for proposal_assets
CREATE POLICY "Public Access to Proposal Assets"
ON storage.objects FOR SELECT
USING ( bucket_id = 'proposal_assets' );

CREATE POLICY "Public Upload to Proposal Assets"
ON storage.objects FOR INSERT
WITH CHECK ( bucket_id = 'proposal_assets' );
