import { NextResponse } from 'next/server';
import { buildBoardLivePayload } from '@/founderos/lib/board-live-server';

export const dynamic = 'force-dynamic';

/**
 * One aggregated snapshot of the live Paperclip board: seats (with status +
 * model), the task queue, and recent heartbeat runs. The BoardLive strip on
 * /agents polls this every few seconds. Unreachable board = honest
 * `connected: false` with empty lists, still a 200, never fake data.
 */
export async function GET() {
  return NextResponse.json(await buildBoardLivePayload());
}
