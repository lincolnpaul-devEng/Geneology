import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import {
  DEFAULT_OPERATOR_ID,
  deleteConversation,
  getConversationView,
  renameConversation,
  ShoppingServiceError,
} from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  try {
    const chat = await getConversationView(dataStore(), params.id, DEFAULT_OPERATOR_ID);
    if (!chat) return NextResponse.json({ ok: false, error: 'Conversation not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, chat });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to load conversation' },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    const body = (await request.json().catch(() => ({}))) as { title?: string };
    await renameConversation(
      dataStore(),
      params.id,
      typeof body.title === 'string' ? body.title : '',
      DEFAULT_OPERATOR_ID,
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    const status = err instanceof ShoppingServiceError ? err.statusCode : 500;
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to rename conversation' },
      { status },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } },
) {
  try {
    await deleteConversation(dataStore(), params.id, DEFAULT_OPERATOR_ID);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const status = err instanceof ShoppingServiceError ? err.statusCode : 500;
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to delete conversation' },
      { status },
    );
  }
}
