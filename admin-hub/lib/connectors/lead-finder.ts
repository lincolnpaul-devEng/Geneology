import { CRED_FILES, refreshSettingsCache, resolveCred } from '@/lib/creds';
import { getSql, pgConfigured } from '@/lib/db/pg';
import { getSetting } from '@/lib/settings-store';
import type { ConnectorStatus } from '@/lib/connectors/types';

/**
 * Lead Finder & Enrichment connector credential resolution.
 *
 * Checks .env.local / process.env, founderos.settings (/integrations),
 * ~/.config/legacyai/agents.env, and Supabase Vault (vault.decrypted_secrets).
 */
async function resolveVaultSecret(name: string): Promise<string | undefined> {
  if (!pgConfigured()) return undefined;
  try {
    const rows = await getSql()`
      SELECT decrypted_secret AS val
      FROM vault.decrypted_secrets
      WHERE name = ${name}
      LIMIT 1
    `;
    const val = rows[0]?.val;
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
  } catch {
    return undefined;
  }
}

async function resolveKey(names: string[]): Promise<string | undefined> {
  await refreshSettingsCache().catch(() => {});
  for (const name of names) {
    const fromCred = resolveCred(name, [CRED_FILES.agentsEnv]);
    if (fromCred?.trim()) return fromCred.trim();
  }
  for (const name of names) {
    const fromSetting = await getSetting(name).catch(() => null);
    if (fromSetting?.trim()) return fromSetting.trim();
  }
  for (const name of names) {
    const fromVault = await resolveVaultSecret(name);
    if (fromVault) return fromVault;
  }
  return undefined;
}

export async function resolveSerperApiKey(): Promise<string | undefined> {
  return resolveKey(['SERPER_API_KEY']);
}

export async function resolveFirecrawlApiKey(): Promise<string | undefined> {
  return resolveKey(['FIRECRAWL_API_KEY']);
}

export async function resolveExaApiKey(): Promise<string | undefined> {
  return resolveKey(['EXA_API_KEY']);
}

export async function resolveGooglePlacesApiKey(): Promise<string | undefined> {
  return resolveKey(['GOOGLE_PLACES_API_KEY', 'GOOGLE_MAPS_API_KEY']);
}

export async function resolveHunterApiKey(): Promise<string | undefined> {
  return resolveKey(['HUNTER_API_KEY']);
}

export type LeadFinderProviderSummary = {
  firecrawl: boolean;
  serper: boolean;
  exa: boolean;
  googlePlaces: boolean;
  hunter: boolean;
  anyDiscoveryConfigured: boolean;
};

export async function getLeadFinderProviderSummary(): Promise<LeadFinderProviderSummary> {
  const [firecrawlKey, serperKey, exaKey, googlePlacesKey, hunterKey] = await Promise.all([
    resolveFirecrawlApiKey(),
    resolveSerperApiKey(),
    resolveExaApiKey(),
    resolveGooglePlacesApiKey(),
    resolveHunterApiKey(),
  ]);
  const firecrawl = Boolean(firecrawlKey);
  const serper = Boolean(serperKey);
  const exa = Boolean(exaKey);
  const googlePlaces = Boolean(googlePlacesKey);
  const hunter = Boolean(hunterKey);
  return {
    firecrawl,
    serper,
    exa,
    googlePlaces,
    hunter,
    anyDiscoveryConfigured: firecrawl || serper || exa || googlePlaces,
  };
}

export async function firecrawlStatus(): Promise<ConnectorStatus> {
  const key = await resolveFirecrawlApiKey();
  if (!key) {
    return {
      id: 'firecrawl',
      name: 'Firecrawl (Web Search & Scrape)',
      kind: 'crm',
      state: 'not_configured',
      detail: 'FIRECRAWL_API_KEY not set — used for web discovery & JS-rendered page auditing.',
      configHref: '/integrations',
    };
  }
  return {
    id: 'firecrawl',
    name: 'Firecrawl (Web Search & Scrape)',
    kind: 'crm',
    state: 'connected',
    detail: 'Firecrawl API key active for web discovery & deep site auditing.',
    configHref: '/clients',
    meta: { keyMasked: `••••${key.slice(-4)}` },
  };
}

export async function serperStatus(): Promise<ConnectorStatus> {
  const key = await resolveSerperApiKey();
  if (!key) {
    return {
      id: 'serper',
      name: 'Serper (Google Search & Maps)',
      kind: 'crm',
      state: 'not_configured',
      detail: 'SERPER_API_KEY not set — free tier gives 2,500 Google Search & Places queries.',
      configHref: '/integrations',
    };
  }
  return {
    id: 'serper',
    name: 'Serper (Google Search & Maps)',
    kind: 'crm',
    state: 'connected',
    detail: 'Serper API key configured for live Google Search & Places discovery.',
    configHref: '/clients',
    meta: { keyMasked: `••••${key.slice(-4)}` },
  };
}

export async function exaStatus(): Promise<ConnectorStatus> {
  const key = await resolveExaApiKey();
  if (!key) {
    return {
      id: 'exa',
      name: 'Exa.ai (Neural & Lookalike Search)',
      kind: 'crm',
      state: 'not_configured',
      detail: 'EXA_API_KEY not set — free tier includes neural company search & /findSimilar.',
      configHref: '/integrations',
    };
  }
  return {
    id: 'exa',
    name: 'Exa.ai (Neural & Lookalike Search)',
    kind: 'crm',
    state: 'connected',
    detail: 'Exa API key configured for neural ICP & client lookalike discovery.',
    configHref: '/clients',
    meta: { keyMasked: `••••${key.slice(-4)}` },
  };
}

export async function googlePlacesStatus(): Promise<ConnectorStatus> {
  const key = await resolveGooglePlacesApiKey();
  if (!key) {
    return {
      id: 'google-places',
      name: 'Google Places API (New)',
      kind: 'crm',
      state: 'not_configured',
      detail: 'GOOGLE_PLACES_API_KEY not set — Google Cloud provides free monthly Places usage.',
      configHref: '/integrations',
    };
  }
  return {
    id: 'google-places',
    name: 'Google Places API (New)',
    kind: 'crm',
    state: 'connected',
    detail: 'Google Places API key configured for verified local business & phone discovery.',
    configHref: '/clients',
    meta: { keyMasked: `••••${key.slice(-4)}` },
  };
}

export async function hunterStatus(): Promise<ConnectorStatus> {
  const key = await resolveHunterApiKey();
  if (!key) {
    return {
      id: 'hunter',
      name: 'Hunter.io (Optional Email Fallback)',
      kind: 'crm',
      state: 'not_configured',
      detail: 'HUNTER_API_KEY not set — optional free fallback when direct site extraction finds no email.',
      configHref: '/integrations',
    };
  }
  return {
    id: 'hunter',
    name: 'Hunter.io (Optional Email Fallback)',
    kind: 'crm',
    state: 'connected',
    detail: 'Hunter API key configured as fallback email finder.',
    configHref: '/clients',
    meta: { keyMasked: `••••${key.slice(-4)}` },
  };
}
