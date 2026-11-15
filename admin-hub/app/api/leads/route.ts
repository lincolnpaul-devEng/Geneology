import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  fetchTedoraLeads,
  fetchTedoraSprintApplications,
  fetchLeadIntelligence,
  updateTedoraLead,
  updateTedoraSprintApplication,
  insertTedoraLead,
  deleteTedoraLead,
} from '@/lib/tedora-leads';
import { dataStore } from '@/lib/data-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/leads
 * Return all inbound leads from public.tedora_leads and sprint applications
 * from public.tedora_sprint_applications with intelligence and outreach logs.
 */
export async function GET() {
  const [leads, sprintApplications] = await Promise.all([
    fetchTedoraLeads(),
    fetchTedoraSprintApplications(),
  ]);
  const leadIds = leads.map((l) => l.id);
  const [intel, outreach] = await Promise.all([
    leadIds.length > 0 ? fetchLeadIntelligence(leadIds) : [],
    dataStore().leadOutreach.all().catch(() => []),
  ]);

  return NextResponse.json({
    leads,
    sprint_applications: sprintApplications,
    intelligence: intel,
    outreach,
  });
}

const CreateLeadSchema = z.object({
  client_name: z.string().trim().min(1, 'Name is required'),
  client_email: z.string().trim().email('Valid email is required'),
  company_name: z.string().trim().nullable().optional(),
  phone: z.string().trim().nullable().optional(),
  goals: z.string().trim().nullable().optional(),
  problem_statement: z.string().trim().nullable().optional(),
  budget_range: z.string().trim().nullable().optional(),
  timeline: z.string().trim().nullable().optional(),
  status: z.string().trim().optional().default('new'),
  priority_label: z.enum(['Hot', 'Warm', 'Cold', 'New']).optional().default('Warm'),
});

/**
 * POST /api/leads
 * Add a new prospective client directly to public.tedora_leads.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = CreateLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload', issues: parsed.error.flatten() }, { status: 400 });
  }

  const newLead = await insertTedoraLead(parsed.data);
  if (!newLead) {
    return NextResponse.json({ error: 'failed to create prospective client' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, lead: newLead });
}

const PatchLeadSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['lead', 'sprint']).optional().default('lead'),
  status: z.string().optional(),
  whatsapp_group_status: z.string().optional(),
  admin_notes: z.string().nullable().optional(),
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
 * Update lead or sprint application status, contact info, or notes.
 */
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = PatchLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload', issues: parsed.error.flatten() }, { status: 400 });
  }

  const { id, type, ...updates } = parsed.data;

  if (type === 'sprint' || id.startsWith('sprint-')) {
    const cleanId = id.replace(/^sprint-/, '');
    const ok = await updateTedoraSprintApplication(cleanId, {
      status: updates.status,
      whatsapp_group_status: updates.whatsapp_group_status,
      admin_notes: updates.admin_notes,
    });
    if (!ok) {
      return NextResponse.json({ error: 'failed to update sprint application' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, id: cleanId, type: 'sprint', updates });
  }

  const ok = await updateTedoraLead(id, updates);
  if (!ok) {
    return NextResponse.json({ error: 'failed to update lead' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id, type: 'lead', updates });
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'missing lead id' }, { status: 400 });
  }

  const ok = await deleteTedoraLead(id);
  if (!ok) {
    return NextResponse.json({ error: 'failed to delete prospective client' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id });
}
