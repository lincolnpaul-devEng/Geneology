import { NextResponse } from 'next/server';
import { streamResponse } from '@/lib/realtime/bus';
import { liveHub } from '@/lib/realtime/topics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/stream?topics=rail,chat:conductor,funnel — the SSE hub.
 * Supports `Last-Event-ID` header or `?lastEventId=` query param for deterministic
 * delta replay after flaky network reconnects.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const wanted = (url.searchParams.get('topics') ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
  const hub = liveHub();
  const topics = wanted.filter(hub.known);
  if (topics.length === 0) return NextResponse.json({ error: 'no known topic in ?topics=' }, { status: 400 });

  const rawLastId = req.headers.get('last-event-id') ?? url.searchParams.get('lastEventId');
  const parsedLastId = rawLastId !== null ? Number(rawLastId) : undefined;
  const lastEventId =
    typeof parsedLastId === 'number' && Number.isFinite(parsedLastId) && parsedLastId >= 0
      ? parsedLastId
      : undefined;

  const structuredPing = url.searchParams.get('ping') === '1';

  return streamResponse(hub.bus, topics, req.signal, { lastEventId, structuredPing });
}
