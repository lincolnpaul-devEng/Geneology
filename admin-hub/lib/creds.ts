import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { envOf } from '@/lib/env';
import { BRAIN_SWR_PREFIX, CONNECTORS_SWR_PREFIX, invalidateSwr } from '@/lib/swr';

/**
 * Credential resolution for connectors. Keys resolve from .env.local first,
 * then process.env, then the cloud settings store (founderos.settings, the
 * Connections board's persistence layer), then a short list of user-level env
 * files. Those files are machine-agnostic defaults under ~/.config plus
 * whatever the LEGACYAI_* override variables point at — NO secrets and NO
 * operator-specific paths are ever written into this repo. Relocating one of
 * those files is done by setting its override variable (see .env.example),
 * never by editing here.
 */

function overridePath(key: string): string | undefined {
  const raw = envOf(key)?.trim();
  if (!raw) return undefined;
  // Accept a leading ~/ like a shell would.
  return raw === '~' || raw.startsWith('~/') ? path.join(os.homedir(), raw.slice(1)) : raw;
}

export const CRED_FILES = {
  agentsEnv: overridePath('AGENTS_ENV_FILE') ?? path.join(os.homedir(), '.config', 'legacyai', 'agents.env'),
  socialMedia: overridePath('SOCIAL_ENV_FILE') ?? path.join(os.homedir(), '.config', 'social', '.env'),
  arcads: overridePath('ARCADS_ENV_FILE') ?? path.join(os.homedir(), '.config', 'legacyai', 'arcads.env'),
  claudeJson: overridePath('MCP_CONFIG_FILE') ?? path.join(os.homedir(), '.config', 'mcp.json'),
};

export function parseEnvFile(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of content.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const stripped = line.startsWith('export ') ? line.slice(7) : line;
    const eq = stripped.indexOf('=');
    if (eq <= 0) continue;
    const key = stripped.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = stripped.slice(eq + 1).trim();
    if (value.startsWith('#')) {
      value = '';
    } else if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    } else {
      const commentIdx = value.search(/\s+#/);
      if (commentIdx !== -1) value = value.slice(0, commentIdx).trim();
    }
    out[key] = value;
  }
  return out;
}

export function extractMcpEnvKey(claudeJson: unknown, server: string, key: string): string | undefined {
  const servers = (claudeJson as { mcpServers?: Record<string, { env?: Record<string, string> }> })
    ?.mcpServers;
  return servers?.[server]?.env?.[key];
}

function readEnvFileSafe(filePath: string): Record<string, string> {
  try {
    return parseEnvFile(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return {};
  }
}

/* ---- .env.local as a live store (the Connections board's connect flow) ----
 * Next only loads .env.local into process.env at boot; the connect flow needs
 * a paste to take effect immediately. So .env.local is ALSO read fresh at
 * call time, and it outranks process.env (the file is what booted the process,
 * so a fresh read is never staler than boot). LEGACYAI_ENV_LOCAL overrides
 * the path for tests; the retired GLADOS_ENV_LOCAL spelling still works. */

const memoryEnv: Record<string, string> = {};

export function envLocalPath(): string {
  return envOf('ENV_LOCAL') ?? path.join(process.cwd(), '.env.local');
}

export function readEnvLocal(): Record<string, string> {
  return { ...readEnvFileSafe(envLocalPath()), ...memoryEnv };
}

/** Update or append KEY=value lines, preserving every unrelated line verbatim. */
export function upsertEnvLocal(values: Record<string, string>): void {
  for (const [k, v] of Object.entries(values)) {
    memoryEnv[k] = v;
  }
  const file = envLocalPath();
  let raw = '';
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    raw = '';
  }
  const lines = raw.length > 0 ? raw.split('\n') : [];
  const pending = new Map(Object.entries(values));
  const next = lines.map((line) => {
    const key = line.trim().replace(/^export /, '').split('=')[0]?.trim();
    if (key && pending.has(key)) {
      const v = pending.get(key)!;
      pending.delete(key);
      return `${key}=${v}`;
    }
    return line;
  });
  while (next.length > 0 && next[next.length - 1] === '') next.pop();
  for (const [key, v] of pending) next.push(`${key}=${v}`);
  // Cloud deployments (Vercel) have a read-only FS: the write throws EROFS.
  // The in-process env record still reflects the change for this instance, so
  // degrade to a warning instead of a 500 (full settings-in-Postgres store is
  // phase 2 of CLOUD_MIGRATION.md).
  try {
    fs.writeFileSync(file, next.join('\n') + '\n', { mode: 0o600 });
  } catch (err) {
    console.warn(
      `[creds] could not persist ${Object.keys(values).join(', ')} to ${file} (${(err as NodeJS.ErrnoException)?.code ?? err}) — the change is live for this instance only`,
    );
  }
  // A key changed: the next render checks connectors (and the brain) for real (lib/swr.ts).
  invalidateSwr(CONNECTORS_SWR_PREFIX);
  invalidateSwr(BRAIN_SWR_PREFIX);
}

