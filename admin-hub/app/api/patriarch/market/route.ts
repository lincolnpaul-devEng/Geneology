import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  deleteMarketItem,
  fetchMarketItems,
  toggleMarketItemVerified,
} from '@/lib/connectors/patriarch';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') ?? undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;

    const items = await fetchMarketItems({ category, limit });
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}

const PatchSchema = z.object({
  id: z.string().min(1),
  isCampusVerifiedSeller: z.boolean(),
});

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = PatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const res = await toggleMarketItemVerified(parsed.data.id, parsed.data.isCampusVerifiedSeller);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Item ID is required' }, { status: 400 });

    const res = await deleteMarketItem(id);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}
