import { randomBytes } from 'node:crypto';
import { readEnvLocal, resolveCred, upsertEnvLocal } from '@/lib/creds';

/**
 * The Tedora operator login. Identity lives in Supabase Auth (magic link +
 * the `tedora_admins` email whitelist) — the same gate the old Tedora admin
 * dashboard enforced with `lib/isUserAdmin`. No local password storage is
 * involved: once Supabase vouches for the user, this module mints the
 * existing `glados_session` cookie value (the session secret in .env.local),
 * so the rest of the gate (middleware, CSRF, push-auth) is unchanged.
 *
 * Env keys (fresh .env.local wins, same resolution as every other connector):
 *   SUPABASE_URL              the Tedora project URL
 *   SUPABASE_ANON_KEY         publishable key — magic links + user verify
 *   SUPABASE_SERVICE_ROLE_KEY optional — used server-side only, to read the
 *                             whitelist without depending on client RLS
 */

export const SUPABASE_URL_KEY = 'SUPABASE_URL';
export const SUPABASE_ANON_KEY_NAME = 'SUPABASE_ANON_KEY';
export const SUPABASE_SERVICE_ROLE_NAME = 'SUPABASE_SERVICE_ROLE_KEY';

/* ---- configuration ---- */

export type SupabaseCreds = { url: string; anon: string; service?: string };

