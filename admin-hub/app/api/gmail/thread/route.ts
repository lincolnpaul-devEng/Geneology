import { NextResponse } from 'next/server';
import { getUnifiedEmailThread } from '@/lib/email-ledger';

export const dynamic = 'force-dynamic';

/**
 * Unified email thread history (Resend outbound ledger + live Gmail messages +
 * matched CRM lead), loaded on demand when an email thread is opened in /inbox.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const threadId = (url.searchParams.get('threadId') ?? '').trim();
  if (!threadId) {
    return NextResponse.json(
      { ok: false, error: 'threadId required', messages: [] },
      { status: 400 },
    );
  }

  const thread = await getUnifiedEmailThread(threadId);
  return NextResponse.json(thread, { status: thread.ok ? 200 : 502 });
}
