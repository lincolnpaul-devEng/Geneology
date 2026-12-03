import { NextResponse } from 'next/server';
import {
  listTrackedEmailThreads,
  syncGmailRepliesToLedger,
  type EmailThreadStatus,
} from '@/lib/email-ledger';

export const dynamic = 'force-dynamic';

/** List tracked outbound Resend + stitched Gmail email threads and status summary. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const limitRaw = Number.parseInt(url.searchParams.get('limit') ?? '40', 10);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 100) : 40;
  const statusParam = url.searchParams.get('status')?.trim() as EmailThreadStatus | undefined;

  const threads = await listTrackedEmailThreads({
    limit,
    status: statusParam || undefined,
  });

  const summary = {
    total: threads.length,
    waiting: threads.filter((t) => t.status === 'waiting').length,
    replied: threads.filter((t) => t.status === 'replied').length,
    bounced: threads.filter((t) => t.status === 'bounced').length,
    opened: threads.filter((t) => t.last_delivery_status === 'opened' || t.last_delivery_status === 'clicked').length,
  };

  return NextResponse.json({ ok: true, summary, threads });
}

/** Sync recent Gmail replies via Composio into the unified email ledger (Option B stitching). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { limit?: unknown };
  const limit = typeof body.limit === 'number' && body.limit > 0 ? Math.min(body.limit, 40) : 30;
  const result = await syncGmailRepliesToLedger({ limit });
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
