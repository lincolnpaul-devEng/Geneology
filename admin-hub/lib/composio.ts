import { Composio } from '@composio/core';
import { refreshSettingsCache, resolveCred } from '@/lib/creds';
import { COMPOSIO_TOOLKIT_MAP, composioToolkitFor } from './composio-shared';
export { COMPOSIO_TOOLKIT_MAP, composioToolkitFor };

/**
 * Singleton Composio client. Returns null when the API key is not configured,
 * so callers can degrade gracefully (the connections board still works for
 * key-pasted integrations, it just cannot run OAuth flows through Composio).
 */
let _client: Composio | null = null;
let _cachedKey: string | null = null;

export function getComposio(): Composio | null {
  const key = resolveCred('COMPOSIO_API_KEY', []) || process.env.COMPOSIO_API_KEY;
  if (!key) return null;
  if (!_client || _cachedKey !== key) {
    _cachedKey = key;
    _client = new Composio({ apiKey: key });
  }
  return _client;
}



/**
 * Find the active connected account for a toolkit and user (if any).
 */
export async function getActiveComposioAccount(
  toolkitSlug: string,
  userId = 'tedora-admin',
) {
  let composio = getComposio();
  if (!composio) {
    await refreshSettingsCache().catch(() => {});
    composio = getComposio();
  }
  if (!composio) return null;

  try {
    const list = await composio.connectedAccounts.list({ userIds: [userId] });
    const items = list.items ?? [];
    for (const item of items) {
      const itk = (item as any).toolkit?.slug ?? (item as any).toolkitSlug ?? (item as any).appName;
      if (itk === toolkitSlug && item.status === 'ACTIVE') {
        const full = await composio.connectedAccounts.get(item.id);
        return full;
      }
    }
    return null;
  } catch (err) {
    console.warn(`[composio] failed to get active account for ${toolkitSlug}:`, err);
    return null;
  }
}

/**
 * Retrieve access token for an active Composio connection if available.
 */
export async function getComposioAccessToken(
  toolkitSlug: string,
  userId = 'tedora-admin',
): Promise<string | null> {
  const account = await getActiveComposioAccount(toolkitSlug, userId);
  if (!account) return null;

  const data = (account as any).data || (account as any).params || (account as any).state?.val;
  if (data && typeof data.access_token === 'string') {
    return data.access_token;
  }
  return null;
}

/**
 * Execute an upstream REST call through Composio's proxy.
 */
export async function composioProxyCall(opts: {
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  toolkitSlug: string;
  connectedAccountId?: string;
  userId?: string;
  parameters?: Array<{ in: 'header' | 'query'; name: string; value: string }>;
  body?: Record<string, unknown>;
}) {
  const composio = getComposio();
  if (!composio) throw new Error('Composio not configured');

  return composio.tools.proxyExecute({
    endpoint: opts.endpoint,
    method: opts.method,
    connectedAccountId: opts.connectedAccountId,
    userId: opts.userId ?? 'tedora-admin',
    parameters: opts.parameters,
    body: opts.body,
  });
}
