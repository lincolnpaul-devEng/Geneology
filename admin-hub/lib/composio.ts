import { Composio } from '@composio/core';
import { refreshSettingsCache, resolveCred } from '@/lib/creds';
import { classifyHttpFailure, fullJitterBackoff } from '@/lib/net/math';
import { recordApiUsage } from '@/lib/net/usage-ledger';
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

  const isGet = opts.method === 'GET';
  const maxRetries = isGet ? 2 : 0;
  const operation = `${opts.toolkitSlug}:${opts.method}`;
  const t0 = Date.now();
  let attempts = 0;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    attempts += 1;
    try {
      const result = await composio.tools.proxyExecute({
        endpoint: opts.endpoint,
        method: opts.method,
        connectedAccountId: opts.connectedAccountId,
        userId: opts.userId ?? 'tedora-admin',
        parameters: opts.parameters,
        body: opts.body,
      });
      recordApiUsage({
        provider: 'composio',
        operation,
        statusCode: 200,
        ok: true,
        latencyMs: Date.now() - t0,
        attempts,
      });
      return result;
    } catch (err) {
      const classified = classifyHttpFailure(null, err);
      if (!isGet || !classified.retryable || attempt >= maxRetries) {
        recordApiUsage({
          provider: 'composio',
          operation,
          ok: false,
          errorClass: classified.errorClass,
          latencyMs: Date.now() - t0,
          attempts,
        });
        throw err;
      }
      await new Promise<void>((r) => setTimeout(r, fullJitterBackoff(attempt, 350, 4_000)));
    }
  }
  throw new Error(`Composio proxy call failed (${operation})`);
}
