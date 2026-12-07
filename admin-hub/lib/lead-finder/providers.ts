import { resilientFetch } from '@/lib/net/resilient-fetch';

export type LeadDiscoverySource =
  | 'firecrawl'
  | 'exa'
  | 'serper_places'
  | 'serper_search'
  | 'google_places';

export type RawProspectSeed = {
  companyName: string;
  website: string | null;
  domain: string | null;
  phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  reviewCount: number | null;
  category: string | null;
  snippet: string | null;
  source: LeadDiscoverySource;
};

const AGGREGATOR_DOMAINS = new Set([
  'linkedin.com',
  'yelp.com',
  'facebook.com',
  'instagram.com',
  'youtube.com',
  'wikipedia.org',
  'clutch.co',
  'g2.com',
  'crunchbase.com',
  'glassdoor.com',
  'indeed.com',
  'reddit.com',
  'medium.com',
  'x.com',
  'twitter.com',
  'tiktok.com',
  'yellowpages.com',
  'trustpilot.com',
  'bbb.org',
  'mapquest.com',
]);

export function normalizeDomain(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const trimmed = rawUrl.trim();
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(withProto).hostname.toLowerCase().replace(/^www\./, '');
    return host || null;
  } catch {
    return null;
  }
}

export function isAggregatorDomain(domain: string): boolean {
  const norm = domain.toLowerCase().replace(/^www\./, '');
  if (AGGREGATOR_DOMAINS.has(norm)) return true;
  for (const agg of AGGREGATOR_DOMAINS) {
    if (norm.endsWith(`.${agg}`)) return true;
  }
  return false;
}

function cleanCompanyTitle(rawTitle: string, fallbackDomain: string | null): string {
  const cleaned = rawTitle
    .split(/\s+[|\-–—:]\s+/)[0]
    ?.trim();
  if (cleaned && cleaned.length >= 2) return cleaned.slice(0, 120);
  if (fallbackDomain) return fallbackDomain.split('.')[0] || fallbackDomain;
  return 'Unknown Company';
}

export async function discoverViaSerperPlaces(
  apiKey: string,
  query: string,
  location: string | undefined,
  limit: number,
): Promise<RawProspectSeed[]> {
  const q = location?.trim() ? `${query.trim()} in ${location.trim()}` : query.trim();
  const res = await resilientFetch(
    'https://google.serper.dev/places',
    {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q, num: Math.min(20, Math.max(5, limit)) }),
    },
    { provider: 'serper', operation: 'places', retryOnPost: true, maxRetries: 2, baseTimeoutMs: 12_000 },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Serper Places failed (${res.status}): ${text.slice(0, 160)}`);
  }
  const data = (await res.json()) as { places?: Array<Record<string, unknown>> };
  const seeds: RawProspectSeed[] = [];
  for (const p of data.places ?? []) {
    const website = typeof p.website === 'string' && p.website.trim() ? p.website.trim() : null;
    const domain = normalizeDomain(website);
    if (domain && isAggregatorDomain(domain)) continue;
    seeds.push({
      companyName: String(p.title ?? cleanCompanyTitle('', domain)),
      website,
      domain,
      phone: typeof p.phoneNumber === 'string' && p.phoneNumber.trim() ? p.phoneNumber.trim() : null,
      address: typeof p.address === 'string' && p.address.trim() ? p.address.trim() : null,
      latitude: typeof p.latitude === 'number' ? p.latitude : null,
      longitude: typeof p.longitude === 'number' ? p.longitude : null,
      rating: typeof p.rating === 'number' ? p.rating : null,
      reviewCount: typeof p.ratingCount === 'number' ? p.ratingCount : null,
      category: typeof p.category === 'string' && p.category.trim() ? p.category.trim() : null,
      snippet: null,
      source: 'serper_places',
    });
  }
  return seeds;
}

export async function discoverViaSerperSearch(
  apiKey: string,
  query: string,
  location: string | undefined,
  limit: number,
): Promise<RawProspectSeed[]> {
  const q = location?.trim() ? `${query.trim()} ${location.trim()}` : query.trim();
  const res = await resilientFetch(
    'https://google.serper.dev/search',
    {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q, num: Math.min(20, Math.max(5, limit + 4)) }),
    },
    { provider: 'serper', operation: 'search', retryOnPost: true, maxRetries: 2, baseTimeoutMs: 12_000 },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Serper Search failed (${res.status}): ${text.slice(0, 160)}`);
  }
  const data = (await res.json()) as { organic?: Array<Record<string, unknown>> };
  const seeds: RawProspectSeed[] = [];
  for (const item of data.organic ?? []) {
    const rawLink = typeof item.link === 'string' ? item.link.trim() : '';
    const domain = normalizeDomain(rawLink);
    if (!domain || isAggregatorDomain(domain)) continue;
    const origin = `https://${domain}`;
    seeds.push({
      companyName: cleanCompanyTitle(String(item.title ?? ''), domain),
      website: rawLink.startsWith('http') ? origin : null,
      domain,
      phone: null,
      address: location?.trim() || null,
      latitude: null,
      longitude: null,
      rating: null,
      reviewCount: null,
      category: null,
      snippet: typeof item.snippet === 'string' ? item.snippet.trim() : null,
      source: 'serper_search',
    });
  }
  return seeds;
}