export function supabaseCreds(): SupabaseCreds | null {
  const url = resolveCred(SUPABASE_URL_KEY, [])?.trim().replace(/\/$/, '');
  const anon = resolveCred(SUPABASE_ANON_KEY_NAME, [])?.trim();
  if (!url || !/^https?:\/\//.test(url) || !anon) return null;
  const service = resolveCred(SUPABASE_SERVICE_ROLE_NAME, [])?.trim();
  return { url, anon, service: service || undefined };
}

export function supabaseAuthConfigured(): boolean {
  return supabaseCreds() !== null;
}

/* ---- session secret ---- */

/** The secret the session cookie must equal. Exists on its own once Supabase
 *  auth is configured, even though no password hash ever will (the Stated
 *  welcome password flow stays dormant/optional). */
export function ensureSessionSecret(): string | undefined {
  const state = readEnvLocal();
  const existing =
    state['LEGACYAI_SESSION_SECRET']?.trim() || state['GLADOS_SESSION_SECRET']?.trim() ||
    process.env.LEGACYAI_SESSION_SECRET?.trim() || process.env.GLADOS_SESSION_SECRET?.trim();
  if (existing) return existing;
  const secret = randomBytes(32).toString('hex');
  upsertEnvLocal({ [SESSION_SECRET_NAME]: secret });
  return secret;
}

const SESSION_SECRET_NAME = 'LEGACYAI_SESSION_SECRET';

/* ---- Supabase Auth calls (plain REST; no runtime dependency) ---- */

const OTP_TIMEOUT_MS = 8_000;
const VERIFY_TIMEOUT_MS = 6_000;

/**
 * Send the operator a magic link. The caller already verified the email is on
 * the tedora_admins whitelist; this function only deals with Supabase Auth.
 *
 * Strategy:
 *   1. If a service role key is present, ensure the auth user exists first
 *      via the admin API (silent upsert — no error if already there).
 *   2. Then POST /auth/v1/otp which sends the magic-link email through
 *      whatever mailer the project has configured (Resend, SMTP, etc.).
 */
export async function sendMagicLink(
  email: string,
  redirectTo: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = supabaseCreds();
  if (!creds) return { ok: false, error: 'supabase is not configured' };

  // Ensure the auth user exists (admin API, needs service role key).
  // Without this, the OTP call with create_user:false would silently
  // succeed but never send an email if the user doesn't exist yet.
  if (creds.service) {
    try {
      await fetch(`${creds.url}/auth/v1/admin/users`, {
        method: 'POST',
        headers: {
          apikey: creds.service,
          Authorization: `Bearer ${creds.service}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, email_confirm: true }),
        signal: AbortSignal.timeout(OTP_TIMEOUT_MS),
      });
      // 200 = created, 422 = already exists — both fine.
    } catch {
      // Non-fatal: the OTP call below will still try.
    }
  }

  // Send the magic-link email via the project's configured mailer.
  try {
    const res = await fetch(`${creds.url}/auth/v1/otp`, {
      method: 'POST',
      headers: {
        apikey: creds.anon,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        email_redirect_to: redirectTo,
      }),
      signal: AbortSignal.timeout(OTP_TIMEOUT_MS),
    });
    if (res.status === 429) return { ok: false, error: 'too many sign-in emails — wait a minute' };
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error_description?: string; msg?: string } | null;
      console.warn('[auth] otp failed:', res.status, body);
      return {
        ok: false,
        error:
          body?.msg ?? body?.error_description ??
          `sign-in email failed (Supabase ${res.status}) — is ${redirectTo} on the project's redirect allowlist?`,
      };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'sign-in email failed' };
  }
}

/**
 * Verify a 6-digit OTP code against Supabase Auth. Returns an access token
 * on success so the caller can mint the session cookie the same way the
 * magic-link callback does.
 */
export async function verifyOtp(
  email: string,
  token: string,
): Promise<{ ok: true; access_token: string } | { ok: false; error: string }> {
  const creds = supabaseCreds();
  if (!creds) return { ok: false, error: 'supabase is not configured' };
  try {
    const res = await fetch(`${creds.url}/auth/v1/verify`, {
      method: 'POST',
      headers: {
        apikey: creds.anon,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'email',
        email,
        token,
      }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { msg?: string; error_description?: string } | null;
      return {
        ok: false,
        error: body?.msg ?? body?.error_description ?? `verification failed (${res.status})`,
      };
    }
    const body = (await res.json()) as { access_token?: string };
    if (!body.access_token) return { ok: false, error: 'no access token in verify response' };
    return { ok: true, access_token: body.access_token };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'verification failed' };
  }
}

/** Supabase vouch: exchange an access token for the user it belongs to. */
async function supabaseUser(creds: SupabaseCreds, accessToken: string): Promise<string | null> {
  try {
    const res = await fetch(`${creds.url}/auth/v1/user`, {
      headers: { apikey: creds.anon, Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { email?: unknown };
    return typeof user.email === 'string' && user.email ? user.email : null;
  } catch {
    return null;
  }
}

/**
 * The whitelist, read server-side. With the service role key present the read
 * is unconditional; otherwise the operator's own access token carries it — the
 * exact access path the old client-side `supabase.from('tedora_admins')`
 * check used. Any error fails closed.
 */
async function whitelistSays(creds: SupabaseCreds, email: string, accessToken: string): Promise<boolean | null> {
  const apikey = creds.service ?? creds.anon;
  const bearer = creds.service ?? accessToken;
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admins?email=eq.${encodeURIComponent(email.toLowerCase())}&select=email`,
      {
        headers: { apikey, Authorization: `Bearer ${bearer}` },
        signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { email?: string }[];
    return rows.length > 0;
  } catch {
    return null;
  }
}

/**
 * The one truth for "is this access token an operator":
 *   1. Supabase confirms the token is real and returns its email.
 *   2. The whitelist confirms that email is an operator.
 * Returns the email on success, or why the token was rejected.
 */
export async function operatorFromToken(
  accessToken: string,
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const creds = supabaseCreds();
  if (!creds) return { ok: false, error: 'supabase is not configured' };
  const email = await supabaseUser(creds, accessToken);
  if (!email) return { ok: false, error: 'sign-in link expired or invalid' };
  const allowed = await whitelistSays(creds, email, accessToken);
  if (allowed === null) return { ok: false, error: 'could not read the operator list — try again' };
  if (!allowed) return { ok: false, error: 'this email is not on the Tedora operator list' };
  return { ok: true, email };
}

/**
 * Whitelist pre-check before spending an email on someone (send path).
 * Inconclusive (no policy for an unauthenticated read) → true: sending one
 * rate-limited magic link is harmless, and the definitive gate in
 * operatorFromToken still fails closed.
 */
export async function emailOnOperatorList(email: string): Promise<boolean> {
  const creds = supabaseCreds();
  if (!creds) return false;
  const rows = await whitelistSaysAnon(creds, email);
  return rows !== false;
}

/** Anonymous read of the whitelist — the same call isUserAdmin made. Null on error. */
async function whitelistSaysAnon(creds: SupabaseCreds, email: string): Promise<boolean | null> {
  if (creds.service) return whitelistSays(creds, email, '');
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_admins?email=eq.${encodeURIComponent(email.toLowerCase())}&select=email`,
      {
        headers: { apikey: creds.anon },
        signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { email?: string }[];
    return rows.length > 0;
  } catch {
    return null;
  }
}
