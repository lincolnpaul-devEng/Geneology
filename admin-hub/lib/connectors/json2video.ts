import { getJson2VideoApiKey } from '@/lib/creative-engine/json2video';
import type { ConnectorStatus } from '@/lib/connectors/types';

export async function json2videoStatus(): Promise<ConnectorStatus> {
  const apiKey = getJson2VideoApiKey();
  if (!apiKey) {
    return {
      id: 'json2video',
      name: 'JSON2Video (Motion Console)',
      kind: 'creative',
      state: 'not_configured',
      detail: 'JSONTOVI_API_KEY not found in environment.',
    };
  }

  return {
    id: 'json2video',
    name: 'JSON2Video (Motion Console)',
    kind: 'creative',
    state: 'connected',
    detail: 'JSON2Video API key active · Motion console video generation enabled',
    meta: { apiKeyMasked: `••••${apiKey.slice(-4)}` },
  };
}
