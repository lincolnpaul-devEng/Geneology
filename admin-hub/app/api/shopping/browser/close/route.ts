import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { releaseBrowserbaseSession } from '@/lib/shopping/browser';
import { closeBrowserSession, DEFAULT_OPERATOR_ID } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST() {
  try {
    await closeBrowserSession(dataStore(), DEFAULT_OPERATOR_ID, releaseBrowserbaseSession);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to close browser' },
      { status: 500 },
    );
  }
}
