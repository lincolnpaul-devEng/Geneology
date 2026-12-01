import net from 'node:net';
import Browserbase from '@browserbasehq/sdk';
import { browserbase, type Stagehand, type StagehandBrowser } from '@browserbasehq/stagehand';
import {
  resolveBrowserbaseApiKey,
  resolveBrowserbaseProjectId,
} from '@/lib/connectors/browserbase';
import type { DataStore } from '@/lib/data-store';

export const VIEWPORT = { width: 1024, height: 1100 };

export class ShoppingAgentError extends Error {}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const norm = ip.toLowerCase();
  if (norm === '::1' || norm === '::') return true;
  if (norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) return true;
  if (norm.startsWith('::ffff:')) {
    const v4 = norm.slice(7);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
  }
  return false;
}

/**
 * Validate any URL before instructing Browserbase to navigate to it.
 * Allows only public HTTPS URLs; blocks localhost, private networks, metadata IPs,
 * and non-HTTPS protocols.
 */
export function validatePublicShoppingUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ShoppingAgentError(`Invalid URL: ${rawUrl}`);
  }
  if (parsed.protocol !== 'https:') {
    throw new ShoppingAgentError('Only public HTTPS shopping URLs are allowed.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new ShoppingAgentError(`Blocked internal host: ${host}`);
  }
  const ipKind = net.isIP(host);
  if (ipKind === 4 && isPrivateIpv4(host)) {
    throw new ShoppingAgentError(`Blocked private IPv4 address: ${host}`);
  }
  if (ipKind === 6 && isPrivateIpv6(host)) {
    throw new ShoppingAgentError(`Blocked private IPv6 address: ${host}`);
  }
  return parsed.toString();
}

export function retailerFromUrl(rawUrl: string): string {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('target.')) return 'target';
    if (host.includes('amazon.')) return 'amazon';
    if (host.includes('walmart.')) return 'walmart';
    if (host.includes('bestbuy.')) return 'bestbuy';
    if (host.includes('ebay.')) return 'ebay';
    if (host.includes('etsy.')) return 'etsy';
    if (host.includes('nike.')) return 'nike';
    if (host.includes('ikea.')) return 'ikea';
    return host.split('.')[0] || host;
  } catch {
    return 'store';
  }
}

export function buildStoreSearchTarget(storeInput: string | undefined, query: string): {
  retailer: string;
  label: string;
  searchUrl: string | null;
  homeUrl: string;
} {
  const s = (storeInput ?? 'target').trim().toLowerCase();
  const q = encodeURIComponent(query);

  if (s === 'target' || s.includes('target.com')) {
    return {
      retailer: 'target',
      label: 'Target',
      searchUrl: `https://www.target.com/s?searchTerm=${q}`,
      homeUrl: 'https://www.target.com',
    };
  }
  if (s === 'amazon' || s.includes('amazon.com')) {
    return {
      retailer: 'amazon',
      label: 'Amazon',
      searchUrl: `https://www.amazon.com/s?k=${q}`,
      homeUrl: 'https://www.amazon.com',
    };
  }
  if (s === 'walmart' || s.includes('walmart.com')) {
    return {
      retailer: 'walmart',
      label: 'Walmart',
      searchUrl: `https://www.walmart.com/search?q=${q}`,
      homeUrl: 'https://www.walmart.com',
    };
  }
  if (s === 'bestbuy' || s === 'best buy' || s.includes('bestbuy.com')) {
    return {
      retailer: 'bestbuy',
      label: 'Best Buy',
      searchUrl: `https://www.bestbuy.com/site/searchpage.jsp?st=${q}`,
      homeUrl: 'https://www.bestbuy.com',
    };
  }
  if (s === 'ebay' || s.includes('ebay.com')) {
    return {
      retailer: 'ebay',
      label: 'eBay',
      searchUrl: `https://www.ebay.com/sch/i.html?_nkw=${q}`,
      homeUrl: 'https://www.ebay.com',
    };
  }
  if (s === 'etsy' || s.includes('etsy.com')) {
    return {
      retailer: 'etsy',
      label: 'Etsy',
      searchUrl: `https://www.etsy.com/search?q=${q}`,
      homeUrl: 'https://www.etsy.com',
    };
  }
  if (s === 'nike' || s.includes('nike.com')) {
    return {
      retailer: 'nike',
      label: 'Nike',
      searchUrl: `https://www.nike.com/w?q=${q}`,
      homeUrl: 'https://www.nike.com',
    };
  }
  if (s === 'ikea' || s.includes('ikea.com')) {
    return {
      retailer: 'ikea',
      label: 'IKEA',
      searchUrl: `https://www.ikea.com/us/en/search/?q=${q}`,
      homeUrl: 'https://www.ikea.com',
    };
  }

  // Generic retailer domain (e.g. "apple.com", "https://www.homedepot.com", or "homedepot")
  const domainCandidate = s.startsWith('https://')
    ? s
    : s.includes('.')
      ? `https://${s}`
      : `https://www.${s.replace(/[^a-z0-9-]/g, '')}.com`;
  const validated = validatePublicShoppingUrl(domainCandidate);
  const retailer = retailerFromUrl(validated);
  return {
    retailer,
    label: retailer.charAt(0).toUpperCase() + retailer.slice(1),
    searchUrl: null,
    homeUrl: validated,
  };
}

