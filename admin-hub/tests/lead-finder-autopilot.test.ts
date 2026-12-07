import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const runLeadDiscoveryMock = vi.hoisted(() => vi.fn());
const persistDiscoveredLeadsMock = vi.hoisted(() => vi.fn());
const enrollLeadInSequenceMock = vi.hoisted(() => vi.fn());
const fetchTedoraLeadsMock = vi.hoisted(() => vi.fn());
const getSettingMock = vi.hoisted(() => vi.fn());
const getLeadFinderProviderSummaryMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/lead-finder/engine', () => ({
  runLeadDiscovery: runLeadDiscoveryMock,
  persistDiscoveredLeads: persistDiscoveredLeadsMock,
}));

vi.mock('@/lib/email-autonomy', () => ({
  enrollLeadInSequence: enrollLeadInSequenceMock,
}));

vi.mock('@/lib/tedora-leads', () => ({
  fetchTedoraLeads: fetchTedoraLeadsMock,
}));

vi.mock('@/lib/settings-store', () => ({
  getSetting: getSettingMock,
}));

vi.mock('@/lib/connectors/lead-finder', () => ({
  getLeadFinderProviderSummary: getLeadFinderProviderSummaryMock,
}));

import type { DiscoveredLeadCandidate } from '@/lib/lead-finder/engine';
import type { TedoraLead } from '@/lib/tedora-leads';
import {
  buildConversionWinnerProfile,
  filterHighConvertingCandidates,
  planDailySearchQuery,
  runCampaignHunt,
  type LeadFinderCampaignRecord,
} from '@/lib/lead-finder/autopilot';

function makeLead(over: Partial<TedoraLead>): TedoraLead {
  return {
    id: 'lead-w1',
    client_name: 'Amina Noor',
    client_email: 'amina@savannaclinic.co.ke',
    company_name: 'Savanna Dental Clinic',
    phone: '+254712345678',
    address: 'Nairobi, Kenya',
    latitude: null,
    longitude: null,
    goals: 'Online patient booking and WhatsApp reminders',
    problem_statement: 'Manual dental appointment scheduling loses bookings',
    budget_range: '$5k-$10k',
    timeline: '1 month',
    status: 'signed',
    scheduled_call: null,
    proposal_sent: true,
    created_at: '2026-11-20T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...over,
  };
}

function makeCandidate(over: Partial<DiscoveredLeadCandidate>): DiscoveredLeadCandidate {
  return {
    id: 'cand-1',
    companyName: 'Acacia Dental Care',
    contactName: 'Dr. Kamau',
    email: 'info@acaciadental.co.ke',
    emailStatus: 'verified_mx',
    phone: '+254711222333',
    website: 'https://acaciadental.co.ke',
    domain: 'acaciadental.co.ke',
    linkedinUrl: null,
    address: 'Nairobi',
    latitude: null,
    longitude: null,
    category: 'Dental Clinic',
    rating: 4.8,
    reviewCount: 42,
    source: 'serper_places',
    techStack: ['WordPress'],
    adSignals: ['Meta Pixel'],
    bookingTools: [],
    painSignals: ['No automated online booking widget'],
    loadMs: 1200,
    aiScore: 84,
    priority: 'Hot',
    problemStatement: 'Running Meta ads without instant online booking',
    goals: 'Automate patient intake',
    contributingFactors: ['Active paid traffic detected', 'MX-verified business email found'],
    alreadyInCrm: false,
    ...over,
  };
}

function makeCampaign(over: Partial<LeadFinderCampaignRecord> = {}): LeadFinderCampaignRecord {
  return {
    id: 1,
    name: 'East Africa Clinics',
    icp: 'Private dental clinics with ad spend and manual booking',
    locations: ['Nairobi', 'Mombasa', 'Kisumu'],
    offer: 'AI booking & WhatsApp intake system',
    lookalike_urls: ['https://savannaclinic.co.ke'],
    source: 'auto',
    daily_target: 3,
    min_ai_score: 68,
    require_reachable: true,
    require_verified_email: false,
    auto_enroll_sequence: true,
    sequence_mode: 'copilot',
    enabled: true,
    schedule_hour_utc: 6,
    last_run_at: null,
    total_saved: 0,
    total_enrolled: 0,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...over,
  };
}

