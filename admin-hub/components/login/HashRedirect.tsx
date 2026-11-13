'use client';

import { useEffect } from 'react';

/**
 * When Supabase redirects a magic link to /login instead of /auth/callback
 * (Site URL mismatch or the redirect_to was not on the allowlist), the
 * access token lands in /login#access_token=…. This component detects that
 * and sends the browser to /auth/callback (which exchanges the token for a
 * session cookie). No state is changed here — it is a pure redirect.
 */
export function HashRedirect() {
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.includes('access_token=')) {
      window.location.replace(`/auth/callback${hash}`);
    }
  }, []);
  return null;
}
