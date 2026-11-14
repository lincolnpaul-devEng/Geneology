import { NextResponse } from 'next/server';
import { funnelResponseBody } from '@/lib/funnel-data';
import { FunnelVentureSchema, type FunnelVenture } from '@/lib/schemas';
import { getVenture } from '@/lib/ventures-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get('venture');
  let venture: FunnelVenture | undefined;
  if (raw !== null) {
    const parsed = FunnelVentureSchema.safeParse(raw);
    if (!parsed.success || (parsed.data !== 'default' && !getVenture(parsed.data))) {
      return NextResponse.json({ error: `unknown venture: ${raw}` }, { status: 400 });
    }
    venture = parsed.data;
  }
  return NextResponse.json(await funnelResponseBody(new Date(), venture));
}
