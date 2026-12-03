-- Phase 3 Explee Autonomous Engine: intent classification, hot/not-interested tags,
-- interested-only booking link gating, multi-step sequences, weekly self-evaluations, and pg_cron schedules.

ALTER TABLE public.email_threads
  ADD COLUMN IF NOT EXISTS lead_temperature text CHECK (lead_temperature IN ('hot', 'warm', 'cold')),
  ADD COLUMN IF NOT EXISTS reply_intent text CHECK (reply_intent IN ('interested', 'meeting_request', 'question', 'objection', 'not_interested', 'unsubscribe', 'out_of_office', 'referral', 'other')),
  ADD COLUMN IF NOT EXISTS intent_confidence double precision,
  ADD COLUMN IF NOT EXISTS intent_reason text,
  ADD COLUMN IF NOT EXISTS booking_link_sent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS booking_link_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS booking_url_used text,
  ADD COLUMN IF NOT EXISTS meeting_booked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS do_not_contact boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS next_action_status text CHECK (next_action_status IN ('reply_scheduled', 'followup_scheduled', 'paused', 'completed', 'needs_review')),
  ADD COLUMN IF NOT EXISTS next_action_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_email_threads_temperature
  ON public.email_threads (lead_temperature, last_message_at DESC)
  WHERE lead_temperature IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_threads_next_action
  ON public.email_threads (next_action_status, next_action_at ASC)
  WHERE next_action_status IS NOT NULL;

ALTER TABLE public.email_messages
  ADD COLUMN IF NOT EXISTS angle_tag text,
  ADD COLUMN IF NOT EXISTS cta_tag text,
  ADD COLUMN IF NOT EXISTS word_count integer,
  ADD COLUMN IF NOT EXISTS step_number integer;

CREATE TABLE IF NOT EXISTS public.email_sequences (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread_id bigint REFERENCES public.email_threads(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.tedora_leads(id) ON DELETE SET NULL,
  contact_email text NOT NULL,
  contact_name text,
  campaign_name text NOT NULL DEFAULT 'Default Outreach',
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'replied', 'completed', 'bounced', 'unsubscribed')),
  mode text NOT NULL DEFAULT 'copilot'
    CHECK (mode IN ('copilot', 'autopilot')),
  current_step integer NOT NULL DEFAULT 1,
  max_steps integer NOT NULL DEFAULT 4,
  step_delays_days integer[] NOT NULL DEFAULT '{0,3,7,14}',
  angle_tag text NOT NULL DEFAULT 'direct_question',
  cta_tag text NOT NULL DEFAULT 'soft_question',
  subject_seed text NOT NULL DEFAULT '',
  pending_subject text,
  pending_body text,
  pending_includes_booking_link boolean NOT NULL DEFAULT false,
  next_send_at timestamptz NOT NULL DEFAULT now(),
  last_sent_at timestamptz,
  pause_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_sequences_due
  ON public.email_sequences (status, next_send_at ASC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_email_sequences_contact
  ON public.email_sequences (lower(contact_email));

CREATE TABLE IF NOT EXISTS public.email_self_evaluations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  emails_sent integer NOT NULL DEFAULT 0,
  delivered_count integer NOT NULL DEFAULT 0,
  opened_count integer NOT NULL DEFAULT 0,
  bounced_count integer NOT NULL DEFAULT 0,
  replied_count integer NOT NULL DEFAULT 0,
  interested_count integer NOT NULL DEFAULT 0,
  not_interested_count integer NOT NULL DEFAULT 0,
  booking_links_sent integer NOT NULL DEFAULT 0,
  draft_approval_rate double precision NOT NULL DEFAULT 0,
  avg_edit_ratio double precision NOT NULL DEFAULT 0,
  winning_angles jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary text NOT NULL DEFAULT '',
  recommendations jsonb NOT NULL DEFAULT '[]'::jsonb,
  rules_promoted integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_self_evaluations_created
  ON public.email_self_evaluations (created_at DESC);

ALTER TABLE public.email_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_sequences FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_self_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_self_evaluations FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.email_sequences FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.email_self_evaluations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.email_sequences_id_seq FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.email_self_evaluations_id_seq FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.email_sequences TO service_role;
GRANT ALL ON TABLE public.email_self_evaluations TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.email_sequences_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.email_self_evaluations_id_seq TO service_role;

-- Safe pg_cron -> pg_net bridge calling Supabase Edge Function `email-autonomy-cron`
CREATE OR REPLACE FUNCTION public.invoke_email_autonomy_cron(p_job text DEFAULT 'tick')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = founderos, public, net
AS $$
DECLARE
  v_secret text;
  v_base text;
BEGIN
  SELECT value INTO v_secret FROM founderos.settings WHERE key = 'EMAIL_CRON_SECRET' LIMIT 1;
  IF v_secret IS NULL OR length(trim(v_secret)) = 0 THEN
    RETURN;
  END IF;

  SELECT value INTO v_base FROM founderos.settings WHERE key = 'SUPABASE_EDGE_BASE_URL' LIMIT 1;
  IF v_base IS NULL OR length(trim(v_base)) = 0 THEN
    v_base := 'https://mgurbmoubtqzsgfdlgur.supabase.co/functions/v1';
  END IF;

  PERFORM net.http_post(
    url := rtrim(v_base, '/') || '/email-autonomy-cron',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secret
    ),
    body := jsonb_build_object('job', p_job, 'triggered_at', now())
  );
END;
$$;

REVOKE ALL ON FUNCTION public.invoke_email_autonomy_cron(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invoke_email_autonomy_cron(text) TO service_role;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT jobid FROM cron.job WHERE jobname IN ('email_autonomy_tick', 'email_weekly_self_eval')
  LOOP
    PERFORM cron.unschedule(r.jobid);
  END LOOP;

  PERFORM cron.schedule('email_autonomy_tick', '*/10 * * * *', $cmd$SELECT public.invoke_email_autonomy_cron('tick');$cmd$);
  PERFORM cron.schedule('email_weekly_self_eval', '0 8 * * 1', $cmd$SELECT public.invoke_email_autonomy_cron('weekly_eval');$cmd$);
END;
$$;