const origEnv = {
  LLM_PROVIDER: process.env.LLM_PROVIDER,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.LLM_PROVIDER = 'stub';
});

afterEach(() => {
  process.env.LLM_PROVIDER = origEnv.LLM_PROVIDER;
  process.env.SUPABASE_URL = origEnv.SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = origEnv.SUPABASE_SERVICE_ROLE_KEY;
  vi.unstubAllGlobals();
});

describe('buildConversionWinnerProfile', () => {
  test('extracts winning themes/domains from signed & hot leads and excludes free emails & DNC domains', () => {
    const leads: TedoraLead[] = [
      makeLead({ id: 'w1', status: 'signed', client_email: 'amina@savannaclinic.co.ke' }),
      makeLead({
        id: 'w2',
        status: 'new',
        client_name: 'Hot Inbound',
        client_email: 'founder@kilimacargo.com',
        company_name: 'Kilima Cargo',
        goals: 'Automate freight quotes',
        problem_statement: 'Manual freight quote dispatch',
      }),
      makeLead({
        id: 'c1',
        status: 'new',
        client_email: 'personal@gmail.com',
        company_name: 'Random Free Gmail',
      }),
    ];

    const threads = [
      {
        contact_email: 'founder@kilimacargo.com',
        lead_id: 'w2',
        status: 'replied',
        lead_temperature: 'hot',
        reply_intent: 'interested',
        meeting_booked: false,
        do_not_contact: false,
      },
      {
        contact_email: 'no@coldcorp.example',
        lead_id: null,
        status: 'bounced',
        lead_temperature: 'cold',
        reply_intent: 'not_interested',
        meeting_booked: false,
        do_not_contact: true,
      },
    ];

    const profile = buildConversionWinnerProfile(leads, threads);
    expect(profile.winnerCount).toBe(2);
    expect(profile.hotReplyCount).toBe(1);
    expect(profile.winningDomains).toContain('savannaclinic.co.ke');
    expect(profile.winningDomains).toContain('kilimacargo.com');
    expect(profile.winningDomains).not.toContain('gmail.com');
    expect(profile.suppressedDomains).toContain('coldcorp.example');
    expect(profile.suppressedEmails).toContain('no@coldcorp.example');
    expect(profile.winningKeywords.length).toBeGreaterThan(0);
    expect(profile.promptSummary).toContain('2 converting CRM leads');
  });
});

