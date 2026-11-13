import { Suspense } from 'react';
import { supabaseAuthConfigured } from '@/lib/auth-supabase';
import { BRAND } from '@/lib/brand';
import { StagedAuth } from '@/components/staged/StagedAuth';
import { HashRedirect } from '@/components/login/HashRedirect';

export const dynamic = 'force-dynamic';

/**
 * The one page reachable without a session: the Stated welcome
 * (components/staged/StagedAuth.tsx) is always the login — one animated
 * screen for every auth path.
 *
 * When SUPABASE_URL + SUPABASE_ANON_KEY are set the Stated welcome asks for
 * an email and sends the Tedora magic link. Otherwise it falls back to the
 * local operator password form.
 *
 * The middleware fails CLOSED — if its probe cannot answer it treats the host
 * as locked and sends you here — so a redirect out of this page would bounce
 * against that and loop.
 *
 * HashRedirect catches magic-link tokens that land here instead of
 * /auth/callback (Supabase Site URL mismatch) and forwards them.
 */
export default function LoginPage() {
  const mode = supabaseAuthConfigured() ? 'magic-link' : 'password';
  return (
    <Suspense fallback={null}>
      <HashRedirect />
      <StagedAuth brandName={BRAND.name} authMode={mode} />
    </Suspense>
  );
}
