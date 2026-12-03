import { NextResponse } from 'next/server';
import { z } from 'zod';
import { syncComposioConnections } from '@/lib/composio-accounts';
import { CONNECTORS_SWR_PREFIX, invalidateSwr } from '@/lib/swr';

export const dynamic = 'force-dynamic';

const SyncBody = z.object({
  slug: z.string().optional(),
  connectedAccountId: z.string().optional(),
});

/**
 * POST /api/composio/sync
 *
 * Refreshes active Composio connected accounts after an OAuth redirect, persists
 * them to founderos.settings, and invalidates cached connector state so the UI
 * reflects the saved connection immediately and across reloads.
 */
export async function POST(req: Request) {
  const parsed = SyncBody.safeParse(await req.json().catch(() => ({})));
  const slug = parsed.success ? parsed.data.slug?.trim() || undefined : undefined;
  const connectedAccountId = parsed.success
    ? parsed.data.connectedAccountId?.trim() || undefined
    : undefined;

  const accounts = await syncComposioConnections({
    connectedSlug: slug,
    connectedAccountId,
    fresh: true,
  });
  invalidateSwr(CONNECTORS_SWR_PREFIX);

  return NextResponse.json({
    ok: true,
    connected: [...accounts.keys()],
    account: slug ? accounts.get(slug) ?? null : null,
  });
}
