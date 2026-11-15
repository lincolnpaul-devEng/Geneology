import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createEscrowOrder,
  fetchEscrowOrders,
  updateEscrowOrderStatus,
} from '@/lib/connectors/patriarch';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') ?? undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;

    const orders = await fetchEscrowOrders({ status, limit });
    return NextResponse.json({ ok: true, orders });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}

const ActionSchema = z.object({
  id: z.string().min(1),
  action: z.enum(['release', 'refund', 'dispute']),
});

const CreateSchema = z.object({
  itemTitle: z.string().min(1),
  amount: z.number().positive(),
  currencyCode: z.string().default('KES'),
  buyerUserId: z.string().min(1),
  sellerUserId: z.string().min(1),
  rendezvousSpot: z.string().optional(),
  buyerNote: z.string().optional(),
});

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = ActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const res = await updateEscrowOrderStatus(parsed.data.id, parsed.data.action);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = CreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const res = await createEscrowOrder(parsed.data);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
    }
    return NextResponse.json({ ok: true, orderId: res.orderId });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}
