import { chat as llmChat } from '@/lib/connectors/llm';
import {
  getLeadFinderProviderSummary,
  type LeadFinderProviderSummary,
} from '@/lib/connectors/lead-finder';
import { resolveCred } from '@/lib/creds';
import { enrollLeadInSequence } from '@/lib/email-autonomy';
import {
  persistDiscoveredLeads,
  runLeadDiscovery,
  type DiscoveredLeadCandidate,
} from '@/lib/lead-finder/engine';
import { normalizeDomain } from '@/lib/lead-finder/providers';
import { FREE_EMAIL_DOMAINS } from '@/lib/lead-reply-agent';
import { getSetting } from '@/lib/settings-store';
import { fetchTedoraLeads, type TedoraLead } from '@/lib/tedora-leads';
import { normalizeWhatsAppPhone } from '@/lib/whatsapp-url';

/** Discovery sources that return arbitrary web pages rather than business listings. */
const WEB_PAGE_SOURCES = new Set<string>(['serper_search', 'exa', 'firecrawl']);

export type LeadFinderSourceOption = 'auto' | 'firecrawl' | 'exa' | 'serper' | 'google_places';
export type SequenceModeOption = 'copilot' | 'autopilot';
export type HuntTrigger = 'cron' | 'manual' | 'agent';

export type LeadFinderCampaignRecord = {
  id: number;
  name: string;
  icp: string;
  locations: string[];
  offer: string;
  lookalike_urls: string[];
  source: LeadFinderSourceOption;
  daily_target: number;
  min_ai_score: number;
  require_reachable: boolean;
  require_verified_email: boolean;
  auto_enroll_sequence: boolean;
  sequence_mode: SequenceModeOption;
  enabled: boolean;
  schedule_hour_utc: number;
  last_run_at: string | null;
  total_saved: number;
  total_enrolled: number;
  created_at: string;
  updated_at: string;
};

export type LeadFinderCampaignInput = {
  id?: number;
  name: string;
  icp: string;
  locations?: string[];
  offer?: string;
  lookalike_urls?: string[];
  source?: LeadFinderSourceOption;
  daily_target?: number;
  min_ai_score?: number;
  require_reachable?: boolean;
  require_verified_email?: boolean;
  auto_enroll_sequence?: boolean;
  sequence_mode?: SequenceModeOption;
  enabled?: boolean;
  schedule_hour_utc?: number;
};

export type SavedLeadSummary = {
  id: string;
  name: string;
  company: string | null;
  email: string;
  phone: string | null;
  aiScore: number;
  priority: 'Hot' | 'Warm' | 'Cold';
  enrolled: boolean;
};

export type LeadFinderRunRecord = {
  id: number;
  campaign_id: number | null;
  campaign_name: string;
  trigger: HuntTrigger;
  query_used: string;
  location_used: string | null;
  lookalike_used: string | null;
  providers_used: string[];
  seeds_discovered: number;
  passed_quality_gate: number;
  saved_count: number;
  enrolled_count: number;
  rejected_reasons: Record<string, number>;
  winner_signals: {
    winnerCount?: number;
    hotReplyCount?: number;
    winningKeywords?: string[];
    winningDomains?: string[];
  };
  saved_leads: SavedLeadSummary[];
  warnings: string[];
  status: 'running' | 'completed' | 'partial' | 'failed';
  error: string | null;
  started_at: string;
  completed_at: string | null;
};

export type ThreadConversionRow = {
  contact_email: string;
  lead_id?: string | null;
  status?: string | null;
  lead_temperature?: string | null;
  reply_intent?: string | null;
  meeting_booked?: boolean | null;
  do_not_contact?: boolean | null;
};

export type ConversionWinnerProfile = {
  winnerCount: number;
  hotReplyCount: number;
  winningDomains: string[];
  winningKeywords: string[];
  winningCompanies: string[];
  suppressedDomains: string[];
  suppressedEmails: string[];
  promptSummary: string;
};

export type QualityGateResult = {
  accepted: DiscoveredLeadCandidate[];
  rejectedReasons: Record<string, number>;
};

export type LeadFinderAutopilotSnapshot = {
  configured: boolean;
  campaigns: LeadFinderCampaignRecord[];
  runs: LeadFinderRunRecord[];
  winnerProfile: ConversionWinnerProfile;
  providers: LeadFinderProviderSummary;
  lastCronTick: string | null;
};

