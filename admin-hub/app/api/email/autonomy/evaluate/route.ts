import { NextResponse } from 'next/server';
import { resolveCred } from '@/lib/creds';
import { runWeeklySelfEvaluation } from '@/lib/email-autonomy';
import { getSetting } from '@/lib/settings-store';

export const dynamic = 'force-dynamic';

async function cronHeaderAuthorized(request: Request): Promise<boolean> {
  const provided = request.headers.get('x-cron-secret')?.trim();
  if (!provided) return true;
  const expected = ((await getSetting('EMAIL_CRON_SECRET')) || resolveCred('EMAIL_CRON_SECRET', []) || '').trim();
  return Boolean(expected && provided === expected);
}

export async function POST(request: Request) {
  if (!(await cronHeaderAuthorized(request))) {
    return NextResponse.json({ ok: false, error: 'Invalid x-cron-secret' }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { windowDays?: unknown };
  const windowDays = typeof body.windowDays === 'number' && body.windowDays > 0 ? Math.min(body.windowDays, 30) : 7;
  const result = await runWeeklySelfEvaluation({ windowDays });
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
