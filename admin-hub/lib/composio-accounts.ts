import { getComposio, COMPOSIO_TOOLKIT_MAP } from '@/lib/composio';

/**
 * Server-side: fetch connected accounts from Composio and build a lookup
 * of admin-hub slugs → Composio account info. Used by the integrations page
 * to show "Connected via Composio" status on cards.
 */

export type ComposioAccountInfo = {
  id: string;
  toolkitSlug: string;
  status: string;
};

/**
 * Returns a map of admin-hub slug → ComposioAccountInfo for all ACTIVE
 * Composio connections. Non-ACTIVE accounts are excluded.
 */
export async function composioConnectedSlugs(): Promise<Map<string, ComposioAccountInfo>> {
  const out = new Map<string, ComposioAccountInfo>();
  const composio = getComposio();
  if (!composio) return out;

  // Reverse map: Composio toolkit slug → admin-hub slug
  const reverseMap = new Map<string, string>();
  for (const [hubSlug, composioSlug] of Object.entries(COMPOSIO_TOOLKIT_MAP)) {
    reverseMap.set(composioSlug, hubSlug);
  }

  try {
    const result = await composio.connectedAccounts.list();
    const items = result.items ?? [];
    for (const acct of items) {
      const toolkit = (acct as Record<string, unknown>).toolkit as Record<string, unknown> | undefined;
      const toolkitSlug = (toolkit?.slug ?? (acct as Record<string, unknown>).toolkitSlug ?? (acct as Record<string, unknown>).appName) as string | undefined;
      const status = (acct as Record<string, unknown>).status as string | undefined;
      if (!toolkitSlug || status !== 'ACTIVE') continue;

      const hubSlug = reverseMap.get(toolkitSlug);
      if (hubSlug) {
        out.set(hubSlug, {
          id: ((acct as Record<string, unknown>).id ?? (acct as Record<string, unknown>).nanoid) as string,
          toolkitSlug,
          status: status ?? 'unknown',
        });
      }
    }
  } catch (err) {
    // Composio down or key invalid — degrade gracefully, cards just won't
    // show "connected via Composio" status.
    console.error('[composio] Failed to fetch connected accounts:', err instanceof Error ? err.message : err);
  }

  return out;
}
