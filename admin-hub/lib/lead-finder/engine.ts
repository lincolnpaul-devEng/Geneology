import { randomUUID } from 'node:crypto';
import { chat as llmChat } from '@/lib/connectors/llm';
import {
  resolveExaApiKey,
  resolveFirecrawlApiKey,
  resolveGooglePlacesApiKey,
  resolveHunterApiKey,
  resolveSerperApiKey,
} from '@/lib/connectors/lead-finder';
import { auditProspectWebsite, realPainSignals } from '@/lib/lead-finder/audit';
import {
  businessProblemStatement,
  generateBusinessContext,
  saveLeadContexts,
  type BusinessContext,
  type LeadContextRecord,
} from '@/lib/lead-context';
import {
  dedupeProspectSeeds,
  discoverViaExa,
  discoverViaFirecrawl,
  discoverViaGooglePlaces,
  discoverViaSerperPlaces,
  discoverViaSerperSearch,
  normalizeDomain,
  type LeadDiscoverySource,
  type RawProspectSeed,
} from '@/lib/lead-finder/providers';
import {
  bulkInsertTedoraLeads,
  fetchTedoraLeads,
  insertLeadIntelligenceBatch,
  type InsertTedoraLeadInput,
  type TedoraLead,
} from '@/lib/tedora-leads';

export type DiscoveredLeadCandidate = {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  emailStatus: 'verified_mx' | 'unverified' | 'none';
  phone: string | null;
  website: string | null;
  domain: string | null;
  linkedinUrl: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  category: string | null;
  rating: number | null;
  reviewCount: number | null;
  source: LeadDiscoverySource;
  techStack: string[];
  adSignals: string[];
  bookingTools: string[];
  painSignals: string[];
  loadMs: number | null;
  aiScore: number;
  priority: 'Hot' | 'Warm' | 'Cold';
  /** Business-level problem (from businessContext when available). Never scan output. */
  problemStatement: string;
  /** What the business does and the evidence-backed problems; null when not established. */
  businessContext?: BusinessContext | null;
  goals: string | null;
  contributingFactors: string[];
  alreadyInCrm: boolean;
};

type SeedPlusAudit = {
  seed: RawProspectSeed;
  audit: Awaited<ReturnType<typeof auditProspectWebsite>>;
  phone: string | null;
  snippet: string;
};

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

/**
 * Descriptive facts only (category, site, rating, location). Ad pixels, tech
 * stack and audit pain signals are NOT written here: they live in
 * public.lead_context.signals so they cannot stand in for a business problem.
 * Every segment uses a prefix that splitProblemStatement treats as scan output,
 * so a lead with no business context has no "human" problem text.
 */
function buildDefaultProblemStatement(item: SeedPlusAudit): string {
  const parts: string[] = [];
  if (item.seed.category) parts.push(`Category: ${item.seed.category}`);
  if (item.seed.website) parts.push(`Site: ${item.seed.website}`);
  if (item.seed.rating != null) {
    parts.push(
      `Rating: ${item.seed.rating}/5${item.seed.reviewCount ? ` (${item.seed.reviewCount} reviews)` : ''}`,
    );
  }
  if (item.seed.address) parts.push(`Location: ${item.seed.address}`);
  return parts.join(' · ') || `Source: ${item.seed.source}`;
}

