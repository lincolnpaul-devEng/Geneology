-- Phase 2 Email Learning Engine: AI draft tracking, learned human writing rules, and before/after edit examples.
-- Strictly `service_role`-only via RLS + privilege revocation (never readable by anon/authenticated).

CREATE TABLE IF NOT EXISTS public.email_drafts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread_ref text,
  lead_id uuid REFERENCES public.tedora_leads(id) ON DELETE SET NULL,
  to_email text NOT NULL,
  original_subject text NOT NULL DEFAULT '(no subject)',
  original_body text NOT NULL,
  final_subject text,
  final_body text,
  context_summary text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent_as_is', 'sent_edited', 'discarded')),
  edit_ratio double precision,
  rules_applied_ids bigint[] NOT NULL DEFAULT '{}',
  lesson_extracted boolean NOT NULL DEFAULT false,
  lesson_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_email_drafts_created_at
  ON public.email_drafts (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_drafts_status_created
  ON public.email_drafts (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_drafts_lead_id
  ON public.email_drafts (lead_id)
  WHERE lead_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.email_learning_rules (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category text NOT NULL DEFAULT 'general'
    CHECK (category IN ('tone', 'length', 'cta', 'pricing', 'factual', 'greeting', 'formatting', 'personalization', 'general')),
  scope text NOT NULL DEFAULT 'global'
    CHECK (scope IN ('global', 'reply', 'outreach')),
  rule_text text NOT NULL,
  normalized_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'candidate', 'paused')),
  source text NOT NULL DEFAULT 'edit_critic'
    CHECK (source IN ('edit_critic', 'manual')),
  confidence double precision NOT NULL DEFAULT 0.75,
  occurrences integer NOT NULL DEFAULT 1,
  before_example text,
  after_example text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_learning_rules_rank
  ON public.email_learning_rules (status, occurrences DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.email_edit_examples (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  draft_id bigint REFERENCES public.email_drafts(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.tedora_leads(id) ON DELETE SET NULL,
  category text NOT NULL DEFAULT 'general',
  context_summary text NOT NULL DEFAULT '',
  original_body text NOT NULL,
  human_final text NOT NULL,
  edit_ratio double precision NOT NULL DEFAULT 0,
  lesson_summary text NOT NULL DEFAULT '',
  keywords text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_edit_examples_created
  ON public.email_edit_examples (created_at DESC);

-- Lock down all three tables to `service_role` only.
ALTER TABLE public.email_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_drafts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_learning_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_learning_rules FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_edit_examples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_edit_examples FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.email_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.email_learning_rules FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.email_edit_examples FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.email_drafts_id_seq FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.email_learning_rules_id_seq FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.email_edit_examples_id_seq FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.email_drafts TO service_role;
GRANT ALL ON TABLE public.email_learning_rules TO service_role;
GRANT ALL ON TABLE public.email_edit_examples TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.email_drafts_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.email_learning_rules_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.email_edit_examples_id_seq TO service_role;