describe('filterHighConvertingCandidates', () => {
  test('rejects duplicates, DNC, unreachable, low scores, and weak signals while ranking top targets', () => {
    const candidates: DiscoveredLeadCandidate[] = [
      makeCandidate({ id: 'dup-crm', alreadyInCrm: true, aiScore: 95 }),
      makeCandidate({ id: 'dup-phone', phone: '+254 712 345 678', email: 'other@new.co', domain: 'new.co' }),
      makeCandidate({ id: 'dnc-dom', email: 'ceo@blocked.co.ke', domain: 'blocked.co.ke', phone: '+254799888777' }),
      makeCandidate({ id: 'unreach', email: '', emailStatus: 'none', phone: null, domain: 'ghost.co' }),
      makeCandidate({ id: 'low', email: 'hi@low.co.ke', domain: 'low.co.ke', phone: '+254700111222', aiScore: 52 }),
      makeCandidate({
        id: 'weak',
        email: 'hi@weak.co.ke',
        emailStatus: 'unverified',
        domain: 'weak.co.ke',
        phone: '+254700111333',
        aiScore: 72,
        painSignals: [],
        adSignals: [],
      }),
      makeCandidate({
        id: 'good-warm',
        companyName: 'Warm Clinic',
        email: 'hi@warmclinic.co.ke',
        emailStatus: 'unverified',
        domain: 'warmclinic.co.ke',
        phone: '+254700444555',
        aiScore: 76,
        adSignals: [],
      }),
      makeCandidate({
        id: 'best-hot',
        companyName: 'Best Clinic',
        email: 'founder@bestclinic.co.ke',
        emailStatus: 'verified_mx',
        domain: 'bestclinic.co.ke',
        phone: '+254700999888',
        aiScore: 86,
        adSignals: ['Meta Pixel'],
      }),
    ];

    const res = filterHighConvertingCandidates(candidates, {
      minAiScore: 68,
      dailyTarget: 2,
      requireReachable: true,
      requireVerifiedEmail: false,
      existingPhones: new Set(['254712345678']),
      suppressedDomains: new Set(['blocked.co.ke']),
    });

    expect(res.accepted.map((c) => c.id)).toEqual(['best-hot', 'good-warm']);
    expect(res.rejectedReasons).toEqual({
      already_in_crm: 2,
      suppressed_dnc: 1,
      unreachable: 1,
      low_score: 1,
      weak_signals: 1,
    });
  });

  test('enforces requireVerifiedEmail when enabled', () => {
    const res = filterHighConvertingCandidates(
      [
        makeCandidate({ id: 'unverified', emailStatus: 'unverified', aiScore: 90 }),
        makeCandidate({ id: 'verified', email: 'hello@ver.co.ke', domain: 'ver.co.ke', phone: '+254733000111', emailStatus: 'verified_mx', aiScore: 80 }),
      ],
      {
        minAiScore: 68,
        dailyTarget: 5,
        requireReachable: true,
        requireVerifiedEmail: true,
      },
    );

    expect(res.accepted.map((c) => c.id)).toEqual(['verified']);
    expect(res.rejectedReasons.unverified_email).toBe(1);
  });
});

describe('planDailySearchQuery', () => {
  test('rotates cities evenly and picks an unused query angle', async () => {
    const campaign = makeCampaign();
    const winnerProfile = buildConversionWinnerProfile([makeLead({})], []);

    const plan = await planDailySearchQuery(
      campaign,
      [
        {
          query_used: 'Private dental clinics with ad spend and manual booking',
          location_used: 'Nairobi',
          lookalike_used: 'https://savannaclinic.co.ke',
        },
      ],
      winnerProfile,
    );

    expect(plan.location).not.toBe('Nairobi');
    expect(['Mombasa', 'Kisumu']).toContain(plan.location);
    expect(plan.query).not.toBe('Private dental clinics with ad spend and manual booking');
  });
});

