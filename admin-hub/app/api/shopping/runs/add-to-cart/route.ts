import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { addToCartRun, DEFAULT_OPERATOR_ID, ShoppingServiceError } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { productId?: string };
    if (!body.productId) {
      return NextResponse.json({ ok: false, error: 'productId is required' }, { status: 400 });
    }
    const res = await addToCartRun(dataStore(), body.productId, DEFAULT_OPERATOR_ID);
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    const status = err instanceof ShoppingServiceError ? err.statusCode : 500;
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to start add-to-cart run' },
      { status },
    );
  }
}
