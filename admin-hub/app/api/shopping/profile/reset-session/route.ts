import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { releaseBrowserbaseSession } from '@/lib/shopping/browser';
import { DEFAULT_OPERATOR_ID, getProfileUsage, resetBrowserContext } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST() {
  try {
    const db = dataStore();
    await resetBrowserContext(db, DEFAULT_OPERATOR_ID, releaseBrowserbaseSession);
    const usage = await getProfileUsage(db, DEFAULT_OPERATOR_ID);
    return NextResponse.json({ ok: true, ...usage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to reset session' },
      { status: 500 },
    );
  }
}
