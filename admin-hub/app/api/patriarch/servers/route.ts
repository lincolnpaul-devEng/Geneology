import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fetchServers, toggleServerVerified } from '@/lib/connectors/patriarch';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;

    const servers = await fetchServers(limit);
    return NextResponse.json({ ok: true, servers });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}

const PatchSchema = z.object({
  id: z.string().min(1),
  isVerified: z.boolean(),
});

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = PatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const res = await toggleServerVerified(parsed.data.id, parsed.data.isVerified);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}
