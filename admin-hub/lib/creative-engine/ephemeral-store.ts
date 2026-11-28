import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * 1-Hour Ephemeral Storage Manager
 *
 * Privacy requirement: Videos and images are NOT stored in the cloud.
 * They are saved locally in temporary ephemeral storage for exactly 1 hour
 * (3600 seconds) so the user can download them to their local machine.
 * After 1 hour, files are permanently purged.
 */

const ONE_HOUR_MS = 60 * 60 * 1000;
export const EPHEMERAL_DIR = path.join('/tmp', 'founderos-ephemeral');

export function getEphemeralDir(): string {
  const dir = EPHEMERAL_DIR;
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {}
  }
  return dir;
}

export interface EphemeralMeta {
  assetId: string;
  kind: 'video' | 'image' | 'audio';
  filename: string;
  filePath: string;
  mimeType: string;
  createdAt: number;
  expiresAt: number;
  sizeBytes?: number;
  downloadUrl?: string;
}

const META_FILE = () => path.join(getEphemeralDir(), 'registry.json');

function readRegistry(): Record<string, EphemeralMeta> {
  try {
    const f = META_FILE();
    if (!fs.existsSync(f)) return {};
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return {};
  }
}

function writeRegistry(reg: Record<string, EphemeralMeta>): void {
  try {
    fs.writeFileSync(META_FILE(), JSON.stringify(reg, null, 2), 'utf8');
  } catch {}
}

/** Sweeps files that have exceeded the 1-hour retention window. */
export function sweepExpiredEphemeralMedia(): number {
  const reg = readRegistry();
  const now = Date.now();
  let purged = 0;
  const updated: Record<string, EphemeralMeta> = {};

  for (const [id, meta] of Object.entries(reg)) {
    if (now > meta.expiresAt) {
      try {
        if (fs.existsSync(meta.filePath)) fs.unlinkSync(meta.filePath);
      } catch {}
      purged += 1;
    } else {
      updated[id] = meta;
    }
  }

  // Also sweep untracked files older than 1 hour in the directory
  try {
    const dir = getEphemeralDir();
    const files = fs.readdirSync(dir);
    for (const file of files) {
      if (file === 'registry.json') continue;
      const full = path.join(dir, file);
      try {
        const stats = fs.statSync(full);
        if (now - stats.mtimeMs > ONE_HOUR_MS) {
          fs.unlinkSync(full);
          purged += 1;
        }
      } catch {}
    }
  } catch {}

  writeRegistry(updated);
  return purged;
}

export function saveEphemeralMedia(params: {
  assetId?: string;
  buffer: Buffer | Uint8Array;
  extension: string;
  kind: 'video' | 'image' | 'audio';
  mimeType?: string;
  model?: string;
}): EphemeralMeta & { downloadUrl: string; sizeBytes: number } {
  sweepExpiredEphemeralMedia();

  const id = params.assetId || randomUUID();
  const dir = getEphemeralDir();
  const filename = `${id}.${params.extension}`;
  const filePath = path.join(dir, filename);
  const buf = Buffer.from(params.buffer);
  fs.writeFileSync(filePath, buf);

  const now = Date.now();
  const defaultMime =
    params.kind === 'video'
      ? 'video/mp4'
      : params.kind === 'image'
      ? 'image/png'
      : 'audio/mpeg';

  const downloadUrl = `/api/creative-engine/download/${id}`;
  const meta: EphemeralMeta = {
    assetId: id,
    kind: params.kind,
    filename,
    filePath,
    mimeType: params.mimeType || defaultMime,
    createdAt: now,
    expiresAt: now + ONE_HOUR_MS,
    sizeBytes: buf.length,
    downloadUrl,
  };

  const reg = readRegistry();
  reg[id] = meta;
  writeRegistry(reg);

  return { ...meta, downloadUrl, sizeBytes: buf.length };
}

export function getEphemeralMedia(assetId: string): (EphemeralMeta & { remainingSec: number; buffer: Buffer }) | null {
  sweepExpiredEphemeralMedia();

  const reg = readRegistry();
  const meta = reg[assetId];
  if (!meta) {
    // Check if file exists by convention
    const dir = getEphemeralDir();
    for (const ext of ['mp4', 'png', 'jpg', 'webp']) {
      const p = path.join(dir, `${assetId}.${ext}`);
      if (fs.existsSync(p)) {
        const stats = fs.statSync(p);
        const now = Date.now();
        const age = now - stats.mtimeMs;
        if (age <= ONE_HOUR_MS) {
          const kind = ext === 'mp4' ? 'video' : 'image';
          const buf = fs.readFileSync(p);
          return {
            assetId,
            kind,
            filename: `${assetId}.${ext}`,
            filePath: p,
            mimeType: kind === 'video' ? 'video/mp4' : `image/${ext}`,
            createdAt: stats.mtimeMs,
            expiresAt: stats.mtimeMs + ONE_HOUR_MS,
            remainingSec: Math.max(0, Math.round((ONE_HOUR_MS - age) / 1000)),
            buffer: buf,
          };
        }
      }
    }
    return null;
  }

  const now = Date.now();
  if (now > meta.expiresAt) {
    try {
      if (fs.existsSync(meta.filePath)) fs.unlinkSync(meta.filePath);
    } catch {}
    delete reg[assetId];
    writeRegistry(reg);
    return null;
  }

  if (!fs.existsSync(meta.filePath)) return null;
  const buffer = fs.readFileSync(meta.filePath);

  return {
    ...meta,
    remainingSec: Math.max(0, Math.round((meta.expiresAt - now) / 1000)),
    buffer,
  };
}
