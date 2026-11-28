import { getCloudflareCredentials } from '@/lib/creative-engine/cloudflare-ai';
import type { ConnectorStatus } from '@/lib/connectors/types';

export async function cloudflareAiStatus(): Promise<ConnectorStatus> {
  const creds = getCloudflareCredentials();
  if (!creds) {
    return {
      id: 'cloudflare-ai',
      name: 'Cloudflare Workers AI',
      kind: 'creative',
      state: 'not_configured',
      detail: 'CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN not found in environment.',
    };
  }

  return {
    id: 'cloudflare-ai',
    name: 'Cloudflare Workers AI',
    kind: 'creative',
    state: 'connected',
    detail: `Cloudflare AI connected · Account ${creds.accountId.slice(0, 6)}•••• · Flux Schnell & SDXL enabled`,
    meta: { accountId: creds.accountId },
  };
}