const STOP_WORDS = new Set([
  'with',
  'that',
  'this',
  'from',
  'your',
  'their',
  'have',
  'will',
  'need',
  'needs',
  'help',
  'team',
  'company',
  'business',
  'looking',
  'automated',
  'automation',
  'audit',
  'signals',
  'site',
  'location',
  'rating',
  'reviews',
  'phone',
  'whatsapp',
  'email',
  'http',
  'https',
]);

const WINNER_STATUSES = new Set(['signed', 'completed', 'scheduled', 'negotiating', 'proposal_sent']);

const QUERY_ANGLES = [
  '',
  'agencies and growing teams hiring or running ads',
  'businesses booking consultations online',
  'established companies needing workflow automation',
  'high-intent local businesses without automated booking',
];

function supabaseRestConfig(): { url: string; key: string } | null {
  const url = (resolveCred('SUPABASE_URL', []) || resolveCred('NEXT_PUBLIC_SUPABASE_URL', []) || '')
    .trim()
    .replace(/\/$/, '');
  const key = (resolveCred('SUPABASE_SERVICE_ROLE_KEY', []) || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

async function sbRest<T>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T | null> {
  const cfg = supabaseRestConfig();
  if (!cfg) return null;
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const err = await res.text().catch(() => String(res.status));
    throw new Error(`Supabase REST ${res.status}: ${err.slice(0, 240)}`);
  }
  const txt = await res.text().catch(() => '');
  return txt ? (JSON.parse(txt) as T) : null;
}

function emailDomainOf(email: string | null | undefined): string | null {
  if (!email) return null;
  const clean = email.trim().toLowerCase();
  const at = clean.lastIndexOf('@');
  if (at === -1) return null;
  const dom = clean.slice(at + 1).replace(/^www\./, '');
  return dom || null;
}

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\[phone \/ whatsapp:[^\]]+\]/gi, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

/**
 * Derive conversion intelligence from real CRM outcomes (signed/scheduled/negotiating leads)
 * and live Inbox reply sentiment (Hot, interested, meeting booked vs DNC/bounced/not_interested).
 */
