-- Lead context: business understanding and site/ad signals, stored apart from
-- tedora_leads.problem_statement so tracking-pixel findings never overwrite the
-- business problem that outreach emails are written about.
--
-- business_context: {summary, audience, problems:[{problem, evidence}], confidence}
-- signals:          {adSignals[], techStack[], bookingTools[], painSignals[], loadMs}

create table if not exists public.lead_context (
  lead_id uuid primary key references public.tedora_leads(id) on delete cascade,
  business_context jsonb,
  signals jsonb not null default '{}'::jsonb,
  category text,
  website text,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lead_context_updated_idx on public.lead_context (updated_at desc);

alter table public.lead_context enable row level security;

-- Server-side only (service role). No anon/authenticated policies on purpose.
