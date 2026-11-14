import { NextResponse } from 'next/server';
import { z } from 'zod';
import { confirmTedoraLeadToClient, getTedoraLead } from '@/lib/tedora-leads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ConfirmOptionsSchema = z.object({
  retainer: z.boolean().optional(),
  slackChannel: z.string().trim().max(120).nullable().optional(),
  supersetProject: z.string().trim().max(200).nullable().optional(),
});

/**
 * POST /api/leads/[id]/confirm
 * Confirm a website sprint lead into the global client roster (client_confirmations).
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { id } = params;
  const lead = await getTedoraLead(id);
  if (!lead) {
    return NextResponse.json({ error: 'lead not found' }, { status: 404 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = ConfirmOptionsSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid options', issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const client = await confirmTedoraLeadToClient(id, parsed.data);
    return NextResponse.json({ ok: true, client });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
