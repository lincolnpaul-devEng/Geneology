import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { DEFAULT_OPERATOR_ID, listConversationsView } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const conversations = await listConversationsView(dataStore(), DEFAULT_OPERATOR_ID);
    return NextResponse.json({ ok: true, conversations });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to list conversations' },
      { status: 500 },
    );
  }
}
