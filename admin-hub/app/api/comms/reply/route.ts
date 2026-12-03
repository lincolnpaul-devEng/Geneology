import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendSlackMessage } from '@/lib/connectors/slack';
import { createGmailDraft, sendEmailDirect, sendEmailReply } from '@/lib/connectors/email';
import {
  containsBookingUrl,
  getAutonomyConfig,
  stripBookingLinksIfIneligible,
} from '@/lib/email-autonomy';
import { getUnifiedEmailThread } from '@/lib/email-ledger';
import { finalizeDraftAndLearn } from '@/lib/email-learning';
import { sendWhatsAppMessage } from '@/lib/connectors/whatsapp-send';

export const dynamic = 'force-dynamic';

/**
 * Replies the server can deliver: Slack via bot token, WhatsApp via Business API,
 * and Email via connected Resend / Composio Gmail / SMTP (plus booking-link guard & edit learning).
 */
const ReplySchema = z.discriminatedUnion('source', [
  z.object({ source: z.literal('slack'), channel: z.string().min(1), text: z.string().min(1).max(4000) }),
  z.object({ source: z.literal('whatsapp'), jid: z.string().min(1), text: z.string().min(1).max(4000) }),
  z.object({
    source: z.literal('email'),
    account: z.string().optional(),
    to: z.string().email(),
    subject: z.string().max(300).optional(),
    text: z.string().min(1).max(20000),
    threadId: z.string().optional(),
    inReplyTo: z.string().optional(),
    saveDraftOnly: z.boolean().optional(),
    draftId: z.number().int().positive().optional(),
    angleTag: z.string().optional(),
    ctaTag: z.string().optional(),
    allowBookingOverride: z.boolean().optional(),
  }),
]);

export async function POST(request: Request) {
  const parsed = ReplySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.source === 'slack') {
    const result = await sendSlackMessage(parsed.data.channel, parsed.data.text);
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  }

  if (parsed.data.source === 'whatsapp') {
    const result = await sendWhatsAppMessage(parsed.data.jid, parsed.data.text);
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  }

  const subject = parsed.data.subject ?? '(no subject)';
  if (parsed.data.saveDraftOnly) {
    const gmailThreadId =
      parsed.data.threadId && !parsed.data.threadId.startsWith('ledger:') ? parsed.data.threadId : undefined;
    const draftRes = await createGmailDraft({
      to: parsed.data.to,
      subject,
      body: parsed.data.text,
      threadId: gmailThreadId,
      inReplyTo: parsed.data.inReplyTo,
    });
    if (draftRes.ok) {
      return NextResponse.json({ ok: true, drafted: true, mode: 'composio-draft', draftId: draftRes.draftId });
    }
    const fallbackDraft = await sendEmailReply({
      accountId: parsed.data.account,
      to: parsed.data.to,
      subject,
      text: parsed.data.text,
    });
    return NextResponse.json(fallbackDraft, { status: fallbackDraft.ok ? 200 : 502 });
  }

  let outgoingText = parsed.data.text;
  const config = await getAutonomyConfig().catch(() => null);
  const bookingUrl = config?.bookingUrl?.trim() || null;

  // Enforce booking link safety when sending on a tracked thread classified Not Interested / Unsubscribed
  if (!parsed.data.allowBookingOverride && parsed.data.threadId) {
    const thread = await getUnifiedEmailThread(parsed.data.threadId).catch(() => null);
    if (
      thread?.ok &&
      (thread.replyIntent === 'not_interested' || thread.replyIntent === 'unsubscribe')
    ) {
      outgoingText = stripBookingLinksIfIneligible(outgoingText, bookingUrl, false);
    }
  }

  const includedBooking = containsBookingUrl(outgoingText, bookingUrl);
  const direct = await sendEmailDirect({
    to: parsed.data.to,
    subject,
    body: outgoingText,
    threadId: parsed.data.threadId,
    inReplyTo: parsed.data.inReplyTo,
    angleTag: parsed.data.angleTag ?? (includedBooking ? 'booking_reply' : undefined),
    ctaTag: parsed.data.ctaTag ?? (includedBooking ? 'booking_link' : undefined),
    bookingUrlUsed: includedBooking ? bookingUrl : null,
  });
  if (direct.ok) {
    const learning = parsed.data.draftId
      ? await finalizeDraftAndLearn({
          draftId: parsed.data.draftId,
          finalSubject: subject,
          finalBody: outgoingText,
        }).catch(() => null)
      : null;
    return NextResponse.json({ ...direct, learning, bookingLinkSent: includedBooking }, { status: 200 });
  }

  const result = await sendEmailReply({
    accountId: parsed.data.account,
    to: parsed.data.to,
    subject,
    text: outgoingText,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