export function scoreCandidatesHeuristic(
  candidates: DiscoveredLeadCandidate[],
  _icp: string,
  _offer?: string,
): DiscoveredLeadCandidate[] {
  return candidates
    .map((c) => {
      let score = 35;
      const factors: string[] = [];
      if (c.emailStatus === 'verified_mx') {
        score += 20;
        factors.push('MX-verified business email found');
      } else if (c.email) {
        score += 10;
        factors.push('Direct email extracted');
      }
      if (c.phone) {
        score += 10;
        factors.push('Direct phone / WhatsApp available');
      }
      if (c.painSignals.length > 0) {
        score += Math.min(25, c.painSignals.length * 10);
        factors.push(...c.painSignals.slice(0, 2));
      }
      if (c.adSignals.some((a) => a === 'Meta Pixel' || a === 'Google Ads / GTM')) {
        score += 8;
        factors.push('Active paid traffic detected');
      }
      if (c.reviewCount && c.reviewCount >= 10) {
        score += 5;
        factors.push(`Established presence (${c.reviewCount} reviews)`);
      }

      const clamped = Math.max(15, Math.min(98, score));
      const priority: 'Hot' | 'Warm' | 'Cold' =
        clamped >= 72 ? 'Hot' : clamped >= 50 ? 'Warm' : 'Cold';

      return {
        ...c,
        aiScore: clamped,
        priority,
        contributingFactors: factors.length > 0 ? factors : c.contributingFactors,
      };
    })
    .sort((a, b) => b.aiScore - a.aiScore);
}

function extractJsonArray(raw: string): Array<Record<string, unknown>> | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1];
    if (fenced) {
      try {
        const parsed = JSON.parse(fenced);
        return Array.isArray(parsed) ? parsed : null;
      } catch {
        // continue
      }
    }
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        return Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function scoreCandidatesWithAI(
  candidates: DiscoveredLeadCandidate[],
  icp: string,
  offer = 'AI automation, web systems, and growth sprints',
  winnerContext?: string,
): Promise<DiscoveredLeadCandidate[]> {
  const fallback = scoreCandidatesHeuristic(candidates, icp, offer);
  if (candidates.length === 0 || process.env.LLM_PROVIDER === 'stub') {
    return fallback;
  }

  const compact = fallback.map((c) => ({
    id: c.id,
    companyName: c.companyName,
    website: c.website,
    category: c.category,
    address: c.address,
    rating: c.rating,
    reviewCount: c.reviewCount,
    emailFound: Boolean(c.email),
    emailStatus: c.emailStatus,
    phoneFound: Boolean(c.phone),
    techStack: c.techStack,
    adSignals: c.adSignals,
    bookingTools: c.bookingTools,
    painSignals: c.painSignals,
    loadMs: c.loadMs,
    observedSummary: c.problemStatement.slice(0, 260),
    businessContext: c.businessContext ?? null,
  }));

  const systemPrompt = [
    'You are a senior B2B qualification & conversion intelligence agent for FounderOS.',
    'Evaluate each audited prospect strictly from observed website signals & Places metadata against the ICP and Offer.',
    'Rules:',
    '1. NEVER invent metrics, revenue, or problems not supported by the observed facts.',
    '2. Respond ONLY with a raw JSON array matching:',
    '[{"id":string,"aiScore":number,"priority":"Hot"|"Warm"|"Cold","problemStatement":string,"goals":string|null,"contributingFactors":string[]}]',
    '3. problemStatement is 1-2 sentences about the BUSINESS problem (what the business does and where it likely loses customers or time), using businessContext when present. Ad pixels, tech stack and missing booking tools are supporting evidence only; never make them the problem.',
    '4. Rate aiScore 0-100 based on ICP fit, active spend/reachability, concrete gaps, and alignment with past converting winners when provided.',
  ].join('\n');

  try {
    const res = await llmChat({
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            icp,
            offer,
            ...(winnerContext?.trim() ? { conversionWinnersContext: winnerContext.trim() } : {}),
            prospects: compact,
          }),
        },
      ],
    });
    const arr = extractJsonArray(res.text);
    if (!arr || arr.length === 0) return fallback;

    const byId = new Map<string, Record<string, unknown>>();
    for (const item of arr) {
      if (typeof item?.id === 'string') byId.set(item.id, item);
    }

    return fallback
      .map((c) => {
        const ai = byId.get(c.id);
        if (!ai) return c;
        const aiScore =
          typeof ai.aiScore === 'number' && Number.isFinite(ai.aiScore)
            ? Math.max(5, Math.min(100, Math.round(ai.aiScore)))
            : c.aiScore;
        const priority: 'Hot' | 'Warm' | 'Cold' =
          ai.priority === 'Hot' || ai.priority === 'Warm' || ai.priority === 'Cold'
            ? ai.priority
            : aiScore >= 72
              ? 'Hot'
              : aiScore >= 50
                ? 'Warm'
                : 'Cold';
        // Keep the evidence-backed business problem when we have one; the
        // scorer may only rewrite the statement when there was no context.
        const problemStatement =
          !c.businessContext && typeof ai.problemStatement === 'string' && ai.problemStatement.trim()
            ? ai.problemStatement.trim().slice(0, 480)
            : c.problemStatement;
        const goals =
          typeof ai.goals === 'string' && ai.goals.trim()
            ? ai.goals.trim().slice(0, 240)
            : c.goals;
        const contributingFactors = Array.isArray(ai.contributingFactors)
          ? ai.contributingFactors
              .map((f) => String(f ?? '').trim())
              .filter(Boolean)
              .slice(0, 5)
          : c.contributingFactors;

        return {
          ...c,
          aiScore,
          priority,
          problemStatement,
          goals,
          contributingFactors:
            contributingFactors.length > 0 ? contributingFactors : c.contributingFactors,
        };
      })
      .sort((a, b) => b.aiScore - a.aiScore);
  } catch (err) {
    console.warn('[lead-finder] AI scoring fell back to heuristic:', (err as Error).message);
    return fallback;
  }
}

