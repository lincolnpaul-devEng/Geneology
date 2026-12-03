import { NextResponse } from 'next/server';
import { resolveCred } from '@/lib/creds';
import { runAutonomyTick } from '@/lib/email-autonomy';
import { getSetting } from '@/lib/settings-store';

export const dynamic = 'force-dynamic';

async function cronHeaderAuthorized(request: Request): Promise<boolean> {
  const provided = request.headers.get('x-cron-secret')?.trim();
  if (!provided) return true; // session already enforced by Next middleware when cookie gate is active
  const expected = ((await getSetting('EMAIL_CRON_SECRET')) || resolveCred('EMAIL_CRON_SECRET', []) || '').trim();
  return Boolean(expected && provided === expected);
}

export async function POST(request: Request) {
  if (!(await cronHeaderAuthorized(request))) {
    return NextResponse.json({ ok: false, error: 'Invalid x-cron-secret' }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { limit?: unknown };
  const limit = typeof body.limit === 'number' && body.limit > 0 ? Math.min(body.limit, 40) : 30;
  const result = await runAutonomyTick({ limit });
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
