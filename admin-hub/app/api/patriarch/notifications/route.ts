import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  fetchNotifications,
  sendBroadcastNotification,
} from '@/lib/connectors/patriarch';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;

    const notifications = await fetchNotifications(limit);
    return NextResponse.json({ ok: true, notifications });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}

const BroadcastSchema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  recipientUserId: z.string().optional(),
  type: z.string().optional(),
  actorName: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const json = await request.json().catch(() => ({}));
    const parsed = BroadcastSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const res = await sendBroadcastNotification(parsed.data);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
    }
    return NextResponse.json({ ok: true, notificationId: res.notificationId });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}
