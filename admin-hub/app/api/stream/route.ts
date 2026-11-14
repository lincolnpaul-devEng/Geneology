import { NextResponse } from 'next/server';
import { streamResponse } from '@/lib/realtime/bus';
import { liveHub } from '@/lib/realtime/topics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/stream?topics=rail,chat:conductor,funnel — the SSE hub. Middleware
 * already 401s unauthenticated browsers; the handler only validates the topic
 * list (8 max, `chat:<id>` for any thread) and hands the connection to the
 * shared bus. Frames: `data: {"topic","kind","data"}\n\n`, heartbeat comments
 * in between, teardown on disconnect.
 */
export async function GET(req: Request) {
  const wanted = (new URL(req.url).searchParams.get('topics') ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
  const hub = liveHub();
  const topics = wanted.filter(hub.known);
  if (topics.length === 0) return NextResponse.json({ error: 'no known topic in ?topics=' }, { status: 400 });
  return streamResponse(hub.bus, topics, req.signal);
}
