import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fetchTedoraLeads, fetchLeadIntelligence, updateTedoraLead } from '@/lib/tedora-leads';
import { dataStore } from '@/lib/data-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/leads
 * Return all inbound leads from public.tedora_leads with their intelligence scores
 * and any logged outreach attempts.
 */
export async function GET() {
  const leads = await fetchTedoraLeads();
  const leadIds = leads.map((l) => l.id);
  const [intel, outreach] = await Promise.all([
    leadIds.length > 0 ? fetchLeadIntelligence(leadIds) : [],
    dataStore().leadOutreach.all().catch(() => []),
  ]);

  return NextResponse.json({
    leads,
    intelligence: intel,
    outreach,
  });
}

const PatchLeadSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['new', 'scheduled', 'proposal_sent', 'negotiating', 'signed', 'completed']).optional(),
  phone: z.string().trim().nullable().optional(),
  company_name: z.string().trim().nullable().optional(),
  scheduled_call: z.string().nullable().optional(),
  problem_statement: z.string().nullable().optional(),
  goals: z.string().nullable().optional(),
  budget_range: z.string().nullable().optional(),
  timeline: z.string().nullable().optional(),
});

/**
 * PATCH /api/leads
 * Update lead status, contact info, or notes.
 */
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = PatchLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload', issues: parsed.error.flatten() }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const ok = await updateTedoraLead(id, updates);
  if (!ok) {
    return NextResponse.json({ error: 'failed to update lead' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id, updates });
}
