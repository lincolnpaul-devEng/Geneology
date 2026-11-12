import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SESSION_COOKIE } from '@/lib/auth-gate';
import {
  checkPassword,
  clearFailures,
  clientKey,
  readAuthState,
  recordFailure,
  secureCookieFromRequest,
  sessionCookieOptions,
  throttled,
} from '@/lib/auth';
import { emailOnOperatorList, ensureSessionSecret, sendMagicLink, supabaseAuthConfigured } from '@/lib/auth-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const state = readAuthState();
  const key = clientKey(req);

  // Tedora path: identity + whitelist live in Supabase, a local password is
  // not involved. Sends the magic link after a cheap whitelist probe.
  if (supabaseAuthConfigured()) {
    if (throttled(key)) {
      return NextResponse.json({ error: 'too many attempts — wait a minute' }, { status: 429 });
    }
    const parsed = z
      .object({
        email: z.string().email().max(512),
        // "Remain in the system"; the 30-day cookie is the default everywhere.
        stay: z.boolean().optional().default(true),
      })
      .safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'invalid email' }, { status: 400 });

    if (!(await emailOnOperatorList(parsed.data.email))) {
      recordFailure(key);
      return NextResponse.json({ error: 'this email is not on the Tedora operator list' }, { status: 401 });
    }

    const secret = ensureSessionSecret();
    if (!secret) return NextResponse.json({ error: 'session could not be initialized' }, { status: 500 });

    const origin = new URL(req.url).origin;
    const sent = await sendMagicLink(parsed.data.email, `${origin}/auth/callback`);
    if (!sent.ok) return NextResponse.json({ error: sent.error }, { status: 502 });

    clearFailures(key);
    return NextResponse.json({ ok: true, otp_sent: true });
  }

  if (!state.configured || !state.sessionSecret) {
    return NextResponse.json(
      { error: 'no password is set — open the console on the machine it runs on and set one in Setup' },
      { status: 409 },
    );
  }

  if (throttled(key)) {
    return NextResponse.json({ error: 'too many attempts — wait a minute' }, { status: 429 });
  }

  const parsed = z
    .object({
      password: z.string().min(1).max(512),
      // "Remain in the system" on the Stated welcome; default true so the
      // Classic/GladOS forms (no field sent) keep the 30-day session.
      stay: z.boolean().optional().default(true),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'bad request' }, { status: 400 });

  if (!checkPassword(parsed.data.password)) {
    recordFailure(key);
    return NextResponse.json({ error: 'wrong password' }, { status: 401 });
  }

  clearFailures(key);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, state.sessionSecret, sessionCookieOptions(parsed.data.stay, secureCookieFromRequest(req)));
  return res;
}
