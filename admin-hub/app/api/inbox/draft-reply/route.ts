import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createGmailDraft, getGmailThreadMessages } from '@/lib/connectors/email';
import { draftReplyForThread } from '@/lib/lead-reply-agent';
import type { ThreadMessage } from '@/lib/inbox';

export const dynamic = 'force-dynamic';

const DraftReplySchema = z.object({
  threadId: z.string().optional(),
  to: z.string().email(),
  senderName: z.string().max(200).optional(),
  subject: z.string().max(400).optional(),
  messages: z
    .array(
      z.object({
        from: z.enum(['them', 'me']),
        text: z.string(),
        ts: z.string(),
        author: z.string().optional(),
      }),
    )
    .optional(),
  instruction: z.string().max(1000).optional(),
  saveToGmailDraft: z.boolean().optional(),
});

export async function POST(request: Request) {
  const parsed = DraftReplySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }

  const { threadId, to, senderName, instruction, saveToGmailDraft } = parsed.data;
  let subject = parsed.data.subject ?? '';
  let messages: ThreadMessage[] = parsed.data.messages ?? [];
  let inReplyTo: string | undefined;

  if (threadId && messages.length === 0) {
    const loaded = await getGmailThreadMessages(threadId);
    if (loaded.ok) {
      messages = loaded.messages;
      if (!subject) subject = loaded.subject;
      inReplyTo = loaded.inReplyTo;
    }
  } else if (threadId) {
    const loaded = await getGmailThreadMessages(threadId).catch(() => null);
    if (loaded?.ok) {
      inReplyTo = loaded.inReplyTo;
      if (!subject) subject = loaded.subject;
    }
  }

  try {
    const drafted = await draftReplyForThread({
      to,
      senderName,
      subject: subject || '(no subject)',
      messages,
      instruction,
    });

    let gmailDraftId: string | undefined;
    if (saveToGmailDraft) {
      const saved = await createGmailDraft({
        to,
        subject: drafted.subject,
        body: drafted.draft,
        threadId,
        inReplyTo,
      });
      if (saved.ok) gmailDraftId = saved.draftId;
    }

    return NextResponse.json({
      ok: true,
      subject: drafted.subject,
      draft: drafted.draft,
      lead: drafted.lead
        ? {
            id: drafted.lead.id,
            name: drafted.lead.client_name,
            company: drafted.lead.company_name,
            status: drafted.lead.status,
          }
        : null,
      gmailDraftId: gmailDraftId ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }
}