export async function launchOrConnectBrowser(
  db: DataStore,
  profileId: string,
  runId: string,
): Promise<StagehandBrowser> {
  const apiKey = await resolveBrowserbaseApiKey();
  if (!apiKey) {
    throw new ShoppingAgentError(
      'Missing BROWSERBASE_API_KEY. Add it to Supabase secrets or paste it in Connections (/integrations#browserbase).',
    );
  }
  const projectId = await resolveBrowserbaseProjectId();
  const profile = await db.shopping.ensureProfile(profileId);

  if (profile.browserbaseSessionId) {
    try {
      return await browserbase.connect({
        apiKey,
        sessionId: profile.browserbaseSessionId,
      });
    } catch {
      // Session ended or timed out — launch a fresh one on the same Context below
    }
  }

  const bb = new Browserbase({ apiKey });
  let contextId = profile.browserbaseContextId ?? undefined;
  if (!contextId) {
    const created = await bb.contexts.create(projectId ? { projectId } : undefined);
    contextId = created.id;
    await db.shopping.patchProfile(profileId, { browserbaseContextId: contextId });
  }

  const browser = await browserbase.launch({
    apiKey,
    ...(projectId ? { projectId } : {}),
    keepAlive: true,
    api_timeout: 60 * 60,
    browserSettings: {
      context: { id: contextId, persist: true },
      viewport: VIEWPORT,
      blockAds: true,
      recordSession: false,
      logSession: false,
    },
    userMetadata: { runId },
  });

  const sessionId = browser.sessionId!;
  const debug = await bb.sessions.debug(sessionId);
  await db.shopping.patchProfile(profileId, {
    browserbaseContextId: contextId,
    browserbaseSessionId: sessionId,
    liveViewUrl: `${debug.debuggerFullscreenUrl}&navbar=false`,
  });

  return browser;
}

export async function releaseBrowserbaseSession(sessionId: string): Promise<void> {
  const apiKey = await resolveBrowserbaseApiKey();
  if (!apiKey) return;
  const projectId = await resolveBrowserbaseProjectId();
  await new Browserbase({ apiKey }).sessions
    .update(sessionId, {
      status: 'REQUEST_RELEASE',
      ...(projectId ? { projectId } : {}),
    })
    .catch((err) => {
      console.warn(`[shopping] release of ${sessionId} skipped:`, err instanceof Error ? err.message : err);
    });
}

export async function dismissConsentDialog(stagehand: Stagehand): Promise<void> {
  try {
    const { data: actions } = await stagehand.observe(
      'the Continue shopping, Accept cookies, or Dismiss button on a consent modal or popup',
    );
    if (actions?.[0]) await stagehand.act(actions[0]);
  } catch {
    // No consent dialog present
  }
}
