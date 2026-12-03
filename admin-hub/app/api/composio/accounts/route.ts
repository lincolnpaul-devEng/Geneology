import { NextResponse } from 'next/server';
import { getComposio } from '@/lib/composio';
import { refreshSettingsCache } from '@/lib/creds';

export const dynamic = 'force-dynamic';

/**
 * GET /api/composio/accounts?userId=...&toolkitSlug=...
 *
 * Lists connected accounts from Composio, optionally filtered by userId
 * and/or toolkitSlug. Returns a flat array of account summaries that the
 * integrations page uses to show "Connected via Composio" status.
 */
export async function GET(req: Request) {
  await refreshSettingsCache().catch(() => {});
  const composio = getComposio();
  if (!composio) {
    return NextResponse.json({ ok: true, accounts: [] });
  }

  const url = new URL(req.url);
  const userId = url.searchParams.get('userId');
  const toolkitSlug = url.searchParams.get('toolkitSlug');

  try {
    const query: Record<string, unknown> = {};
    if (userId) query.userIds = [userId];
    if (toolkitSlug) query.toolkitSlugs = [toolkitSlug];

    const result = await composio.connectedAccounts.list(query);
    const accounts = (result.items ?? []).map((a: Record<string, unknown>) => ({
      id: a.id ?? a.nanoid,
      toolkitSlug: (a.toolkit as Record<string, unknown>)?.slug ?? a.toolkitSlug ?? a.appName,
      status: a.status,
      userId: a.userId ?? a.memberId,
      createdAt: a.createdAt,
    }));

    return NextResponse.json({ ok: true, accounts });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[composio/accounts] list failed:', msg);
    return NextResponse.json({ ok: false, error: msg, accounts: [] }, { status: 500 });
  }
}
