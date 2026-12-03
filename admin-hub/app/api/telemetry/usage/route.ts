import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getResilienceHealth } from '@/lib/net/resilient-fetch';
import {
  getApiUsageLedgerSummary,
  setApiDailyBudgetUsd,
} from '@/lib/net/usage-ledger';
import { liveHub } from '@/lib/realtime/topics';
import { getSwrStats } from '@/lib/swr';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawRange = Number(searchParams.get('range') ?? 7);
  const rangeDays = rawRange === 1 || rawRange === 7 || rawRange === 30 ? rawRange : 7;

  try {
    const ledger = await getApiUsageLedgerSummary({ rangeDays });
    return NextResponse.json({
      ok: true,
      ...ledger,
      swr: getSwrStats(),
      resilience: getResilienceHealth(),
      sse: liveHub().bus.stats(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

const BudgetBodySchema = z.object({
  dailyBudgetUsd: z.number().min(0.1).max(10_000),
});

export async function POST(request: Request) {
  const parsed = BudgetBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const dailyBudgetUsd = await setApiDailyBudgetUsd(parsed.data.dailyBudgetUsd);
    return NextResponse.json({ ok: true, dailyBudgetUsd });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