export async function discoverViaExa(
  apiKey: string,
  opts: { query: string; lookalikeUrl?: string; location?: string; limit: number },
): Promise<RawProspectSeed[]> {
  const numResults = Math.min(20, Math.max(5, opts.limit + 4));
  const useLookalike = Boolean(opts.lookalikeUrl && opts.lookalikeUrl.trim());
  const endpoint = useLookalike ? 'https://api.exa.ai/findSimilar' : 'https://api.exa.ai/search';
  const fullQuery = opts.location?.trim()
    ? `${opts.query.trim()} in ${opts.location.trim()}`
    : opts.query.trim();

  const body = useLookalike
    ? {
        url: opts.lookalikeUrl!.trim(),
        numResults,
        excludeSourceDomain: true,
        contents: { text: { maxCharacters: 1200 } },
      }
    : {
        query: fullQuery,
        type: 'auto',
        category: 'company',
        numResults,
        contents: { text: { maxCharacters: 1200 } },
      };

  const res = await resilientFetch(
    endpoint,
    {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
    {
      provider: 'exa',
      operation: useLookalike ? 'findSimilar' : 'search',
      retryOnPost: true,
      maxRetries: 2,
      baseTimeoutMs: 15_000,
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Exa discovery failed (${res.status}): ${text.slice(0, 160)}`);
  }

  const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
  const seeds: RawProspectSeed[] = [];
  for (const r of data.results ?? []) {
    const rawUrl = typeof r.url === 'string' ? r.url.trim() : '';
    const domain = normalizeDomain(rawUrl);
    if (!domain || isAggregatorDomain(domain)) continue;
    seeds.push({
      companyName: cleanCompanyTitle(String(r.title ?? ''), domain),
      website: `https://${domain}`,
      domain,
      phone: null,
      address: opts.location?.trim() || null,
      latitude: null,
      longitude: null,
      rating: null,
      reviewCount: null,
      category: null,
      snippet: typeof r.text === 'string' ? r.text.trim().slice(0, 500) : null,
      source: 'exa',
    });
  }
  return seeds;
}

/** Google Places `businessStatus`: anything but OPERATIONAL (or absent) means not trading. */
export function isClosedBusinessStatus(status: unknown): boolean {
  return typeof status === 'string' && /^CLOSED/i.test(status.trim());
}

export async function discoverViaGooglePlaces(
  apiKey: string,
  query: string,
  location: string | undefined,
  limit: number,
): Promise<RawProspectSeed[]> {
  const textQuery = location?.trim() ? `${query.trim()} in ${location.trim()}` : query.trim();
  const res = await resilientFetch(
    'https://places.googleapis.com/v1/places:searchText',
    {
      method: 'POST',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.displayName,places.formattedAddress,places.location,places.websiteUri,places.internationalPhoneNumber,places.nationalPhoneNumber,places.rating,places.userRatingCount,places.primaryTypeDisplayName,places.businessStatus',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount: Math.min(20, Math.max(5, limit)),
      }),
    },
    {
      provider: 'google_places',
      operation: 'places.searchText',
      retryOnPost: true,
      maxRetries: 2,
      baseTimeoutMs: 12_000,
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Places failed (${res.status}): ${text.slice(0, 160)}`);
  }

  const data = (await res.json()) as { places?: Array<Record<string, any>> };
  const seeds: RawProspectSeed[] = [];
  for (const p of data.places ?? []) {
    // Closed businesses (CLOSED_PERMANENTLY / CLOSED_TEMPORARILY) are not leads.
    if (isClosedBusinessStatus(p.businessStatus)) continue;
    const website = typeof p.websiteUri === 'string' && p.websiteUri.trim() ? p.websiteUri.trim() : null;
    const domain = normalizeDomain(website);
    if (domain && isAggregatorDomain(domain)) continue;
    seeds.push({
      companyName: String(p.displayName?.text ?? cleanCompanyTitle('', domain)),
      website,
      domain,
      phone:
        (typeof p.internationalPhoneNumber === 'string' && p.internationalPhoneNumber.trim()) ||
        (typeof p.nationalPhoneNumber === 'string' && p.nationalPhoneNumber.trim()) ||
        null,
      address: typeof p.formattedAddress === 'string' && p.formattedAddress.trim() ? p.formattedAddress.trim() : null,
      latitude: typeof p.location?.latitude === 'number' ? p.location.latitude : null,
      longitude: typeof p.location?.longitude === 'number' ? p.location.longitude : null,
      rating: typeof p.rating === 'number' ? p.rating : null,
      reviewCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
      category:
        typeof p.primaryTypeDisplayName?.text === 'string'
          ? p.primaryTypeDisplayName.text.trim()
          : null,
      snippet: null,
      source: 'google_places',
    });
  }
  return seeds;
}

export async function discoverViaFirecrawl(
  apiKey: string,
  query: string,
  location: string | undefined,
  limit: number,
): Promise<RawProspectSeed[]> {
  const q = location?.trim() ? `${query.trim()} ${location.trim()}` : query.trim();
  const res = await resilientFetch(
    'https://api.firecrawl.dev/v1/search',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: q,
        limit: Math.min(20, Math.max(5, limit + 4)),
      }),
    },
    { provider: 'firecrawl', operation: 'search', retryOnPost: true, maxRetries: 2, baseTimeoutMs: 15_000 },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firecrawl Search failed (${res.status}): ${text.slice(0, 160)}`);
  }

  const body = (await res.json()) as { data?: Array<Record<string, unknown>> };
  const seeds: RawProspectSeed[] = [];
  for (const item of body.data ?? []) {
    const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
    const domain = normalizeDomain(rawUrl);
    if (!domain || isAggregatorDomain(domain)) continue;
    seeds.push({
      companyName: cleanCompanyTitle(String(item.title ?? ''), domain),
      website: rawUrl.startsWith('http') ? `https://${domain}` : null,
      domain,
      phone: null,
      address: location?.trim() || null,
      latitude: null,
      longitude: null,
      rating: null,
      reviewCount: null,
      category: null,
      snippet: typeof item.description === 'string' ? item.description.trim().slice(0, 500) : null,
      source: 'firecrawl',
    });
  }
  return seeds;
}

