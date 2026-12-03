import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  deleteLeadFinderCampaign,
  getLeadFinderAutopilotSnapshot,
  patchLeadFinderCampaign,
  upsertLeadFinderCampaign,
} from '@/lib/lead-finder/autopilot';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CampaignCreateSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(2).max(120),
  icp: z.string().trim().min(3).max(400),
  locations: z.array(z.string().trim().max(120)).max(20).optional().default([]),
  offer: z.string().trim().max(400).optional(),
  lookalike_urls: z.array(z.string().trim().max(400)).max(10).optional().default([]),
  source: z.enum(['auto', 'firecrawl', 'exa', 'serper', 'google_places']).optional().default('auto'),
  daily_target: z.number().int().min(1).max(25).optional().default(5),
  min_ai_score: z.number().int().min(40).max(95).optional().default(68),
  require_reachable: z.boolean().optional().default(true),
  require_verified_email: z.boolean().optional().default(false),
  auto_enroll_sequence: z.boolean().optional().default(true),
  sequence_mode: z.enum(['copilot', 'autopilot']).optional().default('copilot'),
  enabled: z.boolean().optional().default(true),
  schedule_hour_utc: z.number().int().min(0).max(23).optional().default(6),
});

const CampaignPatchSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(2).max(120).optional(),
  icp: z.string().trim().min(3).max(400).optional(),
  locations: z.array(z.string().trim().max(120)).max(20).optional(),
  offer: z.string().trim().max(400).optional(),
  lookalike_urls: z.array(z.string().trim().max(400)).max(10).optional(),
  source: z.enum(['auto', 'firecrawl', 'exa', 'serper', 'google_places']).optional(),
  daily_target: z.number().int().min(1).max(25).optional(),
  min_ai_score: z.number().int().min(40).max(95).optional(),
  require_reachable: z.boolean().optional(),
  require_verified_email: z.boolean().optional(),
  auto_enroll_sequence: z.boolean().optional(),
  sequence_mode: z.enum(['copilot', 'autopilot']).optional(),
  enabled: z.boolean().optional(),
  schedule_hour_utc: z.number().int().min(0).max(23).optional(),
});

export async function GET() {
  try {
    const snapshot = await getLeadFinderAutopilotSnapshot();
    return NextResponse.json({ ok: true, ...snapshot });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const parsed = CampaignCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const campaign = await upsertLeadFinderCampaign(parsed.data);
    return NextResponse.json({ ok: true, campaign });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const parsed = CampaignPatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const { id, ...patch } = parsed.data;
    const campaign = await patchLeadFinderCampaign(id, patch);
    if (!campaign) {
      return NextResponse.json({ ok: false, error: 'Campaign not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, campaign });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const idNum = Number(searchParams.get('id'));
  if (!Number.isInteger(idNum) || idNum <= 0) {
    return NextResponse.json({ ok: false, error: 'Valid id query parameter required' }, { status: 400 });
  }
  try {
    const ok = await deleteLeadFinderCampaign(idNum);
    return NextResponse.json({ ok });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
