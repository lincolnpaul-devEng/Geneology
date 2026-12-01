import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { DEFAULT_OPERATOR_ID, handBack, ShoppingServiceError } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  _request: Request,
  { params }: { params: { runId: string } },
) {
  try {
    const res = await handBack(dataStore(), params.runId, DEFAULT_OPERATOR_ID);
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    const status = err instanceof ShoppingServiceError ? err.statusCode : 500;
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to hand back' },
      { status },
    );
  }
}