export async function runLeadDiscovery(params: {
  icp: string;
  location?: string;
  offer?: string;
  lookalikeUrl?: string;
  source?: 'auto' | 'firecrawl' | 'exa' | 'serper' | 'google_places';
  limit?: number;
  winnerContext?: string;
}): Promise<{
  candidates: DiscoveredLeadCandidate[];
  providersUsed: string[];
  warnings: string[];
}> {
  const icp = params.icp.trim();
  const limit = Math.min(25, Math.max(3, params.limit ?? 10));
  const requestedSource = params.source ?? 'auto';

  const [firecrawlKey, serperKey, exaKey, googlePlacesKey, hunterKey] = await Promise.all([
    resolveFirecrawlApiKey(),
    resolveSerperApiKey(),
    resolveExaApiKey(),
    resolveGooglePlacesApiKey(),
    resolveHunterApiKey(),
  ]);

  const tasks: Array<{ name: string; run: () => Promise<RawProspectSeed[]> }> = [];

  if (requestedSource === 'auto' || requestedSource === 'firecrawl') {
    if (firecrawlKey) {
      tasks.push({
        name: 'Firecrawl Search',
        run: () => discoverViaFirecrawl(firecrawlKey, icp, params.location, limit),
      });
    }
  }

  if (requestedSource === 'auto' || requestedSource === 'serper') {
    if (serperKey) {
      if (params.location?.trim()) {
        tasks.push({
          name: 'Serper Places',
          run: () => discoverViaSerperPlaces(serperKey, icp, params.location, limit),
        });
      }
      tasks.push({
        name: 'Serper Search',
        run: () => discoverViaSerperSearch(serperKey, icp, params.location, limit),
      });
    }
  }

  if (requestedSource === 'auto' || requestedSource === 'exa') {
    if (exaKey) {
      tasks.push({
        name: params.lookalikeUrl?.trim() ? 'Exa Lookalikes' : 'Exa Neural Search',
        run: () =>
          discoverViaExa(exaKey, {
            query: icp,
            lookalikeUrl: params.lookalikeUrl,
            location: params.location,
            limit,
          }),
      });
    }
  }

  if (requestedSource === 'auto' || requestedSource === 'google_places') {
    if (googlePlacesKey) {
      tasks.push({
        name: 'Google Places',
        run: () => discoverViaGooglePlaces(googlePlacesKey, icp, params.location, limit),
      });
    }
  }

  if (tasks.length === 0) {
    throw new Error(
      'No lead discovery API key configured. Add FIRECRAWL_API_KEY, SERPER_API_KEY, EXA_API_KEY, or GOOGLE_PLACES_API_KEY in Connections (/integrations).',
    );
  }

  const rawSeeds: RawProspectSeed[] = [];
  const providersUsed: string[] = [];
  const warnings: string[] = [];

  const results = await Promise.allSettled(tasks.map((t) => t.run()));
  results.forEach((res, idx) => {
    const label = tasks[idx].name;
    if (res.status === 'fulfilled') {
      providersUsed.push(label);
      rawSeeds.push(...res.value);
    } else {
      warnings.push(`${label}: ${res.reason instanceof Error ? res.reason.message : String(res.reason)}`);
    }
  });

  if (rawSeeds.length === 0 && warnings.length > 0 && providersUsed.length === 0) {
    throw new Error(warnings[0]);
  }

  const dedupedSeeds = dedupeProspectSeeds(rawSeeds, limit);

  const audited = await mapWithConcurrency(dedupedSeeds, 4, async (seed): Promise<SeedPlusAudit> => {
    const audit = await auditProspectWebsite(seed.website, {
      hunterApiKey: hunterKey,
      firecrawlApiKey: firecrawlKey,
      seedDomain: seed.domain,
    });
    return {
      seed,
      audit,
      phone: seed.phone ?? audit.phone ?? null,
      snippet: [seed.snippet, audit.description, audit.pageExcerpt].filter(Boolean).join(' · '),
    };
  });

  const existingLeads = await fetchTedoraLeads().catch(() => []);
  const existingEmails = new Set(
    existingLeads.map((l) => l.client_email.trim().toLowerCase()).filter(Boolean),
  );
  const existingCompanies = new Set(
    existingLeads
      .map((l) => (l.company_name ?? l.client_name ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''))
      .filter(Boolean),
  );

  // Business context first: what each prospect does and the problems we can
  // back with evidence from its site text, category and rating. Ad/tech
  // signals are passed in only as evidence, never as the problem.
  const contexts = await mapWithConcurrency(
    audited,
    4,
    async (item): Promise<BusinessContext | null> => {
      if (process.env.LLM_PROVIDER === 'stub') return null;
      // Don't spend a model call on a prospect we can't contact; the gate rejects it anyway.
      if (!item.audit.email && !item.phone) return null;
      return generateBusinessContext({
        companyName: item.seed.companyName,
        category: item.seed.category,
        website: item.seed.website,
        address: item.seed.address,
        rating: item.seed.rating,
        reviewCount: item.seed.reviewCount,
        siteText: item.snippet,
        signals: {
          adSignals: item.audit.adSignals,
          techStack: item.audit.techStack,
          bookingTools: item.audit.bookingTools,
          painSignals: realPainSignals(item.audit.painSignals),
          loadMs: item.audit.loadMs,
        },
        offer: params.offer,
      });
    },
  );

  const rawCandidates: DiscoveredLeadCandidate[] = audited.map((item, itemIdx) => {
    const businessContext = contexts[itemIdx] ?? null;
    const normCompany = item.seed.companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const alreadyInCrm =
      (Boolean(item.audit.email) && existingEmails.has(item.audit.email)) ||
      (Boolean(normCompany) && existingCompanies.has(normCompany));

    const domain = item.seed.domain ?? normalizeDomain(item.seed.website);
    const problemStatement = businessContext
      ? businessProblemStatement(businessContext)
      : buildDefaultProblemStatement(item);

    return {
      id: `disc-${randomUUID().slice(0, 8)}`,
      companyName: item.seed.companyName,
      contactName: item.audit.contactName || `${item.seed.companyName} Team`,
      email: item.audit.email,
      emailStatus: item.audit.emailStatus,
      phone: item.phone,
      website: item.seed.website,
      domain,
      linkedinUrl: item.audit.linkedinUrl,
      address: item.seed.address,
      latitude: item.seed.latitude,
      longitude: item.seed.longitude,
      category: item.seed.category,
      rating: item.seed.rating,
      reviewCount: item.seed.reviewCount,
      source: item.seed.source,
      techStack: item.audit.techStack,
      adSignals: item.audit.adSignals,
      bookingTools: item.audit.bookingTools,
      // Observed findings only: "could not audit this site" is not a pain signal.
      painSignals: realPainSignals(item.audit.painSignals),
      loadMs: item.audit.loadMs,
      aiScore: 50,
      priority: 'Warm',
      problemStatement,
      businessContext,
      goals: params.offer?.trim() ? `Evaluate ${params.offer.trim()}` : null,
      contributingFactors: realPainSignals(item.audit.painSignals).slice(0, 3),
      alreadyInCrm,
    };
  });

  const scored = await scoreCandidatesWithAI(
    rawCandidates,
    icp,
    params.offer,
    params.winnerContext,
  );
  return { candidates: scored, providersUsed, warnings };
}

