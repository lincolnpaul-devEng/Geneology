import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { runShoppingSegment } from '@/lib/shopping/agent';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(
  _request: Request,
  { params }: { params: { runId: string } },
) {
  try {
    await runShoppingSegment(dataStore(), params.runId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Execution failed' },
      { status: 500 },
    );
  }
}