export async function scrapeViaFirecrawl(
  apiKey: string,
  url: string,
): Promise<{ html: string; markdown: string; loadMs: number } | null> {
  const start = Date.now();
  try {
    const res = await resilientFetch(
      'https://api.firecrawl.dev/v1/scrape',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url,
          formats: ['html', 'markdown'],
          timeout: 12_000,
        }),
      },
      { provider: 'firecrawl', operation: 'scrape', retryOnPost: true, maxRetries: 1, baseTimeoutMs: 15_000 },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      data?: { html?: unknown; markdown?: unknown };
    };
    const html = typeof body.data?.html === 'string' ? body.data.html.slice(0, 350_000) : '';
    const markdown = typeof body.data?.markdown === 'string' ? body.data.markdown : '';
    if (!html && !markdown) return null;
    return { html, markdown, loadMs: Date.now() - start };
  } catch {
    return null;
  }
}

export type HunterEmail = {
  value?: string;
  first_name?: string;
  last_name?: string;
  position?: string;
  /** 0-100 */
  confidence?: number;
  verification?: { status?: string | null } | null;
};

const HUNTER_MIN_CONFIDENCE = 50;

/**
 * First Hunter email we can trust: it must look like an address, must not be
 * marked invalid/disposable, and its confidence (when given) must be >= 50.
 * Fields Hunter omits do not disqualify an address.
 */
export function pickHunterEmail(emails: HunterEmail[] | undefined): HunterEmail | null {
  for (const e of emails ?? []) {
    if (typeof e.value !== 'string' || !e.value.includes('@')) continue;
    const status = e.verification?.status?.toLowerCase();
    if (status === 'invalid' || status === 'disposable') continue;
    if (typeof e.confidence === 'number' && e.confidence < HUNTER_MIN_CONFIDENCE) continue;
    return e;
  }
  return null;
}

export async function findEmailViaHunter(
  apiKey: string,
  domain: string,
): Promise<{ email: string; fullName: string | null; position: string | null } | null> {
  try {
    const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&limit=3&api_key=${encodeURIComponent(apiKey)}`;
    const res = await resilientFetch(
      url,
      {},
      { provider: 'hunter', operation: 'domain-search', maxRetries: 1, baseTimeoutMs: 8_000 },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { emails?: HunterEmail[] } };
    const top = pickHunterEmail(json.data?.emails);
    if (!top?.value) return null;
    const fullName = [top.first_name, top.last_name].filter(Boolean).join(' ').trim() || null;
    return {
      email: top.value.trim().toLowerCase(),
      fullName,
      position: top.position?.trim() || null,
    };
  } catch {
    return null;
  }
}

export function dedupeProspectSeeds(
  seeds: RawProspectSeed[],
  limit: number,
): RawProspectSeed[] {
  const byKey = new Map<string, RawProspectSeed>();
  for (const seed of seeds) {
    const key =
      seed.domain?.toLowerCase() ||
      seed.companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!key) continue;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...seed });
      continue;
    }
    byKey.set(key, {
      ...existing,
      website: existing.website ?? seed.website,
      domain: existing.domain ?? seed.domain,
      phone: existing.phone ?? seed.phone,
      address: existing.address ?? seed.address,
      latitude: existing.latitude ?? seed.latitude,
      longitude: existing.longitude ?? seed.longitude,
      rating: existing.rating ?? seed.rating,
      reviewCount: existing.reviewCount ?? seed.reviewCount,
      category: existing.category ?? seed.category,
      snippet: existing.snippet ?? seed.snippet,
    });
  }
  return Array.from(byKey.values()).slice(0, limit);
}