export async function persistDiscoveredLeads(candidates: DiscoveredLeadCandidate[]): Promise<{
  inserted: TedoraLead[];
  skippedExisting: number;
  failed: number;
  intelligence: Array<{
    lead_id: string;
    ai_score: number;
    priority_label: 'Hot' | 'Warm' | 'Cold' | 'New';
    top_contributing_factors: string[];
  }>;
}> {
  if (candidates.length === 0) {
    return { inserted: [], skippedExisting: 0, failed: 0, intelligence: [] };
  }

  const inputs: InsertTedoraLeadInput[] = candidates.map((c) => {
    const contextExtra: string[] = [c.problemStatement];
    if (c.linkedinUrl) contextExtra.push(`LinkedIn: ${c.linkedinUrl}`);
    if (c.emailStatus === 'verified_mx') contextExtra.push('Email: MX verified');
    return {
      client_name: c.contactName || c.companyName,
      client_email: c.email,
      company_name: c.companyName,
      phone: c.phone,
      address: c.address,
      latitude: c.latitude,
      longitude: c.longitude,
      goals: c.goals,
      problem_statement: contextExtra.filter(Boolean).join(' · '),
      status: 'new',
      priority_label: c.priority,
    };
  });

  const res = await bulkInsertTedoraLeads(inputs, { skipDuplicates: true });

  const usedIdx = new Set<number>();
  const contextRecords: LeadContextRecord[] = [];
  const intelligence = res.inserted.map((lead) => {
    const matchedIdx = candidates.findIndex((c, idx) => {
      if (usedIdx.has(idx)) return false;
      if (lead.client_email && c.email && c.email.toLowerCase() === lead.client_email.toLowerCase()) {
        return true;
      }
      if (
        lead.company_name &&
        c.companyName.toLowerCase() === lead.company_name.toLowerCase()
      ) {
        return true;
      }
      return (c.contactName || c.companyName).toLowerCase() === lead.client_name.toLowerCase();
    });
    const matched = matchedIdx >= 0 ? candidates[matchedIdx] : undefined;
    if (matchedIdx >= 0) usedIdx.add(matchedIdx);
    if (matched) {
      // Ad/tech/pain signals live here, apart from problem_statement.
      contextRecords.push({
        lead_id: lead.id,
        business_context: matched.businessContext ?? null,
        signals: {
          adSignals: matched.adSignals,
          techStack: matched.techStack,
          bookingTools: matched.bookingTools,
          painSignals: matched.painSignals,
          loadMs: matched.loadMs,
        },
        category: matched.category,
        website: matched.website,
      });
    }
    return {
      lead_id: lead.id,
      ai_score: matched?.aiScore ?? 50,
      priority_label: matched?.priority ?? ('Warm' as const),
      top_contributing_factors: matched?.contributingFactors ?? [],
    };
  });

  await insertLeadIntelligenceBatch(intelligence);
  await saveLeadContexts(contextRecords);
  return { ...res, intelligence };
}
