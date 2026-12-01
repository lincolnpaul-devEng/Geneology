import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { resolveBrowserbaseApiKey } from '@/lib/connectors/browserbase';
import { DEFAULT_OPERATOR_ID, getProfileUsage } from '@/lib/shopping/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const db = dataStore();
    const [usage, apiKey] = await Promise.all([
      getProfileUsage(db, DEFAULT_OPERATOR_ID),
      resolveBrowserbaseApiKey(),
    ]);
    return NextResponse.json({
      ok: true,
      configured: Boolean(apiKey),
      ...usage,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to load profile' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { monthlyRunLimit?: unknown };
    const rawLimit = Number(body.monthlyRunLimit);
    if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 10_000) {
      return NextResponse.json(
        { ok: false, error: 'monthlyRunLimit must be a whole number between 1 and 10000' },
        { status: 400 },
      );
    }
    const db = dataStore();
    await db.shopping.patchProfile(DEFAULT_OPERATOR_ID, { monthlyRunLimit: rawLimit });
    const usage = await getProfileUsage(db, DEFAULT_OPERATOR_ID);
    return NextResponse.json({ ok: true, ...usage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to update profile' },
      { status: 500 },
    );
  }
}
