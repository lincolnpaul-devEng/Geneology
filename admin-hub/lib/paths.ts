import fs from 'node:fs';
import path from 'node:path';
import { envOf } from './env';

/**
 * One place that decides WHICH data directory the OS reads and writes.
 *
 * Real data lives in data/. Filming data lives in demo-data/. Nothing ever
 * writes fabricated rows into data/ — filming flips the directory, it does not
 * seed over the top of the real stores. That is the whole safety property here:
 * you cannot lose real financial history by toggling a switch in the UI.
 *
 * Resolution order:
 *   1. LEGACYAI_DATA_DIR — explicit override (the retired GLADOS_DATA_DIR
 *      spelling is still read). The mac mini pins this so the always-on
 *      instance can never be talked into filming mode.
 *   2. DEMO_MODE=1 / DEMO_MODE=0 — forces filming on or off for this process.
 *   3. .glados-mode — written by the Settings toggle. Read per call (cached for
 *      a second) so flipping it takes effect without restarting the server.
 *   4. no choice made yet — LEGACYAI_DEFAULT_MODE, 'demo' unless set: a fresh
 *      LegacyAI clone opens on the demo company (lib/demo/store.ts) until
 *      Settings switches it to real data, which writes 'real' to .glados-mode.
 */

const REAL_DIR = 'data';
const FILMING_DIR = 'demo-data';

/** True when executing inside a serverless / read-only filesystem environment (Vercel, AWS Lambda, /var/task). */
export function isServerless(): boolean {
  return Boolean(
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT ||
    (typeof process.cwd === 'function' && process.cwd().startsWith('/var/task'))
  );
}

/** Lives at the project root, outside both data dirs, so switching never loses it.
 *  LEGACYAI_MODE_FILE redirects it (tests set that so they never touch the real
 *  one); the retired GLADOS_MODE_FILE spelling is still read. */
export const modeFile = (): string => {
  const custom = envOf('MODE_FILE');
  if (custom) return custom;
  if (isServerless()) return path.join('/tmp', '.glados-mode');
  const primary = path.join(process.cwd(), '.glados-mode');
  if (fs.existsSync(primary)) return primary;
  const sub = path.join(process.cwd(), 'admin-hub', '.glados-mode');
  if (fs.existsSync(sub)) return sub;
  return primary;
};

let cached: { value: boolean; at: number } | null = null;
const CACHE_MS = 1000;

/** True when this process should read and write the filming dataset. */
export function filmingMode(): boolean {
  if (envOf('DATA_DIR')) return false;
  if (process.env.DEMO_MODE === '1') return true;
  if (process.env.DEMO_MODE === '0') return false;
  if (isServerless()) return false;

  const now = Date.now();
  if (cached && now - cached.at < CACHE_MS) return cached.value;

  let value: boolean;
  try {
    value = fs.readFileSync(modeFile(), 'utf8').trim() === 'filming';
  } catch {
    value = (envOf('DEFAULT_MODE') ?? 'real') !== 'real';
  }
  cached = { value, at: now };
  return value;
}

/** Forget the cached mode — call after writing the mode file. */
export function invalidateModeCache(): void {
  cached = null;
}

/** Absolute path of the data directory currently in force. */
export function dataDir(): string {
  const override = envOf('DATA_DIR');
  if (override) return path.isAbsolute(override) ? override : path.join(process.cwd(), override);
  if (isServerless()) {
    return path.join('/tmp', 'founderos-data', filmingMode() ? FILMING_DIR : REAL_DIR);
  }
  return path.join(process.cwd(), filmingMode() ? FILMING_DIR : REAL_DIR);
}

/** Absolute path to a file or folder inside the current data directory. */
export function dataPath(...segments: string[]): string {
  return path.join(dataDir(), ...segments);
}

/** True when the given path sits inside the REAL data directory. */
export function isRealDataPath(target: string): boolean {
  const real = path.resolve(process.cwd(), REAL_DIR);
  const resolved = path.resolve(target);
  return resolved === real || resolved.startsWith(real + path.sep);
}

/**
 * Refuse to run a destructive seed against the real stores.
 *
 * Every seeder calls this first. Filming mode is the only way a seed is allowed
 * to proceed, unless the caller explicitly sets LEGACYAI_ALLOW_REAL_SEED=1,
 * which exists for first-time setup on a fresh machine and nothing else.
 */
export function assertSeedTarget(target: string = dataDir()): void {
  if (envOf('ALLOW_REAL_SEED') === '1') return;
  if (!isRealDataPath(target)) return;
  throw new Error(
    `Refusing to seed ${target} — that is the real data directory.\n` +
      `Turn on filming mode (Settings, or DEMO_MODE=1) so the seed writes to ${FILMING_DIR}/ instead.\n` +
      `If this really is a fresh machine with nothing to lose, set LEGACYAI_ALLOW_REAL_SEED=1.`,
  );
}

export const DATA_DIR_NAMES = { real: REAL_DIR, filming: FILMING_DIR } as const;

/**
 * Where the SQLite database lives. LEGACYAI_DB wins (GLADOS_DB still read);
 * otherwise `legacyai.db` in the data directory. The retired `glados.db`
 * naming is opened in place when no `legacyai.db` exists yet, so an upgrade
 * never boots onto an empty database. Nothing is renamed or moved. A blank
 * value counts as unset, so `LEGACYAI_DB=` in .env.local falls through.
 */
export function resolveDbPath(env: Record<string, string | undefined> = process.env): string {
  const explicit = env.LEGACYAI_DB?.trim() || env.GLADOS_DB?.trim() || undefined;
  if (explicit) return explicit;
  const current = dataPath('legacyai.db');
  const legacy = dataPath('glados.db');
  if (!fs.existsSync(current) && fs.existsSync(legacy)) return legacy;
  return current;
}
