import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendCreds } from '@/lib/connectors/whatsapp-send';
import { recordAiDraft } from '@/lib/email-learning';
import { draftWhatsAppProspectMessage } from '@/lib/whatsapp-prospect-agent';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DraftProspectSchema = z.object({
  phone: z.string().trim().min(1).max(60),
  leadId: z.string().trim().max(200).optional(),
  kind: z.enum(['prospect', 'sprint', 'funnel', 'inbox_reply']).optional(),
  name: z.string().max(200).nullable().optional(),
  email: z.string().max(320).nullable().optional(),
  company: z.string().max(200).nullable().optional(),
  problem: z.string().max(4000).nullable().optional(),
  goals: z.string().max(4000).nullable().optional(),
  budget: z.string().max(200).nullable().optional(),
  timeline: z.string().max(200).nullable().optional(),
  address: z.string().max(400).nullable().optional(),
  status: z.string().max(100).nullable().optional(),
  priority: z.string().max(100).nullable().optional(),
  primaryTrack: z.string().max(200).nullable().optional(),
  skillLevel: z.string().max(200).nullable().optional(),
  messages: z
    .array(
      z.object({
        from: z.enum(['them', 'me']),
        text: z.string().max(4000),
        ts: z.string().max(100),
        author: z.string().max(200).optional(),
      }),
    )
    .optional(),
  angle: z.enum(['intro', 'shorter', 'question', 'followup', 'sprint_welcome']).optional(),
  instruction: z.string().max(1000).optional(),
});

/**
 * POST /api/whatsapp/draft-prospect
 * Draft a personalized, human-sounding WhatsApp message for a prospect and return its prefilled `wa.me` URL.
 */
export async function POST(request: Request) {
  const parsed = DraftProspectSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  try {
    const drafted = await draftWhatsAppProspectMessage(data);

    // No evidence-backed business problem: report it (the UI shows `error`)
    // instead of saving or returning a generic message.
    if (drafted.skipped) {
      return NextResponse.json({
        ok: false,
        skipped: true,
        error: drafted.skipReason || 'No evidence-backed message could be drafted',
      });
    }

    const savedDraft = await recordAiDraft({
      threadRef: drafted.normalizedPhone ? `wa:${drafted.normalizedPhone}` : null,
      leadId: drafted.leadId,
      toEmail: data.email?.trim() || `whatsapp:${drafted.normalizedPhone || data.phone}`,
      originalSubject: 'WhatsApp outreach',
      originalBody: drafted.draft,
      contextSummary: drafted.contextSummary,
      rulesAppliedIds: drafted.rulesAppliedIds,
    }).catch(() => null);

    return NextResponse.json({
      ok: true,
      draftId: savedDraft?.id ?? null,
      draft: drafted.draft,
      waUrl: drafted.waUrl,
      normalizedPhone: drafted.normalizedPhone,
      usedFallback: drafted.usedFallback,
      rulesAppliedCount: drafted.rulesAppliedCount,
      canSendDirect: !!sendCreds(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
