import { getComposio, COMPOSIO_TOOLKIT_MAP } from '@/lib/composio';
import { refreshSettingsCache } from '@/lib/creds';
import { deleteSetting, getSettingsWithPrefix, setSetting } from '@/lib/settings-store';
import { CONNECTORS_SWR_PREFIX, invalidateSwr } from '@/lib/swr';

/**
 * Server-side: sync active connected accounts from Composio and mirror them in
 * `founderos.settings` (`composio:<hubSlug>`) so OAuth connections survive redirects,
 * cold starts, and serverless instance switches cleanly.
 */

export type ComposioAccountInfo = {
  id: string;
  toolkitSlug: string;
  status: string;
};

export type SyncComposioOptions = {
  connectedSlug?: string;
  connectedAccountId?: string;
  fresh?: boolean;
};

const COMPOSIO_SETTING_PREFIX = 'composio:';

function reverseToolkitMap(): Map<string, string> {
  const reverseMap = new Map<string, string>();
  for (const [hubSlug, composioSlug] of Object.entries(COMPOSIO_TOOLKIT_MAP)) {
    // Prefer canonical slug names without hyphens (e.g. "googlecalendar" over "google-calendar")
    const existing = reverseMap.get(composioSlug);
    if (!existing || (existing.includes('-') && !hubSlug.includes('-'))) {
      reverseMap.set(composioSlug, hubSlug);
    }
  }
  return reverseMap;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parsePersistedAccounts(rows: Record<string, string>): Map<string, ComposioAccountInfo> {
  const out = new Map<string, ComposioAccountInfo>();
  for (const [key, raw] of Object.entries(rows)) {
    if (!key.startsWith(COMPOSIO_SETTING_PREFIX)) continue;
    const hubSlug = key.slice(COMPOSIO_SETTING_PREFIX.length).trim();
    if (!hubSlug) continue;
    try {
      const parsed = JSON.parse(raw) as Partial<ComposioAccountInfo>;
      if (parsed.id && parsed.toolkitSlug && parsed.status === 'ACTIVE') {
        out.set(hubSlug, {
          id: parsed.id,
          toolkitSlug: parsed.toolkitSlug,
          status: 'ACTIVE',
        });
      }
    } catch {
      // ignore malformed row
    }
  }
  return out;
}

function extractAccountFields(acct: Record<string, unknown>): {
  id: string;
  toolkitSlug?: string;
  status?: string;
} {
  const toolkit = acct.toolkit as Record<string, unknown> | undefined;
  const toolkitSlug = (toolkit?.slug ?? acct.toolkitSlug ?? acct.appName) as string | undefined;
  const status = acct.status as string | undefined;
  const id = String(acct.id ?? acct.nanoid ?? '');
  return { id, toolkitSlug, status };
}

export async function syncComposioConnections(
  opts: SyncComposioOptions = {},
): Promise<Map<string, ComposioAccountInfo>> {
  await refreshSettingsCache(Boolean(opts.fresh)).catch(() => {});

  const persistedRows = await getSettingsWithPrefix(COMPOSIO_SETTING_PREFIX).catch(() => ({}));
  const persistedMap = parsePersistedAccounts(persistedRows);

  const composio = getComposio();
  if (!composio) return persistedMap;

  const reverseMap = reverseToolkitMap();
  const out = new Map<string, ComposioAccountInfo>();

  const collectActive = (items: unknown[]) => {
    for (const raw of items) {
      const { id, toolkitSlug, status } = extractAccountFields(raw as Record<string, unknown>);
      if (!id || !toolkitSlug || status !== 'ACTIVE') continue;
      const hubSlug = reverseMap.get(toolkitSlug);
      if (hubSlug && !out.has(hubSlug)) {
        out.set(hubSlug, { id, toolkitSlug, status: 'ACTIVE' });
      }
    }
  };

  try {
    const result = await composio.connectedAccounts.list();
    collectActive(result.items ?? []);

    // Wait briefly if an OAuth callback just returned with a connectedAccountId still settling.
    if (opts.connectedAccountId && (!opts.connectedSlug || !out.has(opts.connectedSlug))) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const acct = await composio.connectedAccounts.get(opts.connectedAccountId).catch(() => null);
        if (acct) {
          const { id, toolkitSlug, status } = extractAccountFields(acct as unknown as Record<string, unknown>);
          if (id && toolkitSlug && status === 'ACTIVE') {
            const hubSlug = opts.connectedSlug || reverseMap.get(toolkitSlug);
            if (hubSlug) {
              out.set(hubSlug, { id, toolkitSlug, status: 'ACTIVE' });
              break;
            }
          }
          if (status !== 'INITIATED' && status !== 'PENDING') break;
        }
        await sleep(750);
      }
    }

    // Fallback quick retry when OAuth redirected with ?connected=<slug> without connectedAccountId.
    if (opts.connectedSlug && !out.has(opts.connectedSlug)) {
      await sleep(800);
      const retry = await composio.connectedAccounts.list({ userIds: ['tedora-admin'] }).catch(() => null);
      if (retry?.items) collectActive(retry.items);
    }

    // Persist active connections & clean up stale Composio entries in founderos.settings.
    let changed = false;
    const writes: Promise<boolean>[] = [];

    for (const [hubSlug, info] of out.entries()) {
      const prev = persistedMap.get(hubSlug);
      if (!prev || prev.id !== info.id || prev.toolkitSlug !== info.toolkitSlug) {
        changed = true;
        writes.push(
          setSetting(
            `${COMPOSIO_SETTING_PREFIX}${hubSlug}`,
            JSON.stringify({ ...info, updatedAt: new Date().toISOString() }),
          ),
        );
      }
    }

    for (const oldSlug of persistedMap.keys()) {
      if (!out.has(oldSlug)) {
        changed = true;
        writes.push(deleteSetting(`${COMPOSIO_SETTING_PREFIX}${oldSlug}`));
      }
    }

    if (writes.length > 0) {
      await Promise.all(writes).catch(() => {});
    }
    if (changed) {
      invalidateSwr(CONNECTORS_SWR_PREFIX);
    }

    return out;
  } catch (err) {
    console.error('[composio] Failed to fetch connected accounts:', err instanceof Error ? err.message : err);
    return persistedMap;
  }
}

/**
 * Returns a map of admin-hub slug -> ComposioAccountInfo for all ACTIVE
 * Composio connections, backed by durable persistence in founderos.settings.
 */
export async function composioConnectedSlugs(
  opts?: SyncComposioOptions,
): Promise<Map<string, ComposioAccountInfo>> {
  return syncComposioConnections(opts);
}
