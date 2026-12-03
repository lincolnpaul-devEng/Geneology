import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveCred } from '@/lib/creds';
import { runDueDailyHunts } from '@/lib/lead-finder/autopilot';
import { getSetting } from '@/lib/settings-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 120;

async function cronHeaderAuthorized(request: Request): Promise<boolean> {
  const provided = request.headers.get('x-cron-secret')?.trim();
  if (!provided) return true; // session already enforced by Next middleware when cookie gate is active
  const expected = ((await getSetting('EMAIL_CRON_SECRET')) || resolveCred('EMAIL_CRON_SECRET', []) || '').trim();
  return Boolean(expected && provided === expected);
}

const RunBodySchema = z.object({
  trigger: z.enum(['cron', 'manual', 'agent']).optional().default('manual'),
  campaignId: z.number().int().positive().optional(),
  force: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  if (!(await cronHeaderAuthorized(request))) {
    return NextResponse.json({ ok: false, error: 'Invalid x-cron-secret' }, { status: 401 });
  }

  const parsed = RunBodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const result = await runDueDailyHunts(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
