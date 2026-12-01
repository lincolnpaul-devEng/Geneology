import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { DEFAULT_OPERATOR_ID, retryConversation, ShoppingServiceError } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { conversationId?: string };
    if (!body.conversationId) {
      return NextResponse.json({ ok: false, error: 'conversationId is required' }, { status: 400 });
    }
    const res = await retryConversation(dataStore(), body.conversationId, DEFAULT_OPERATOR_ID);
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    const status = err instanceof ShoppingServiceError ? err.statusCode : 500;
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to retry' },
      { status },
    );
  }
}