/** Drop the named keys; every other line stays byte-identical. The in-process
 *  memory record is cleared too — a disconnect takes effect immediately, not
 *  after the next server restart. */
export function removeEnvLocal(keys: string[]): void {
  for (const key of keys) delete memoryEnv[key];
  const file = envLocalPath();
  let raw = '';
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return;
  }
  const drop = new Set(keys);
  const next = raw
    .split('\n')
    .filter((line) => !drop.has(line.trim().replace(/^export /, '').split('=')[0]?.trim() ?? ''));
  try {
    fs.writeFileSync(file, next.join('\n'), { mode: 0o600 });
  } catch (err) {
    console.warn(`[creds] could not remove ${keys.join(', ')} from ${file} (${(err as NodeJS.ErrnoException)?.code ?? err}) — read-only filesystem?`);
  }
  invalidateSwr(CONNECTORS_SWR_PREFIX);
  invalidateSwr(BRAIN_SWR_PREFIX);
}

/* ---- cloud settings overlay (founderos.settings via lib/settings-store) ----
 * Keys pasted on the Connections board persist in the cloud store so they
 * survive redeploys and read-only filesystems (Vercel). Resolution order for
 * resolveCred/runtimeEnv: fresh .env.local (blank = deliberate unset), then
 * process.env, then this overlay, then the user-level env files. The overlay
 * is a short-TTL cache; connect/disconnect and connector status checks call
 * refreshSettingsCache() to keep it honest. Bootstrap secrets are never
 * served from the DB — the DB cannot hold the key that unlocks the DB. */

const BOOTSTRAP_KEY_PREFIXES = ['DATABASE_URL', 'SUPABASE_', 'LEGACYAI_SESSION'];
const BOOTSTRAP_KEY_NAMES = new Set([
  'ENV_LOCAL', 'GLADOS_ENV_LOCAL', 'LEGACYAI_ENV_LOCAL',
  'GLADOS_DB', 'GLADOS_MODE_FILE', 'GLADOS_STATE_FILE',
]);

function isBootstrapKey(key: string): boolean {
  return (
    BOOTSTRAP_KEY_NAMES.has(key) ||
    BOOTSTRAP_KEY_PREFIXES.some((p) => key.startsWith(p))
  );
}

const SETTINGS_TTL_MS = 30_000;
let settingsOverlay: Record<string, string> = {};
let settingsOverlayAt = 0;
let settingsRefresh: Promise<void> | null = null;

/** Re-read the cloud settings table into the sync overlay cache. Concurrent
 *  callers share one read; a warm cache inside TTL is kept unless forced. */
export async function refreshSettingsCache(force = false): Promise<void> {
  if (settingsRefresh) return settingsRefresh;
  if (!force && Date.now() - settingsOverlayAt < SETTINGS_TTL_MS) return;
  settingsRefresh = (async () => {
    try {
      const { getAllSettings } = await import('@/lib/settings-store');
      const all = await getAllSettings();
      const clean: Record<string, string> = {};
      for (const [key, value] of Object.entries(all)) {
        if (!isBootstrapKey(key) && value.trim()) clean[key] = value;
      }
      settingsOverlay = clean;
      settingsOverlayAt = Date.now();
    } catch {
      // No cloud store reachable: keep the previous overlay (empty on boot).
    } finally {
      settingsRefresh = null;
    }
  })();
  return settingsRefresh;
}

