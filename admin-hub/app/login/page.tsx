import { Suspense } from 'react';
import { isConfigured } from '@/lib/auth';
import { supabaseAuthConfigured } from '@/lib/auth-supabase';
import { BRAND } from '@/lib/brand';
import { NoPasswordL } from '@/components/login/LoginL';
import { SupabaseLogin } from '@/components/login/SupabaseLogin';
import { StagedAuth } from '@/components/staged/StagedAuth';

export const dynamic = 'force-dynamic';

/**
 * The one page reachable without a session, and one welcome for every style
 * and brand: the Stated welcome (components/staged/) is the login — no
 * per-tree fork renders another sign-in card. A brand needing changes can
 * fork the Stated welcome itself (white-label), not route around it.
 *
 * With SUPABASE_URL + SUPABASE_ANON_KEY set, sign-in is Tedora's magic-link
 * operator login (lib/auth-supabase.ts) and no local password is expected;
 * the dormant password path only renders when no Supabase project is wired.
 *
 * When nothing is configured there is nothing to sign in to: the form cannot
 * succeed, because there is nothing to check a credential against. It says so
 * rather than showing a working-looking login box.
 *
 * It states this instead of redirecting home. The middleware fails CLOSED — if
 * its probe cannot answer it treats the host as locked and sends you here — so
 * a redirect out of this page would bounce against that and loop.
 */
export default function LoginPage() {
  if (supabaseAuthConfigured()) {
    return (
      <Suspense fallback={null}>
        <SupabaseLogin brandName={BRAND.name} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={null}>
      {isConfigured() ? <StagedAuth brandName={BRAND.name} /> : <NoPasswordL brandName={BRAND.name} />}
    </Suspense>
  );
}