describe('runCampaignHunt orchestration', () => {
  test('discovers leads with winner context, enforces gate, persists accepted, and auto-enrolls only MX-verified leads', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('email_threads')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('lead_finder_runs')) {
        return new Response(
          JSON.stringify([{ id: 44, campaign_id: 1, saved_count: 2, enrolled_count: 1 }]),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    fetchTedoraLeadsMock.mockResolvedValue([makeLead({ status: 'signed' })]);

    const acceptedA = makeCandidate({
      id: 'mx-lead',
      companyName: 'Peak Dental',
      contactName: 'Dr. Otieno',
      email: 'otieno@peakdental.co.ke',
      domain: 'peakdental.co.ke',
      emailStatus: 'verified_mx',
      phone: '+254711000111',
      aiScore: 88,
    });
    const acceptedB = makeCandidate({
      id: 'wa-only-unverified',
      companyName: 'Coast Ortho',
      contactName: 'Coast Team',
      email: 'contact@coastortho.co.ke',
      domain: 'coastortho.co.ke',
      emailStatus: 'unverified',
      phone: '+254722000222',
      aiScore: 76,
    });
    const rejectedLow = makeCandidate({
      id: 'low-fit',
      email: 'info@lowfit.co.ke',
      domain: 'lowfit.co.ke',
      phone: '+254733000333',
      aiScore: 45,
    });

    runLeadDiscoveryMock.mockResolvedValue({
      candidates: [acceptedA, acceptedB, rejectedLow],
      providersUsed: ['Serper Places', 'Firecrawl Search'],
      warnings: [],
    });

    persistDiscoveredLeadsMock.mockResolvedValue({
      inserted: [
        makeLead({
          id: 'saved-1',
          client_name: 'Dr. Otieno',
          client_email: 'otieno@peakdental.co.ke',
          company_name: 'Peak Dental',
          phone: '+254711000111',
          status: 'new',
        }),
        makeLead({
          id: 'saved-2',
          client_name: 'Coast Team',
          client_email: 'contact@coastortho.co.ke',
          company_name: 'Coast Ortho',
          phone: '+254722000222',
          status: 'new',
        }),
      ],
      skippedExisting: 0,
      failed: 0,
      intelligence: [],
    });

    enrollLeadInSequenceMock.mockResolvedValue({ ok: true });

    const res = await runCampaignHunt(makeCampaign({ auto_enroll_sequence: true }), 'cron');

    expect(res.ok).toBe(true);
    expect(res.savedCount).toBe(2);
    expect(res.enrolledCount).toBe(1);
    expect(runLeadDiscoveryMock).toHaveBeenCalledWith(
      expect.objectContaining({
        winnerContext: expect.stringContaining('1 converting CRM leads'),
      }),
    );
    expect(persistDiscoveredLeadsMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'mx-lead' }),
        expect.objectContaining({ id: 'wa-only-unverified' }),
      ]),
    );
    expect(enrollLeadInSequenceMock).toHaveBeenCalledTimes(1);
    expect(enrollLeadInSequenceMock).toHaveBeenCalledWith(
      expect.objectContaining({
        leadId: 'saved-1',
        contactEmail: 'otieno@peakdental.co.ke',
        mode: 'copilot',
      }),
    );
  });
});

describe('quality gate: false-lead protections', () => {
  const gateOpts = {
    minAiScore: 68,
    dailyTarget: 10,
    requireReachable: true,
    requireVerifiedEmail: false,
  };

  test('rejects a web-search hit the context step could not confirm as a business', () => {
    const res = filterHighConvertingCandidates(
      [
        makeCandidate({ id: 'article', source: 'serper_search', businessContext: null }),
        makeCandidate({
          id: 'real-biz',
          source: 'serper_search',
          email: 'hello@realbiz.co.ke',
          domain: 'realbiz.co.ke',
          phone: '+254700111999',
          businessContext: {
            summary: 'Dental clinic.',
            audience: 'Families',
            confidence: 'medium',
            problems: [{ problem: 'Missed enquiries', evidence: 'no chat tool' }],
          },
        }),
      ],
      gateOpts,
    );
    expect(res.accepted.map((c) => c.id)).toEqual(['real-biz']);
    expect(res.rejectedReasons.not_verified_business).toBe(1);
  });

  test('does not apply the web-page rule to maps listings or to candidates without the field', () => {
    const res = filterHighConvertingCandidates(
      [
        makeCandidate({ id: 'maps', source: 'google_places', businessContext: null }),
        makeCandidate({
          id: 'legacy',
          source: 'serper_search',
          email: 'a@legacy.co.ke',
          domain: 'legacy.co.ke',
          phone: '+254700222888',
        }),
      ],
      gateOpts,
    );
    expect(res.accepted.map((c) => c.id).sort()).toEqual(['legacy', 'maps']);
  });

  test('an unaudited site is no longer evidence by itself', () => {
    const res = filterHighConvertingCandidates(
      [
        makeCandidate({
          id: 'dead-site',
          emailStatus: 'unverified',
          adSignals: [],
          painSignals: [],
          reviewCount: 0,
          rating: null,
        }),
      ],
      gateOpts,
    );
    expect(res.accepted).toHaveLength(0);
    expect(res.rejectedReasons.weak_signals).toBe(1);
  });
});