export function buildConversionWinnerProfile(
  leads: TedoraLead[],
  threads: ThreadConversionRow[],
): ConversionWinnerProfile {
  const winningLeadIds = new Set<string>();
  const hotEmailSet = new Set<string>();
  const suppressedEmailSet = new Set<string>();
  const suppressedDomainSet = new Set<string>();
  let hotReplyCount = 0;

  for (const thr of threads) {
    const email = (thr.contact_email ?? '').trim().toLowerCase();
    const dom = emailDomainOf(email);
    const isSuppressed =
      Boolean(thr.do_not_contact) ||
      thr.status === 'bounced' ||
      thr.reply_intent === 'not_interested' ||
      thr.reply_intent === 'unsubscribe';

    if (isSuppressed) {
      if (email) suppressedEmailSet.add(email);
      if (dom && !FREE_EMAIL_DOMAINS.has(dom)) suppressedDomainSet.add(dom);
      continue;
    }

    const isWinnerThread =
      thr.lead_temperature === 'hot' ||
      thr.reply_intent === 'interested' ||
      thr.reply_intent === 'meeting_request' ||
      Boolean(thr.meeting_booked);

    if (isWinnerThread) {
      hotReplyCount += 1;
      if (email) hotEmailSet.add(email);
      if (thr.lead_id) winningLeadIds.add(thr.lead_id);
    }
  }

  const winningLeads: TedoraLead[] = [];
  for (const lead of leads) {
    const email = (lead.client_email ?? '').trim().toLowerCase();
    const status = (lead.status ?? '').trim().toLowerCase();
    if (
      WINNER_STATUSES.has(status) ||
      winningLeadIds.has(lead.id) ||
      (email && hotEmailSet.has(email))
    ) {
      winningLeads.push(lead);
    }
  }

  const winningDomainSet = new Set<string>();
  const winningCompanySet = new Set<string>();
  const keywordCounts = new Map<string, number>();

  for (const lead of winningLeads) {
    const dom = emailDomainOf(lead.client_email);
    if (dom && !FREE_EMAIL_DOMAINS.has(dom) && !suppressedDomainSet.has(dom)) {
      winningDomainSet.add(dom);
    }
    if (lead.company_name?.trim()) {
      winningCompanySet.add(lead.company_name.trim());
    }
    const text = [lead.company_name, lead.goals, lead.problem_statement, lead.address]
      .filter(Boolean)
      .join(' ');
    for (const kw of extractKeywords(text)) {
      keywordCounts.set(kw, (keywordCounts.get(kw) ?? 0) + 1);
    }
  }

  for (const email of hotEmailSet) {
    const dom = emailDomainOf(email);
    if (dom && !FREE_EMAIL_DOMAINS.has(dom) && !suppressedDomainSet.has(dom)) {
      winningDomainSet.add(dom);
    }
  }

  const winningKeywords = Array.from(keywordCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([kw]) => kw);

  const winningDomains = Array.from(winningDomainSet).slice(0, 8);
  const winningCompanies = Array.from(winningCompanySet).slice(0, 8);
  const suppressedDomains = Array.from(suppressedDomainSet).slice(0, 20);
  const suppressedEmails = Array.from(suppressedEmailSet).slice(0, 50);

  const summaryParts: string[] = [];
  if (winningLeads.length > 0 || hotReplyCount > 0) {
    summaryParts.push(
      `${winningLeads.length} converting CRM leads (${hotReplyCount} hot/interested replies).`,
    );
  }
  if (winningKeywords.length > 0) {
    summaryParts.push(`High-converting themes: ${winningKeywords.join(', ')}.`);
  }
  if (winningCompanies.length > 0) {
    summaryParts.push(`Past winning companies: ${winningCompanies.slice(0, 5).join(', ')}.`);
  }
  if (suppressedDomains.length > 0) {
    summaryParts.push(`Avoid bounced/uninterested domains: ${suppressedDomains.slice(0, 5).join(', ')}.`);
  }

  return {
    winnerCount: winningLeads.length,
    hotReplyCount,
    winningDomains,
    winningKeywords,
    winningCompanies,
    suppressedDomains,
    suppressedEmails,
    promptSummary: summaryParts.join(' '),
  };
}

function compositeConversionRank(c: DiscoveredLeadCandidate): number {
  let rank = c.aiScore;
  if (c.emailStatus === 'verified_mx') rank += 8;
  else if (c.email) rank += 3;
  if (c.phone) rank += 5;
  if (c.adSignals.length > 0) rank += 5;
  rank += Math.min(6, c.painSignals.length * 2);
  return rank;
}

/**
 * Strict conversion quality gate: rejects duplicates, DNC/bounced domains, unreachable leads,
 * low AI fit scores, and signal-less directory stubs; returns top `dailyTarget` ranked by conversion potential.
 */
