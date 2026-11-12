/**
 * Portfolio site settings stored in the Tedora Supabase project
 * (shared with portfolio-site). FounderOS writes via service role;
 * the public site reads with the anon key.
 */
import { resolveCred } from '@/lib/creds';

export const NEXT_OPENING_KEY = 'next_opening_at';

export type TedoraSiteCreds = { url: string; key: string };

export function tedoraSiteCreds(): TedoraSiteCreds | null {
  const url = resolveCred('SUPABASE_URL', [])?.trim().replace(/\/$/, '');
  const key = resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])?.trim();
  if (!url || !/^https?:\/\//.test(url) || !key) return null;
  return { url, key };
}

function headers(key: string): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=representation',
  };
}

export async function getNextOpeningAt(): Promise<{
  ok: boolean;
  nextOpeningAt: string | null;
  error?: string;
  configured: boolean;
}> {
  const creds = tedoraSiteCreds();
  if (!creds) {
    return {
      ok: false,
      configured: false,
      nextOpeningAt: null,
      error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured',
    };
  }
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_site_settings?key=eq.${NEXT_OPENING_KEY}&select=value,updated_at`,
      {
        headers: { apikey: creds.key, Authorization: `Bearer ${creds.key}` },
        signal: AbortSignal.timeout(6000),
        cache: 'no-store',
      },
    );
    if (res.status === 404 || res.status === 406) {
      return {
        ok: false,
        configured: true,
        nextOpeningAt: null,
        error:
          'tedora_site_settings table missing — run portfolio-site/supabase/migrations/20261112_site_settings.sql in Supabase',
      };
    }
    if (!res.ok) throw new Error(`Supabase REST ${res.status}`);
    const rows = (await res.json()) as Array<{ value: string }>;
    return {
      ok: true,
      configured: true,
      nextOpeningAt: rows[0]?.value ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      nextOpeningAt: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function setNextOpeningAt(iso: string): Promise<{
  ok: boolean;
  nextOpeningAt?: string;
  error?: string;
}> {
  const creds = tedoraSiteCreds();
  if (!creds) {
    return { ok: false, error: 'SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY not configured' };
  }
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: 'Invalid date/time' };
  }
  const value = new Date(parsed).toISOString();
  try {
    const res = await fetch(
      `${creds.url}/rest/v1/tedora_site_settings?on_conflict=key`,
      {
        method: 'POST',
        headers: headers(creds.key),
        body: JSON.stringify({
          key: NEXT_OPENING_KEY,
          value,
          updated_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Supabase REST ${res.status}: ${body.slice(0, 200)}`);
    }
    return { ok: true, nextOpeningAt: value };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
