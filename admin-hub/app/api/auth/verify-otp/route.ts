import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SESSION_COOKIE } from '@/lib/auth-gate';
import {
  clearFailures,
  clientKey,
  recordFailure,
  secureCookieFromRequest,
  sessionCookieOptions,
  throttled,
} from '@/lib/auth';
import { ensureSessionSecret, operatorFromToken, verifyOtp } from '@/lib/auth-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Verify a 6-digit OTP code from the magic-link email. The flow:
 *   1. Validate the code against Supabase Auth (/auth/v1/verify).
 *   2. Exchange the returned access token for the operator email.
 *   3. Confirm the email is on the tedora_admins whitelist.
 *   4. Mint the session cookie.
 */
export async function POST(req: Request) {
  const key = clientKey(req);
  if (throttled(key)) {
    return NextResponse.json({ error: 'too many attempts — wait a minute' }, { status: 429 });
  }

  const parsed = z
    .object({
      email: z.string().email().max(512),
      token: z.string().min(6).max(6),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid code' }, { status: 400 });

  const verified = await verifyOtp(parsed.data.email, parsed.data.token);
  if (!verified.ok) {
    recordFailure(key);
    return NextResponse.json({ error: verified.error }, { status: 401 });
  }

  // Re-verify via the standard operator gate (whitelist + token check).
  const operator = await operatorFromToken(verified.access_token);
  if (!operator.ok) {
    recordFailure(key);
    return NextResponse.json({ error: operator.error }, { status: 401 });
  }

  const secret = ensureSessionSecret();
  if (!secret) return NextResponse.json({ error: 'session could not be initialized' }, { status: 500 });

  clearFailures(key);
  const res = NextResponse.json({ ok: true, email: operator.email });
  res.cookies.set(SESSION_COOKIE, secret, sessionCookieOptions(true, secureCookieFromRequest(req)));
  return res;
}