export function filterHighConvertingCandidates(
  candidates: DiscoveredLeadCandidate[],
  opts: {
    minAiScore: number;
    dailyTarget: number;
    requireReachable: boolean;
    requireVerifiedEmail: boolean;
    existingPhones?: Set<string>;
    existingDomains?: Set<string>;
    suppressedEmails?: Set<string>;
    suppressedDomains?: Set<string>;
  },
): QualityGateResult {
  const rejectedReasons: Record<string, number> = {};
  const reject = (reason: string) => {
    rejectedReasons[reason] = (rejectedReasons[reason] ?? 0) + 1;
  };

  const passed: DiscoveredLeadCandidate[] = [];
  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  const seenDomains = new Set<string>();

  for (const c of candidates) {
    const email = (c.email ?? '').trim().toLowerCase();
    const emailDom = emailDomainOf(email);
    const siteDom = normalizeDomain(c.domain || c.website);
    const normPhone = normalizeWhatsAppPhone(c.phone);

    const isCrmDup =
      c.alreadyInCrm ||
      (normPhone && opts.existingPhones?.has(normPhone)) ||
      (siteDom && opts.existingDomains?.has(siteDom)) ||
      (email && seenEmails.has(email)) ||
      (normPhone && seenPhones.has(normPhone)) ||
      (siteDom && seenDomains.has(siteDom));

    if (isCrmDup) {
      reject('already_in_crm');
      continue;
    }

    const isSuppressed =
      (email && opts.suppressedEmails?.has(email)) ||
      (emailDom && opts.suppressedDomains?.has(emailDom)) ||
      (siteDom && opts.suppressedDomains?.has(siteDom));

    if (isSuppressed) {
      reject('suppressed_dnc');
      continue;
    }

    const hasUsableEmail = Boolean(email) && email.includes('@');
    const isReachable = hasUsableEmail || Boolean(normPhone);
    if (opts.requireReachable && !isReachable) {
      reject('unreachable');
      continue;
    }

    if (opts.requireVerifiedEmail && c.emailStatus !== 'verified_mx') {
      reject('unverified_email');
      continue;
    }

    // A web search hit may be an article, directory or news page, not a business.
    // Maps-sourced prospects are real listings; web-sourced ones must have been
    // confirmed as a business by the context step (null = not confirmed).
    if (WEB_PAGE_SOURCES.has(c.source) && c.businessContext === null) {
      reject('not_verified_business');
      continue;
    }

    if (c.aiScore < opts.minAiScore) {
      reject('low_score');
      continue;
    }

    // painSignals holds observed findings only: "site could not be audited" is
    // not evidence (see realPainSignals).
    const hasConcreteSignals =
      c.painSignals.length > 0 ||
      c.adSignals.length > 0 ||
      c.emailStatus === 'verified_mx';
    if (!hasConcreteSignals) {
      reject('weak_signals');
      continue;
    }

    if (email) seenEmails.add(email);
    if (normPhone) seenPhones.add(normPhone);
    if (siteDom) seenDomains.add(siteDom);
    passed.push(c);
  }

  passed.sort((a, b) => compositeConversionRank(b) - compositeConversionRank(a));
  const target = Math.max(1, Math.min(25, opts.dailyTarget));
  return {
    accepted: passed.slice(0, target),
    rejectedReasons,
  };
}

/**
 * Plan a fresh daily query, rotating across configured locations and lookalike domains
 * without repeating queries from recent runs.
 */
export async function planDailySearchQuery(
  campaign: Pick<LeadFinderCampaignRecord, 'icp' | 'locations' | 'offer' | 'lookalike_urls'>,
  recentRuns: Array<Pick<LeadFinderRunRecord, 'query_used' | 'location_used' | 'lookalike_used'>>,
  winnerProfile: ConversionWinnerProfile,
): Promise<{ query: string; location: string | undefined; lookalikeUrl: string | undefined }> {
  const locations = (campaign.locations ?? []).map((l) => l.trim()).filter(Boolean);
  let chosenLocation: string | undefined;
  if (locations.length > 0) {
    const counts = new Map<string, number>();
    for (const loc of locations) counts.set(loc, 0);
    for (const r of recentRuns) {
      if (r.location_used && counts.has(r.location_used)) {
        counts.set(r.location_used, (counts.get(r.location_used) ?? 0) + 1);
      }
    }
    const lastLocation = recentRuns[0]?.location_used;
    const sorted = [...locations].sort((a, b) => {
      const diff = (counts.get(a) ?? 0) - (counts.get(b) ?? 0);
      if (diff !== 0) return diff;
      if (a === lastLocation && b !== lastLocation) return 1;
      if (b === lastLocation && a !== lastLocation) return -1;
      return 0;
    });
    chosenLocation = sorted[0];
  }

  const candidateLookalikes = [
    ...(campaign.lookalike_urls ?? []).map((u) => u.trim()).filter(Boolean),
    ...winnerProfile.winningDomains.map((d) => `https://${d}`),
  ];
  const lastLookalike = recentRuns[0]?.lookalike_used;
  const chosenLookalike =
    candidateLookalikes.find((u) => u !== lastLookalike) ?? candidateLookalikes[0];

  const recentQueries = new Set(
    recentRuns.slice(0, 5).map((r) => (r.query_used ?? '').trim().toLowerCase()).filter(Boolean),
  );

  const deterministicCandidates = [
    ...QUERY_ANGLES.map((angle) => (angle ? `${campaign.icp} ${angle}` : campaign.icp).trim()),
    ...(winnerProfile.winningKeywords.length > 0
      ? [`${campaign.icp} ${winnerProfile.winningKeywords.slice(0, 2).join(' ')}`.trim()]
      : []),
  ];
  const deterministicPick =
    deterministicCandidates.find((q) => !recentQueries.has(q.toLowerCase())) ?? campaign.icp.trim();

  if (process.env.LLM_PROVIDER === 'stub') {
    return { query: deterministicPick, location: chosenLocation, lookalikeUrl: chosenLookalike };
  }

  try {
    const res = await llmChat({
      system: [
        'You are a B2B lead research strategist.',
        'Return ONE crisp search query (4 to 10 words, plain text, no quotes or punctuation) to discover real businesses likely to buy the offer today.',
        'Avoid repeating any query in recentQueries.',
      ].join('\n'),
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            icp: campaign.icp,
            offer: campaign.offer,
            location: chosenLocation ?? null,
            winningKeywords: winnerProfile.winningKeywords.slice(0, 5),
            recentQueries: Array.from(recentQueries),
          }),
        },
      ],
    });
    const clean = res.text
      .split('\n')[0]
      ?.replace(/^["'`]+|["'`]+$/g, '')
      .trim()
      .slice(0, 120);
    if (clean && clean.length >= 4 && !recentQueries.has(clean.toLowerCase())) {
      return { query: clean, location: chosenLocation, lookalikeUrl: chosenLookalike };
    }
  } catch {
    // Fall back to deterministic angle rotation
  }

  return { query: deterministicPick, location: chosenLocation, lookalikeUrl: chosenLookalike };
}

