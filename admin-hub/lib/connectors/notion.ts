import { Client } from '@notionhq/client';
import type { ConnectorStatus } from '@/lib/connectors/types';
import { runtimeEnv } from '@/lib/creds';
import { getComposioAccessToken } from '@/lib/composio';

export type NotionPage = { id: string; title: string; lastEdited: string; url: string };

async function client(env: Record<string, string | undefined>): Promise<Client | null> {
  if (env.NOTION_API_KEY?.trim()) return new Client({ auth: env.NOTION_API_KEY.trim() });
  const composioToken = await getComposioAccessToken('notion');
  if (composioToken) return new Client({ auth: composioToken });
  return null;
}

export async function notionStatus(env: Record<string, string | undefined> = runtimeEnv()): Promise<ConnectorStatus> {
  const notion = await client(env);
  if (!notion) {
    return {
      id: 'notion',
      name: 'Notion',
      kind: 'notion',
      state: 'not_configured',
      detail: 'Connect via OAuth or set NOTION_API_KEY in .env.local.',
    };
  }
  try {
    const me = await notion.users.me({});
    return {
      id: 'notion',
      name: 'Notion',
      kind: 'notion',
      state: 'connected',
      detail: `Connected as ${me.name ?? 'integration'}`,
    };
  } catch (err) {
    return {
      id: 'notion',
      name: 'Notion',
      kind: 'notion',
      state: 'error',
      detail: `Key set but auth failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function recentPages(
  limit = 10,
  env: Record<string, string | undefined> = runtimeEnv(),
): Promise<NotionPage[]> {
  const notion = await client(env);
  if (!notion) throw new Error('Notion not configured (missing key or Composio connection)');
  const res = await notion.search({
    page_size: limit,
    sort: { direction: 'descending', timestamp: 'last_edited_time' },
  });
  return res.results.map((page) => {
    const p = page as { id: string; url?: string; last_edited_time?: string; properties?: Record<string, unknown> };
    let title = 'Untitled';
    for (const prop of Object.values(p.properties ?? {})) {
      const t = prop as { type?: string; title?: { plain_text?: string }[] };
      if (t.type === 'title' && t.title?.length) {
        title = t.title.map((s) => s.plain_text ?? '').join('');
        break;
      }
    }
    return { id: p.id, title, lastEdited: p.last_edited_time ?? '', url: p.url ?? '' };
  });
}
