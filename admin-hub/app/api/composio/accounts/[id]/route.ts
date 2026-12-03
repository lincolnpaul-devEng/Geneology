import { NextResponse } from 'next/server';
import { getComposio } from '@/lib/composio';
import { refreshSettingsCache } from '@/lib/creds';
import { deleteSetting, getSettingsWithPrefix } from '@/lib/settings-store';
import { CONNECTORS_SWR_PREFIX, invalidateSwr } from '@/lib/swr';

export const dynamic = 'force-dynamic';

/**
 * DELETE /api/composio/accounts/[id]
 *
 * Disconnects (deletes) a Composio connected account by its nanoid and clears
 * any mirrored `composio:*` row from `founderos.settings`.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await refreshSettingsCache().catch(() => {});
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
    const saved = await getSettingsWithPrefix('composio:').catch(() => ({}));
    const matchingKeys = Object.entries(saved)
      .filter(([, raw]) => {
        try {
          return (JSON.parse(raw) as { id?: string }).id === id;
        } catch {
          return false;
        }
      })
      .map(([k]) => k);
    await Promise.all(matchingKeys.map((k) => deleteSetting(k).catch(() => false)));
    await refreshSettingsCache(true).catch(() => {});
    invalidateSwr(CONNECTORS_SWR_PREFIX);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[composio/accounts] delete failed:', msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