export async function listLeadFinderCampaigns(): Promise<LeadFinderCampaignRecord[]> {
  if (!supabaseRestConfig()) return [];
  const rows = await sbRest<LeadFinderCampaignRecord[]>(
    'lead_finder_campaigns?order=created_at.desc',
  );
  return rows ?? [];
}

export async function upsertLeadFinderCampaign(
  input: LeadFinderCampaignInput,
): Promise<LeadFinderCampaignRecord | null> {
  if (!supabaseRestConfig()) {
    throw new Error('Supabase credentials not configured');
  }
  const cleanLocations = (input.locations ?? []).map((s) => s.trim()).filter(Boolean);
  const cleanLookalikes = (input.lookalike_urls ?? []).map((s) => s.trim()).filter(Boolean);
  const nowIso = new Date().toISOString();

  if (typeof input.id === 'number') {
    const patchBody: Record<string, unknown> = {
      name: input.name.trim(),
      icp: input.icp.trim(),
      updated_at: nowIso,
    };
    if (input.locations !== undefined) patchBody.locations = cleanLocations;
    if (input.offer !== undefined) patchBody.offer = input.offer.trim();
    if (input.lookalike_urls !== undefined) patchBody.lookalike_urls = cleanLookalikes;
    if (input.source !== undefined) patchBody.source = input.source;
    if (input.daily_target !== undefined) patchBody.daily_target = input.daily_target;
    if (input.min_ai_score !== undefined) patchBody.min_ai_score = input.min_ai_score;
    if (input.require_reachable !== undefined) patchBody.require_reachable = input.require_reachable;
    if (input.require_verified_email !== undefined) {
      patchBody.require_verified_email = input.require_verified_email;
    }
    if (input.auto_enroll_sequence !== undefined) {
      patchBody.auto_enroll_sequence = input.auto_enroll_sequence;
    }
    if (input.sequence_mode !== undefined) patchBody.sequence_mode = input.sequence_mode;
    if (input.enabled !== undefined) patchBody.enabled = input.enabled;
    if (input.schedule_hour_utc !== undefined) patchBody.schedule_hour_utc = input.schedule_hour_utc;

    const updated = await sbRest<LeadFinderCampaignRecord[]>(
      `lead_finder_campaigns?id=eq.${input.id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: patchBody,
      },
    );
    return updated?.[0] ?? null;
  }

  const created = await sbRest<LeadFinderCampaignRecord[]>('lead_finder_campaigns', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      name: input.name.trim(),
      icp: input.icp.trim(),
      locations: cleanLocations,
      offer: (input.offer ?? 'AI automation, web systems, and growth sprints').trim(),
      lookalike_urls: cleanLookalikes,
      source: input.source ?? 'auto',
      daily_target: input.daily_target ?? 5,
      min_ai_score: input.min_ai_score ?? 68,
      require_reachable: input.require_reachable ?? true,
      require_verified_email: input.require_verified_email ?? false,
      auto_enroll_sequence: input.auto_enroll_sequence ?? true,
      sequence_mode: input.sequence_mode ?? 'copilot',
      enabled: input.enabled ?? true,
      schedule_hour_utc: input.schedule_hour_utc ?? 6,
      updated_at: nowIso,
    },
  });
  return created?.[0] ?? null;
}

export async function patchLeadFinderCampaign(
  id: number,
  patch: Partial<Omit<LeadFinderCampaignInput, 'id'>>,
): Promise<LeadFinderCampaignRecord | null> {
  if (!supabaseRestConfig()) {
    throw new Error('Supabase credentials not configured');
  }
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) body.name = patch.name.trim();
  if (patch.icp !== undefined) body.icp = patch.icp.trim();
  if (patch.locations !== undefined) body.locations = patch.locations.map((s) => s.trim()).filter(Boolean);
  if (patch.offer !== undefined) body.offer = patch.offer.trim();
  if (patch.lookalike_urls !== undefined) {
    body.lookalike_urls = patch.lookalike_urls.map((s) => s.trim()).filter(Boolean);
  }
  if (patch.source !== undefined) body.source = patch.source;
  if (patch.daily_target !== undefined) body.daily_target = patch.daily_target;
  if (patch.min_ai_score !== undefined) body.min_ai_score = patch.min_ai_score;
  if (patch.require_reachable !== undefined) body.require_reachable = patch.require_reachable;
  if (patch.require_verified_email !== undefined) {
    body.require_verified_email = patch.require_verified_email;
  }
  if (patch.auto_enroll_sequence !== undefined) body.auto_enroll_sequence = patch.auto_enroll_sequence;
  if (patch.sequence_mode !== undefined) body.sequence_mode = patch.sequence_mode;
  if (patch.enabled !== undefined) body.enabled = patch.enabled;
  if (patch.schedule_hour_utc !== undefined) body.schedule_hour_utc = patch.schedule_hour_utc;

  const updated = await sbRest<LeadFinderCampaignRecord[]>(
    `lead_finder_campaigns?id=eq.${id}`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body,
    },
  );
  return updated?.[0] ?? null;
}

export async function deleteLeadFinderCampaign(id: number): Promise<boolean> {
  if (!supabaseRestConfig()) return false;
  await sbRest(`lead_finder_campaigns?id=eq.${id}`, { method: 'DELETE' });
  return true;
}

export async function listLeadFinderRuns(limit = 25): Promise<LeadFinderRunRecord[]> {
  if (!supabaseRestConfig()) return [];
  const safeLimit = Math.max(1, Math.min(100, limit));
  const rows = await sbRest<LeadFinderRunRecord[]>(
    `lead_finder_runs?order=started_at.desc&limit=${safeLimit}`,
  );
  return rows ?? [];
}

async function fetchConversionSignals(): Promise<{
  leads: TedoraLead[];
  threads: ThreadConversionRow[];
  winnerProfile: ConversionWinnerProfile;
  existingPhones: Set<string>;
  existingDomains: Set<string>;
}> {
  const [leads, threads] = await Promise.all([
    fetchTedoraLeads().catch(() => [] as TedoraLead[]),
    sbRest<ThreadConversionRow[]>(
      'email_threads?select=contact_email,lead_id,status,lead_temperature,reply_intent,meeting_booked,do_not_contact&limit=500',
    ).then((r) => r ?? []).catch(() => [] as ThreadConversionRow[]),
  ]);

  const winnerProfile = buildConversionWinnerProfile(leads, threads);
  const existingPhones = new Set<string>();
  const existingDomains = new Set<string>();

  for (const lead of leads) {
    const normPhone = normalizeWhatsAppPhone(lead.phone);
    if (normPhone) existingPhones.add(normPhone);
    const dom = emailDomainOf(lead.client_email);
    if (dom && !FREE_EMAIL_DOMAINS.has(dom)) existingDomains.add(dom);
  }

  return { leads, threads, winnerProfile, existingPhones, existingDomains };
}

export async function getLeadFinderAutopilotSnapshot(): Promise<LeadFinderAutopilotSnapshot> {
  const configured = Boolean(supabaseRestConfig());
  const [campaigns, runs, signals, providers, lastCronTick] = await Promise.all([
    listLeadFinderCampaigns().catch(() => [] as LeadFinderCampaignRecord[]),
    listLeadFinderRuns(25).catch(() => [] as LeadFinderRunRecord[]),
    fetchConversionSignals(),
    getLeadFinderProviderSummary(),
    getSetting('lead_finder:last_cron_tick').catch(() => null),
  ]);

  return {
    configured,
    campaigns,
    runs,
    winnerProfile: signals.winnerProfile,
    providers,
    lastCronTick,
  };
}

/**
 * Execute a full autonomous discovery + conversion quality gate + CRM save + Email sequence enrollment cycle
 * for a single Lead Finder campaign.
 */
export async function runCampaignHunt(
  campaign: LeadFinderCampaignRecord,
  trigger: HuntTrigger = 'manual',
): Promise<{
  ok: boolean;
  run: LeadFinderRunRecord | null;
  savedCount: number;
  enrolledCount: number;
  error?: string;
}> {
  const startedAt = new Date().toISOString();
  const [signals, recentRuns] = await Promise.all([
    fetchConversionSignals(),
    sbRest<LeadFinderRunRecord[]>(
      `lead_finder_runs?campaign_id=eq.${campaign.id}&order=started_at.desc&limit=10`,
    )
      .then((r) => r ?? [])
      .catch(() => [] as LeadFinderRunRecord[]),
  ]);

  const plan = await planDailySearchQuery(campaign, recentRuns, signals.winnerProfile);

  try {
    const discoveryLimit = Math.min(25, Math.max(campaign.daily_target * 3, 12));
    const discovered = await runLeadDiscovery({
      icp: plan.query,
      location: plan.location,
      offer: campaign.offer,
      lookalikeUrl: plan.lookalikeUrl,
      source: campaign.source,
      limit: discoveryLimit,
      winnerContext: signals.winnerProfile.promptSummary,
    });

    const gate = filterHighConvertingCandidates(discovered.candidates, {
      minAiScore: campaign.min_ai_score,
      dailyTarget: campaign.daily_target,
      requireReachable: campaign.require_reachable,
      requireVerifiedEmail: campaign.require_verified_email,
      existingPhones: signals.existingPhones,
      existingDomains: signals.existingDomains,
      suppressedEmails: new Set(signals.winnerProfile.suppressedEmails),
      suppressedDomains: new Set(signals.winnerProfile.suppressedDomains),
    });

    const savedRes = await persistDiscoveredLeads(gate.accepted);
    const savedLeads: SavedLeadSummary[] = [];
    let enrolledCount = 0;

    // Index accepted candidates to match back MX verification & scores
    const candidateByEmail = new Map<string, DiscoveredLeadCandidate>();
    const candidateByName = new Map<string, DiscoveredLeadCandidate>();
    for (const c of gate.accepted) {
      if (c.email) candidateByEmail.set(c.email.trim().toLowerCase(), c);
      candidateByName.set((c.contactName || c.companyName).trim().toLowerCase(), c);
    }

    for (const lead of savedRes.inserted) {
      const emailKey = (lead.client_email ?? '').trim().toLowerCase();
      const matched =
        (emailKey ? candidateByEmail.get(emailKey) : undefined) ??
        candidateByName.get((lead.client_name ?? '').trim().toLowerCase());

      let enrolled = false;
      if (
        campaign.auto_enroll_sequence &&
        emailKey &&
        matched?.emailStatus === 'verified_mx'
      ) {
        const seqRes = await enrollLeadInSequence({
          leadId: lead.id,
          contactEmail: emailKey,
          contactName: lead.client_name,
          campaignName: campaign.name,
          mode: campaign.sequence_mode,
        }).catch(() => ({ ok: false }));
        if (seqRes.ok) {
          enrolled = true;
          enrolledCount += 1;
        }
      }

      savedLeads.push({
        id: lead.id,
        name: lead.client_name,
        company: lead.company_name,
        email: lead.client_email,
        phone: lead.phone,
        aiScore: matched?.aiScore ?? campaign.min_ai_score,
        priority: matched?.priority ?? 'Warm',
        enrolled,
      });
    }

    const completedAt = new Date().toISOString();
    const status: LeadFinderRunRecord['status'] =
      discovered.warnings.length > 0 && savedRes.inserted.length === 0 ? 'partial' : 'completed';

    const insertedRuns = await sbRest<LeadFinderRunRecord[]>('lead_finder_runs', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        campaign_id: campaign.id,
        campaign_name: campaign.name,
        trigger,
        query_used: plan.query,
        location_used: plan.location ?? null,
        lookalike_used: plan.lookalikeUrl ?? null,
        providers_used: discovered.providersUsed,
        seeds_discovered: discovered.candidates.length,
        passed_quality_gate: gate.accepted.length,
        saved_count: savedRes.inserted.length,
        enrolled_count: enrolledCount,
        rejected_reasons: gate.rejectedReasons,
        winner_signals: {
          winnerCount: signals.winnerProfile.winnerCount,
          hotReplyCount: signals.winnerProfile.hotReplyCount,
          winningKeywords: signals.winnerProfile.winningKeywords.slice(0, 5),
          winningDomains: signals.winnerProfile.winningDomains.slice(0, 5),
        },
        saved_leads: savedLeads,
        warnings: discovered.warnings,
        status,
        started_at: startedAt,
        completed_at: completedAt,
      },
    }).catch(() => null);

    await sbRest(`lead_finder_campaigns?id=eq.${campaign.id}`, {
      method: 'PATCH',
      body: {
        last_run_at: completedAt,
        total_saved: (campaign.total_saved ?? 0) + savedRes.inserted.length,
        total_enrolled: (campaign.total_enrolled ?? 0) + enrolledCount,
        updated_at: completedAt,
      },
    }).catch(() => null);

    return {
      ok: true,
      run: insertedRuns?.[0] ?? null,
      savedCount: savedRes.inserted.length,
      enrolledCount,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const completedAt = new Date().toISOString();
    const failedRuns = await sbRest<LeadFinderRunRecord[]>('lead_finder_runs', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        campaign_id: campaign.id,
        campaign_name: campaign.name,
        trigger,
        query_used: plan.query,
        location_used: plan.location ?? null,
        lookalike_used: plan.lookalikeUrl ?? null,
        status: 'failed',
        error: message.slice(0, 500),
        started_at: startedAt,
        completed_at: completedAt,
      },
    }).catch(() => null);

    return {
      ok: false,
      run: failedRuns?.[0] ?? null,
      savedCount: 0,
      enrolledCount: 0,
      error: message,
    };
  }
}

const TWENTY_HOURS_MS = 20 * 60 * 60 * 1000;

/**
 * Execute all enabled campaigns due for their daily run (or a specific campaignId immediately).
 */
export async function runDueDailyHunts(opts?: {
  trigger?: HuntTrigger;
  campaignId?: number;
  force?: boolean;
}): Promise<{
  ok: boolean;
  ranCount: number;
  totalSaved: number;
  totalEnrolled: number;
  results: Array<{
    campaignId: number;
    campaignName: string;
    ok: boolean;
    savedCount: number;
    enrolledCount: number;
    error?: string;
  }>;
}> {
  const trigger = opts?.trigger ?? 'manual';
  const campaigns = await listLeadFinderCampaigns();
  const nowMs = Date.now();

  const targets = opts?.campaignId
    ? campaigns.filter((c) => c.id === opts.campaignId)
    : campaigns.filter((c) => {
        if (!c.enabled) return false;
        if (opts?.force) return true;
        if (!c.last_run_at) return true;
        const lastMs = Date.parse(c.last_run_at);
        return !Number.isFinite(lastMs) || nowMs - lastMs >= TWENTY_HOURS_MS;
      });

  const results: Array<{
    campaignId: number;
    campaignName: string;
    ok: boolean;
    savedCount: number;
    enrolledCount: number;
    error?: string;
  }> = [];

  let totalSaved = 0;
  let totalEnrolled = 0;

  for (const camp of targets) {
    const res = await runCampaignHunt(camp, trigger);
    totalSaved += res.savedCount;
    totalEnrolled += res.enrolledCount;
    results.push({
      campaignId: camp.id,
      campaignName: camp.name,
      ok: res.ok,
      savedCount: res.savedCount,
      enrolledCount: res.enrolledCount,
      error: res.error,
    });
  }

  return {
    ok: true,
    ranCount: results.length,
    totalSaved,
    totalEnrolled,
    results,
  };
}
