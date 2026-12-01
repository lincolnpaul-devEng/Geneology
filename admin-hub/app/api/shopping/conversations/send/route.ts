import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { sendMessage, ShoppingServiceError } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      conversationId?: string;
      text?: string;
    };
    const res = await sendMessage(dataStore(), {
      conversationId: body.conversationId,
      text: typeof body.text === 'string' ? body.text : '',
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    const status = err instanceof ShoppingServiceError ? err.statusCode : 500;
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to send message' },
      { status },
    );
  }
}
