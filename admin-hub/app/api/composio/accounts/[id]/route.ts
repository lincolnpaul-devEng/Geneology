import { NextResponse } from 'next/server';
import { getComposio } from '@/lib/composio';

export const dynamic = 'force-dynamic';

/**
 * DELETE /api/composio/accounts/[id]
 *
 * Disconnects (deletes) a Composio connected account by its nanoid.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const composio = getComposio();
  if (!composio) {
    return NextResponse.json(
      { ok: false, error: 'Composio is not configured' },
      { status: 503 },
    );
  }

  const { id } = await params;

  try {
    await composio.connectedAccounts.delete(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[composio/accounts] delete failed:', msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
