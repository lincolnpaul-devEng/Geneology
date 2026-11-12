import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SESSION_COOKIE } from '@/lib/auth-gate';
import { clearFailures, clientKey, recordFailure, secureCookieFromRequest, sessionCookieOptions, throttled } from '@/lib/auth';
import { ensureSessionSecret, operatorFromToken } from '@/lib/auth-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Where the browser lands after clicking the magic link. The Supabase
 * redirect carries the access token in a URL fragment (`#access_token=…`),
 * which only the browser can read — so the fragment POSTs it here, and the
 * server re-verifies it against Supabase before minting the session cookie.
 * The cookie value is the existing session secret, so every downstream gate
 * (middleware, CSRF, push-auth) behaves exactly as before.
 */
export async function POST(req: Request) {
  const key = clientKey(req);
  if (throttled(key)) {
    return NextResponse.json({ error: 'too many attempts — wait a minute' }, { status: 429 });
  }

  const parsed = z
    .object({ access_token: z.string().min(10).max(8192) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'no access token' }, { status: 400 });

  const operator = await operatorFromToken(parsed.data.access_token);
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
