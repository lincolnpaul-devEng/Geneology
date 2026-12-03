import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createGmailDraft } from '@/lib/connectors/email';
import { getUnifiedEmailThread, isLedgerThreadRef } from '@/lib/email-ledger';
import { recordAiDraft } from '@/lib/email-learning';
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
  let gmailThreadId = threadId && !isLedgerThreadRef(threadId) ? threadId : undefined;

  if (threadId) {
    const loaded = await getUnifiedEmailThread(threadId).catch(() => null);
    if (loaded?.ok) {
      if (messages.length === 0 || loaded.messages.length >= messages.length) {
        messages = loaded.messages;
      }
      if (!subject) subject = loaded.subject;
      inReplyTo = loaded.inReplyTo;
      if (loaded.gmailThreadId) gmailThreadId = loaded.gmailThreadId;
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

    const [savedDraftRecord, gmailDraftRes] = await Promise.all([
      recordAiDraft({
        threadRef: threadId ?? null,
        leadId: drafted.lead?.id ?? null,
        toEmail: to,
        originalSubject: drafted.subject,
        originalBody: drafted.draft,
        contextSummary: drafted.contextSummary,
        rulesAppliedIds: drafted.rulesAppliedIds,
      }).catch(() => null),
      saveToGmailDraft
        ? createGmailDraft({
            to,
            subject: drafted.subject,
            body: drafted.draft,
            threadId: gmailThreadId,
            inReplyTo,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      ok: true,
      draftId: savedDraftRecord?.id ?? null,
      rulesAppliedCount: drafted.rulesAppliedIds.length,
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
      gmailDraftId: gmailDraftRes?.ok ? gmailDraftRes.draftId ?? null : null,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }
}
