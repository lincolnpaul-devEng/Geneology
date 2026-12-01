import { NextResponse } from 'next/server';
import { getGmailThreadMessages } from '@/lib/connectors/email';
import { matchEmailToLead } from '@/lib/lead-reply-agent';
import { fetchTedoraLeads, type TedoraLead } from '@/lib/tedora-leads';

export const dynamic = 'force-dynamic';

/**
 * Full Gmail thread messages + matched CRM lead, loaded on demand when the
 * operator opens an email thread in /inbox.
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

  const [thread, leads] = await Promise.all([
    getGmailThreadMessages(threadId),
    fetchTedoraLeads().catch(() => [] as TedoraLead[]),
  ]);

  const lead = thread.replyTo ? matchEmailToLead(thread.replyTo, leads)?.lead ?? null : null;

  return NextResponse.json(
    {
      ...thread,
      lead: lead
        ? {
            id: lead.id,
            name: lead.client_name,
            company: lead.company_name,
            status: lead.status,
          }
        : null,
    },
    { status: thread.ok ? 200 : 502 },
  );
}