/** Test hook: seed the overlay directly without touching the cloud store. */
export function setSettingsCacheForTests(map: Record<string, string>): void {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(map)) {
    if (!isBootstrapKey(key) && value.trim()) clean[key] = value;
  }
  settingsOverlay = clean;
  settingsOverlayAt = Date.now();
}

/** Clear the overlay (test isolation). */
export function clearSettingsCacheForTests(): void {
  settingsOverlay = {};
  settingsOverlayAt = 0;
}

/** process.env with a fresh .env.local overlay — hand this to connectors that
 *  take an env record so a just-pasted key connects without a restart. The
 *  cloud overlay sits under .env.local (a deliberate blank there still wins)
 *  and above boot-time process.env (the board's last save outranks deploy env). */
export function runtimeEnv(): Record<string, string | undefined> {
  return { ...process.env, ...settingsOverlay, ...readEnvLocal() };
}

/** Fresh .env.local first, then process.env, then the cloud settings overlay
 *  (founderos.settings, kept warm by refreshSettingsCache), then each env file
 *  in order. A key that is PRESENT but blank (`KEY=` in .env.local, or an
 *  empty string in process.env) is a deliberate "unset": resolution stops
 *  there and returns undefined instead of falling through — that is how an
 *  operator disables a connector without deleting a shared file. */
export function resolveCred(name: string, files: string[]): string | undefined {
  const local = readEnvLocal();
  if (Object.prototype.hasOwnProperty.call(local, name)) return local[name].trim() ? local[name] : undefined;
  const fromEnv = process.env[name];
  if (fromEnv !== undefined) return fromEnv.trim() ? fromEnv : undefined;
  if (!isBootstrapKey(name)) {
    const fromDb = settingsOverlay[name];
    if (fromDb?.trim()) return fromDb;
  }
  for (const file of files) {
    const value = readEnvFileSafe(file)[name];
    if (value) return value;
  }
  return undefined;
}

/**
 * A key whose canonical home is an MCP registration in ~/.config/mcp.json (Attio, ManyChat).
 * Same order and the same blank rule as resolveCred: .env.local, then process.env, and a key that is
 * present there but blank is a deliberate unset (a masked env file during an audit, or an operator
 * disabling the connector), so it never falls through to the MCP file (founderos-ui SPEC O12).
 */
function resolveMcpKey(name: string, server: string): string | undefined {
  const local = readEnvLocal();
  if (Object.prototype.hasOwnProperty.call(local, name)) return local[name].trim() ? local[name] : undefined;
  const fromEnv = process.env[name];
  if (fromEnv !== undefined) return fromEnv.trim() ? fromEnv : undefined;
  try {
    const claudeJson = JSON.parse(fs.readFileSync(CRED_FILES.claudeJson, 'utf8'));
    return extractMcpEnvKey(claudeJson, server, name) || undefined;
  } catch {
    return undefined;
  }
}

/** Attio's key: .env.local / process.env, else the attio MCP registration (resolveMcpKey). */
export function resolveAttioKey(): string | undefined {
  return resolveMcpKey('ATTIO_API_KEY', 'attio');
}

/** ManyChat's key lives in ~/.config/mcp.json (the manychat MCP registration),
 *  same reuse pattern as Attio. .env.local / process.env still win. */
export function resolveManychatKey(): string | undefined {
  return resolveMcpKey('MANYCHAT_API_KEY', 'manychat');
}

/** An absolute http(s) URL, or null. Anything else (empty, relative,
 *  javascript:, malformed) is treated as unset, so a link built from config
 *  can never reload the page or run script. */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** bdpilot's Telegram approval bot link (SPEC S02 FR-B7, H5). Null when
 *  BDPILOT_BOT_URL is unset or not an http(s) URL: /brand-deals then hides
 *  the link instead of rendering a dead one. Fresh .env.local wins, as for
 *  every other key. */
export function resolveBdpilotBotUrl(): string | null {
  return safeHttpUrl(readEnvLocal().BDPILOT_BOT_URL || process.env.BDPILOT_BOT_URL);
}
