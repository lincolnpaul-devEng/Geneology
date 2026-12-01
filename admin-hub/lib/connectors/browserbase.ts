import { CRED_FILES, refreshSettingsCache, resolveCred } from '@/lib/creds';
import { getSql, pgConfigured } from '@/lib/db/pg';
import { getSetting } from '@/lib/settings-store';
import type { ConnectorStatus } from '@/lib/connectors/types';

/**
 * Browserbase connector credential resolution & health status.
 *
 * Resolution order for BROWSERBASE_API_KEY (and optional BROWSERBASE_PROJECT_ID):
 *   1. .env.local / in-memory live env
 *   2. process.env
 *   3. founderos.settings (via Connections / Integrations UI)
 *   4. ~/.config/legacyai/agents.env
 *   5. Supabase Vault secrets (vault.decrypted_secrets)
 */

async function resolveVaultSecret(name: string): Promise<string | undefined> {
  if (!pgConfigured()) return undefined;
  try {
    const rows = await getSql()`
      SELECT decrypted_secret AS val
      FROM vault.decrypted_secrets
      WHERE name = ${name}
      LIMIT 1
    `;
    const val = rows[0]?.val;
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
  } catch {
    return undefined;
  }
}

async function resolveKey(name: string): Promise<string | undefined> {
  await refreshSettingsCache().catch(() => {});
  const fromCred = resolveCred(name, [CRED_FILES.agentsEnv]);
  if (fromCred?.trim()) return fromCred.trim();

  const fromSetting = await getSetting(name).catch(() => null);
  if (fromSetting?.trim()) return fromSetting.trim();

  const fromVault = await resolveVaultSecret(name);
  if (fromVault) return fromVault;

  return undefined;
}

export async function resolveBrowserbaseApiKey(): Promise<string | undefined> {
  return resolveKey('BROWSERBASE_API_KEY');
}

export async function resolveBrowserbaseProjectId(): Promise<string | undefined> {
  return resolveKey('BROWSERBASE_PROJECT_ID');
}

export async function browserbaseStatus(): Promise<ConnectorStatus> {
  const apiKey = await resolveBrowserbaseApiKey();
  const projectId = await resolveBrowserbaseProjectId();
  if (!apiKey) {
    return {
      id: 'browserbase',
      name: 'Browserbase (Shopping Agent)',
      kind: 'orchestration',
      state: 'not_configured',
      detail: 'BROWSERBASE_API_KEY not found in Supabase secrets, founderos.settings, or environment.',
      configHref: '/shopping',
    };
  }

  return {
    id: 'browserbase',
    name: 'Browserbase (Shopping Agent)',
    kind: 'orchestration',
    state: 'connected',
    detail: 'Browserbase API key active · Live multi-site Shopping Agent enabled',
    configHref: '/shopping',
    meta: {
      apiKeyMasked: `••••${apiKey.slice(-4)}`,
      ...(projectId ? { projectId } : {}),
    },
  };
}
