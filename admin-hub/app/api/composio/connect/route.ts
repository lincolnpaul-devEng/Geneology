import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getComposio, composioToolkitFor } from '@/lib/composio';
import { refreshSettingsCache } from '@/lib/creds';

export const dynamic = 'force-dynamic';

/**
 * POST /api/composio/connect
 *
 * Initiates an OAuth connection through Composio. The client sends the
 * admin-hub integration slug (e.g. "github") and a userId. We resolve
 * the Composio toolkit slug, call `toolkits.authorize()`, and return
 * `{ redirectUrl }` — the client opens that URL so the user can
 * authenticate with the third-party provider. After auth, Composio
 * redirects back to our callback URL.
 */

const Body = z.object({
  slug: z.string().min(1),
  userId: z.string().min(1),
});

export async function POST(req: Request) {
  await refreshSettingsCache().catch(() => {});
  const composio = getComposio();
  if (!composio) {
    return NextResponse.json(
      { ok: false, error: 'Composio is not configured (missing COMPOSIO_API_KEY)' },
      { status: 503 },
    );
  }

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'bad body' }, { status: 400 });
  }

  const toolkitSlug = composioToolkitFor(body.slug);
  if (!toolkitSlug) {
    return NextResponse.json(
      { ok: false, error: `No Composio toolkit mapping for "${body.slug}"` },
      { status: 400 },
    );
  }

  try {
    // 1. Get or create Composio-managed auth config for this toolkit
    let authConfigId: string | undefined;
    const existing = await composio.authConfigs.list({ toolkit: toolkitSlug }).catch(() => null);
    if (existing?.items && existing.items.length > 0) {
      authConfigId = existing.items[0].id;
    } else {
      const created = await composio.authConfigs.create(toolkitSlug);
      authConfigId = created.id;
    }

    if (!authConfigId) {
      throw new Error(`Failed to resolve auth config for ${toolkitSlug}`);
    }

    // Determine callback URL based on request origin
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'localhost:4100';
    const proto = req.headers.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
    const origin = `${proto}://${host}`;
    const callbackUrl = `${origin}/integrations?connected=${encodeURIComponent(body.slug)}`;

    // 2. Create connection request with redirectUrl
    const connectionRequest = await composio.connectedAccounts.link(
      body.userId,
      authConfigId,
      { callbackUrl, allowMultiple: true } as any,
    );

    return NextResponse.json({
      ok: true,
      redirectUrl: connectionRequest.redirectUrl,
      connectionId: connectionRequest.id,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[composio/connect] link failed:', msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
