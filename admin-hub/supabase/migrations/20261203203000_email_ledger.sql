-- Phase 1 Email Ledger: unified outbound Resend + inbound Gmail conversation log.
-- Strictly `service_role`-only via RLS + privilege revocation (never readable by anon/authenticated).

CREATE TABLE IF NOT EXISTS public.email_threads (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread_key text NOT NULL UNIQUE,
  gmail_thread_id text,
  lead_id uuid REFERENCES public.tedora_leads(id) ON DELETE SET NULL,
  contact_email text NOT NULL,
  contact_name text,
  subject text NOT NULL DEFAULT '(no subject)',
  normalized_subject text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'replied', 'waiting', 'bounced', 'archived')),
  last_direction text NOT NULL DEFAULT 'outbound'
    CHECK (last_direction IN ('outbound', 'inbound')),
  last_delivery_status text,
  last_message_preview text,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  unread_count integer NOT NULL DEFAULT 0,
  message_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_threads_gmail_thread_id
  ON public.email_threads (gmail_thread_id)
  WHERE gmail_thread_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_threads_lead_id
  ON public.email_threads (lead_id)
  WHERE lead_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_threads_last_message_at
  ON public.email_threads (last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_threads_contact_subject
  ON public.email_threads (lower(contact_email), normalized_subject);

CREATE TABLE IF NOT EXISTS public.email_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread_id bigint NOT NULL REFERENCES public.email_threads(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('outbound', 'inbound')),
  provider text NOT NULL CHECK (provider IN ('resend', 'gmail', 'imap', 'smtp')),
  provider_message_id text NOT NULL,
  rfc_message_id text,
  in_reply_to text,
  references_header text,
  from_email text NOT NULL,
  from_name text,
  to_email text NOT NULL,
  reply_to text,
  subject text NOT NULL DEFAULT '(no subject)',
  body_text text NOT NULL DEFAULT '',
  body_html text,
  delivery_status text NOT NULL DEFAULT 'sent'
    CHECK (delivery_status IN ('sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'received', 'failed')),
  delivered_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  bounced_at timestamptz,
  bounce_reason text,
  sent_at timestamptz NOT NULL DEFAULT now(),
  raw_events jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_messages_provider_msg
  ON public.email_messages (provider, provider_message_id);

CREATE INDEX IF NOT EXISTS idx_email_messages_thread_sent
  ON public.email_messages (thread_id, sent_at ASC);

CREATE INDEX IF NOT EXISTS idx_email_messages_rfc_msg_id
  ON public.email_messages (rfc_message_id)
  WHERE rfc_message_id IS NOT NULL;

-- Lock down both tables at both table-privilege and RLS layers so only `service_role` can access them.
ALTER TABLE public.email_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_threads FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_messages FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.email_threads FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.email_messages FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.email_threads_id_seq FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.email_messages_id_seq FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.email_threads TO service_role;
GRANT ALL ON TABLE public.email_messages TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.email_threads_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.email_messages_id_seq TO service_role;
