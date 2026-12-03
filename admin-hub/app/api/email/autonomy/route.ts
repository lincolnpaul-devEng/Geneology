import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  approveAndSendSequenceStep,
  enrollLeadInSequence,
  getAutonomySnapshot,
  saveAutonomyConfig,
  updateSequenceState,
} from '@/lib/email-autonomy';

export const dynamic = 'force-dynamic';

const ActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('enroll'),
    contactEmail: z.string().email(),
    contactName: z.string().max(160).optional(),
    leadId: z.string().optional(),
    campaignName: z.string().max(160).optional(),
    subjectSeed: z.string().max(240).optional(),
    mode: z.enum(['copilot', 'autopilot']).optional(),
  }),
  z.object({
    action: z.literal('approve'),
    sequenceId: z.number().int().positive(),
    subject: z.string().max(300).optional(),
    body: z.string().min(1).max(20000).optional(),
  }),
  z.object({
    action: z.literal('pause'),
    sequenceId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal('resume'),
    sequenceId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal('discard'),
    sequenceId: z.number().int().positive(),
  }),
]);

const ConfigPatchSchema = z.object({
  mode: z.enum(['copilot', 'autopilot']).optional(),
  dailyCap: z.number().int().min(1).max(200).optional(),
  autoBook: z.boolean().optional(),
  bookingUrl: z.string().max(500).optional(),
});

export async function GET() {
  const snapshot = await getAutonomySnapshot();
  return NextResponse.json({ ok: true, ...snapshot });
}

export async function POST(request: Request) {
  const parsed = ActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  if (data.action === 'enroll') {
    const res = await enrollLeadInSequence({
      contactEmail: data.contactEmail,
      contactName: data.contactName,
      leadId: data.leadId,
      campaignName: data.campaignName,
      subjectSeed: data.subjectSeed,
      mode: data.mode,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (data.action === 'approve') {
    const res = await approveAndSendSequenceStep(data.sequenceId, {
      subject: data.subject,
      body: data.body,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 409 });
  }

  const updated = await updateSequenceState(data.sequenceId, data.action);
  return NextResponse.json({ ok: Boolean(updated), sequence: updated }, { status: updated ? 200 : 404 });
}

export async function PATCH(request: Request) {
  const parsed = ConfigPatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }
  const config = await saveAutonomyConfig(parsed.data);
  return NextResponse.json({ ok: true, config });
}
