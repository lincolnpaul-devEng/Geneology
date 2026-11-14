import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendEmailToLead, getTedoraLead } from '@/lib/tedora-leads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const EmailSchema = z.object({
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(20000),
  mode: z.enum(['composio', 'gsend', 'mailto']).optional(),
  toEmail: z.string().trim().email().optional(),
});

/**
 * POST /api/leads/[id]/email
 * Dispatch or prepare an email to a website lead, recording the attempt in CRM outreach.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { id } = params;
  const lead = await getTedoraLead(id);
  if (!lead) {
    return NextResponse.json({ error: 'lead not found' }, { status: 404 });
  }

  const json = await req.json().catch(() => null);
  const parsed = EmailSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid email payload', issues: parsed.error.flatten() }, { status: 400 });
  }

  const { subject, body, mode, toEmail } = parsed.data;
  const targetEmail = toEmail || lead.client_email;

  const result = await sendEmailToLead({
    leadId: id,
    toEmail: targetEmail,
    subject,
    body,
    mode,
  });

  return NextResponse.json(result);
}
