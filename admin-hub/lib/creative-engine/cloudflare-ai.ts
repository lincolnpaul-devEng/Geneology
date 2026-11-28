import { saveEphemeralMedia } from '@/lib/creative-engine/ephemeral-store';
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
  '@cf/stabilityai/stable-diffusion-xl-base-1.0',
  '@cf/bytedance/stable-diffusion-xl-lightning',
] as const;

export type CloudflareImageModel = (typeof CLOUDFLARE_IMAGE_MODELS)[number];

export function getCloudflareCredentials(): { accountId: string; apiToken: string } | null {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || null;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN || null;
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

  // Dimension mapping based on aspect ratio
  let width = 1024;
  let height = 1024;
  if (options.aspectRatio === '16:9') {
    width = 1344;
    height = 768;
  } else if (options.aspectRatio === '9:16') {
    width = 768;
    height = 1344;
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${creds.accountId}/ai/run/${model}`;

  const payload: Record<string, any> = {
    prompt: options.prompt.trim().slice(0, 2048),
    steps: options.steps || 4,
    width,
    height,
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
    if (contentType.includes('jpeg') || contentType.includes('jpg')) {
      extension = 'jpg';
      mimeType = 'image/jpeg';
    } else if (contentType.includes('webp')) {
      extension = 'webp';
      mimeType = 'image/webp';
    }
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

  return {
    assetId: meta.assetId,
    filePath: meta.filePath,
    mimeType: meta.mimeType,
    model,
    prompt: options.prompt,
  };
}
