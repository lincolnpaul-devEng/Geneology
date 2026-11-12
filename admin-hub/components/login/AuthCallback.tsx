'use client';

import { useEffect, useState } from 'react';
import { BRAND } from '@/lib/brand';

/**
 * The other end of the magic link (client shell; the page under app/auth/
 * callback is the server component that mounts this). Supabase redirects here
 * with the session in a URL fragment (JS-only, by design); this shell hands
 * the token to /api/auth/session, which verifies it server-side and sets the
 * operator cookie. It is an open path — it changes no state by itself, only
 * verified tokens become cookies.
 */
export default function AuthCallback() {
  const [status, setStatus] = useState<'reading' | 'exchanging' | 'ok' | 'error'>('reading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const error = hash.get('error_description') || hash.get('error');
      const accessToken = hash.get('access_token');

      if (error) {
        setStatus('error');
        setMessage(hash.get('error_description') || String(error));
        return;
      }
      if (!accessToken) {
        setStatus('error');
        setMessage('No sign-in token found. Request a new link from the login page.');
        return;
      }

      setStatus('exchanging');
      try {
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ access_token: accessToken }),
        });
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        if (cancelled) return;
        if (res.ok) {
          setStatus('ok');
          window.location.replace('/');
        } else {
          setStatus('error');
          setMessage(body?.error || `sign-in failed (${res.status})`);
        }
      } catch {
        if (!cancelled) {
          setStatus('error');
          setMessage('could not reach the server — try again');
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="l-login" data-l="AuthCallback">
      <div className="l-login-head l-rise">
        <div className="l-eyebrow">{'// OPERATOR CONSOLE'}</div>
        <h1 className="l-login-title">
          {status === 'ok' ? 'Signing you in…' : status === 'exchanging' ? 'Verifying link…' : status === 'error' ? 'Sign-in failed' : 'Reading link…'}
        </h1>
      </div>
      <section data-l="SlabCard" className="l-card l-login-card l-rise" aria-label={`${BRAND.name} sign in`}>
        {status === 'error' ? (
          <>
            <p className="l-login-note" role="alert">{message}</p>
            <div className="l-login-actions">
              <a className="l-login-link" href="/login">Back to login</a>
            </div>
          </>
        ) : (
          <p className="l-login-note">{message || 'One moment — confirming the link against Supabase and the operator list.'}</p>
        )}
      </section>
      <p className="l-login-foot">{BRAND.name}</p>
    </main>
  );
}
