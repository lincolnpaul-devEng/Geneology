import type { ConnectorStatus } from '@/lib/connectors/types';
import { runtimeEnv } from '@/lib/creds';
import { getComposioAccessToken, composioProxyCall, getActiveComposioAccount } from '@/lib/composio';
import { isFilming, demoConnector } from '@/lib/demo-mode';

export type GithubUser = {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
};

export type GithubRepo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  pushed_at: string;
};

/**
 * Resolves a GitHub token either from local environment / .env.local / Supabase settings
 * or from an active Composio connection.
 */
export async function resolveGithubToken(env: Record<string, string | undefined> = runtimeEnv()): Promise<string | null> {
  if (env.GITHUB_TOKEN?.trim()) return env.GITHUB_TOKEN.trim();
  const composioToken = await getComposioAccessToken('github');
  if (composioToken) return composioToken;
  return null;
}

/**
 * Live status for GitHub connector.
 */
export async function githubStatus(env: Record<string, string | undefined> = runtimeEnv()): Promise<ConnectorStatus> {
  if (isFilming()) return demoConnector('github') ?? {
    id: 'github',
    name: 'GitHub',
    kind: 'orchestration',
    state: 'connected',
    detail: 'Connected as @founder (demo)',
  };

  const token = await resolveGithubToken(env);
  const activeComposio = !token ? await getActiveComposioAccount('github') : null;

  if (!token && !activeComposio) {
    return {
      id: 'github',
      name: 'GitHub',
      kind: 'orchestration',
      state: 'not_configured',
      detail: 'Connect via OAuth with Composio or set GITHUB_TOKEN in .env.local.',
    };
  }

  try {
    if (token) {
      const res = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'FounderOS-AdminHub',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const user = (await res.json()) as GithubUser;
      return {
        id: 'github',
        name: 'GitHub',
        kind: 'orchestration',
        state: 'connected',
        detail: `Connected as @${user.login} · ${user.public_repos} repos`,
        meta: { user: user.login, repos: user.public_repos },
      };
    } else if (activeComposio) {
      const res = await composioProxyCall({
        endpoint: '/user',
        method: 'GET',
        toolkitSlug: 'github',
        connectedAccountId: activeComposio.id,
      });

      const user = res.data as unknown as GithubUser;
      return {
        id: 'github',
        name: 'GitHub',
        kind: 'orchestration',
        state: 'connected',
        detail: `Connected via Composio as @${user.login ?? 'user'}`,
        meta: { user: user.login ?? '' },
      };
    }

    return {
      id: 'github',
      name: 'GitHub',
      kind: 'orchestration',
      state: 'not_configured',
      detail: 'GitHub not configured',
    };
  } catch (err) {
    return {
      id: 'github',
      name: 'GitHub',
      kind: 'orchestration',
      state: 'error',
      detail: `Connection check failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * List recent repositories for the authenticated user.
 */
export async function recentGithubRepos(
  limit = 5,
  env: Record<string, string | undefined> = runtimeEnv(),
): Promise<GithubRepo[]> {
  const token = await resolveGithubToken(env);
  const activeComposio = !token ? await getActiveComposioAccount('github') : null;

  if (token) {
    const res = await fetch(`https://api.github.com/user/repos?sort=pushed&per_page=${limit}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'FounderOS-AdminHub',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`GitHub repos fetch failed: ${res.statusText}`);
    return (await res.json()) as GithubRepo[];
  } else if (activeComposio) {
    const res = await composioProxyCall({
      endpoint: '/user/repos',
      method: 'GET',
      toolkitSlug: 'github',
      connectedAccountId: activeComposio.id,
      parameters: [
        { in: 'query', name: 'sort', value: 'pushed' },
        { in: 'query', name: 'per_page', value: String(limit) },
      ],
    });
    return (res.data as unknown as GithubRepo[]) ?? [];
  }

  throw new Error('GitHub not connected');
}
