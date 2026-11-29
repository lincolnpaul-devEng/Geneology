import { saveEphemeralMedia } from '@/lib/creative-engine/ephemeral-store';
import { readEnvLocal } from '@/lib/creds';
import { randomUUID } from 'node:crypto';

/**
 * Cloudflare Workers AI Client for Ad Image Generation
 *
 * Uses FLUX.1 Schnell and Stable Diffusion XL via Cloudflare Workers AI
 * with CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
 * Generated images are stored strictly in 1-hour ephemeral local storage.
 */

export const CLOUDFLARE_IMAGE_MODELS = [
  '@cf/black-forest-labs/flux-1-schnell',
] as const;

export type CloudflareImageModel = (typeof CLOUDFLARE_IMAGE_MODELS)[number];

export function getCloudflareCredentials(): { accountId: string; apiToken: string } | null {
  let env: Record<string, string> = {};
  try {
    env = readEnvLocal();
  } catch {
    env = {};
  }
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID || null;
  const apiToken =
    process.env.CLOUDFLARE_API_TOKEN ||
    env.CLOUDFLARE_API_TOKEN ||
    process.env.CLOUDFLARE_API_KEY ||
    env.CLOUDFLARE_API_KEY ||
    null;
  if (!accountId || !apiToken) return null;
  return { accountId, apiToken };
}

export function isCloudflareAiConfigured(): boolean {
  return Boolean(getCloudflareCredentials());
}

export interface GenerateImageOptions {
  prompt: string;
  model?: string;
  aspectRatio?: '1:1' | '16:9' | '9:16';
  steps?: number;
  seed?: number;
}

export async function generateCloudflareImage(options: GenerateImageOptions): Promise<{
  assetId: string;
  filePath: string;
  mimeType: string;
  model: string;
  prompt: string;
  dataUrl?: string;
}> {
  const creds = getCloudflareCredentials();
  if (!creds) {
    throw new Error(
      'Cloudflare AI not configured — set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in environment'
    );
  }

  const model = options.model && options.model.startsWith('@cf/')
    ? options.model
    : '@cf/black-forest-labs/flux-1-schnell';

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${creds.accountId}/ai/run/${model}`;

  // Cloudflare Workers AI schema for flux-1-schnell strictly disallows width and height.
  // Accepted parameters: prompt (string), steps (integer 4..8), seed (integer).
  const payload: Record<string, any> = {
    prompt: options.prompt.trim().slice(0, 2048),
    steps: Math.min(8, Math.max(4, options.steps || 4)),
  };
  if (options.seed != null) payload.seed = options.seed;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(`Cloudflare AI image generation failed (HTTP ${res.status}): ${errorText.slice(0, 300)}`);
  }

  const contentType = res.headers.get('content-type') || '';
  let imageBuffer: Buffer;
  let extension = 'png';
  let mimeType = 'image/png';

  if (contentType.includes('application/json')) {
    const json = (await res.json()) as any;
    if (!json?.success && json?.errors?.length) {
      throw new Error(`Cloudflare AI error: ${json.errors[0]?.message || 'Unknown generation error'}`);
    }
    const b64 = json?.result?.image;
    if (!b64 || typeof b64 !== 'string') {
      throw new Error('Cloudflare AI response missing image data');
    }
    imageBuffer = Buffer.from(b64, 'base64');
  } else {
    // Direct binary image stream
    const arrayBuffer = await res.arrayBuffer();
    imageBuffer = Buffer.from(arrayBuffer);
  }

  // Sniff magic bytes for accurate image mime-type & extension
  if (imageBuffer.length >= 2 && imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8) {
    extension = 'jpg';
    mimeType = 'image/jpeg';
  } else if (imageBuffer.length >= 4 && imageBuffer[0] === 0x89 && imageBuffer[1] === 0x50) {
    extension = 'png';
    mimeType = 'image/png';
  } else if (contentType.includes('jpeg') || contentType.includes('jpg')) {
    extension = 'jpg';
    mimeType = 'image/jpeg';
  } else if (contentType.includes('webp')) {
    extension = 'webp';
    mimeType = 'image/webp';
  }

  // Save to 1-hour ephemeral local storage
  const assetId = `cf-img-${randomUUID().slice(0, 8)}`;
  const meta = saveEphemeralMedia({
    assetId,
    buffer: imageBuffer,
    extension,
    kind: 'image',
    mimeType,
  });

  const dataUrl = `data:${meta.mimeType};base64,${imageBuffer.toString('base64')}`;

  return {
    assetId: meta.assetId,
    filePath: meta.filePath,
    mimeType: meta.mimeType,
    model,
    prompt: options.prompt,
    dataUrl,
  };
}
