import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getNextOpeningAt, setNextOpeningAt } from '@/lib/tedora-site-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await getNextOpeningAt();
  return NextResponse.json(result, { status: result.ok || !result.configured ? 200 : 502 });
}

const Body = z.object({
  nextOpeningAt: z.string().min(1),
});

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 400 });
  }
  const result = await setNextOpeningAt(body.nextOpeningAt);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
