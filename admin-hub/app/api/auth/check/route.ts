import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth-gate';
import { cookieFromHeader, readAuthState, sameSecret } from '@/lib/auth';
import { ensureSessionSecret } from '@/lib/auth-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The middleware's eyes. Answers two booleans and nothing else: is a login
 * gate configured, and is the presented cookie the current session secret. Open
 * path by design — it reveals no secret and cannot change state.
 *
 * With Tedora Supabase auth (no local password), the session secret is minted
 * here on first call if missing, so `configured` and `authed` can't disagree
 * about a secret that was never written.
 */
export async function GET(req: Request) {
  let state = readAuthState();
  if (state.configured && !state.sessionSecret) {
    ensureSessionSecret();
    state = readAuthState();
  }
  const cookie = cookieFromHeader(req.headers.get('cookie'), SESSION_COOKIE);
  const authed = state.configured && !!cookie && !!state.sessionSecret && sameSecret(cookie, state.sessionSecret);
  return NextResponse.json(
    { configured: state.configured, authed },
    { headers: { 'cache-control': 'no-store' } },
  );
}
