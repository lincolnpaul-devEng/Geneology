'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { OsMark, Pressable } from '@/components/legacy';

/**
 * The Tedora sign-in card: an email goes in, Supabase sends the magic link,
 * and the whitelist verdict lands either immediately (not an operator) or at
 * the callback (link verified server-side). No local password is involved.
 */
function Frame({ brandName, title, children }: { brandName: string; title: string; children: ReactNode }) {
  const [host, setHost] = useState('');
  useEffect(() => setHost(window.location.host), []);
  return (
    <main data-l="Login" className="l-login">
      <div className="l-login-head l-rise">
        <OsMark size={40} />
        <div className="l-eyebrow">{'// OPERATOR CONSOLE'}</div>
        <h1 className="l-login-title">{title}</h1>
      </div>
      <section data-l="SlabCard" className="l-card l-login-card l-rise" aria-label={`${brandName} sign in`}>
        {children}
      </section>
      <p className="l-login-foot">
        {brandName}
        {host ? ` · ${host}` : ''}
      </p>
    </main>
  );
}

export function SupabaseLogin({ brandName }: { brandName: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || state !== 'idle') return;
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), stay: true }),
      });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.ok) setState('sent');
      else {
        setState('idle');
        setError(body?.error || `sign-in failed (${res.status})`);
      }
    } catch {
      setState('idle');
      setError('could not reach the server — try again');
    }
  };

  return (
    <Frame brandName={brandName} title="Sign in to the console">
      {state === 'sent' ? (
        <>
          <p className="l-login-note">
            Check <strong>{email}</strong> for the sign-in link. Open it in this browser — the link carries the
            sign-in back to this console automatically.
          </p>
          <div className="l-login-actions">
            <Pressable tone="secondary" href="/login">
              Use a different email
            </Pressable>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <label className="l-login-note" htmlFor="operator-email">
            Enter your Tedora operator email. We send a magic link — no password, and the email must be on the
            operator list.
          </label>
          <input
            id="operator-email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={state === 'sending'}
            placeholder="you@tedoraltd.com"
            style={{
              width: '100%',
              margin: '12px 0 16px',
              padding: '10px 12px',
              fontSize: '14px',
              color: 'inherit',
              background: 'transparent',
              border: '1px solid currentColor',
              borderRadius: '8px',
            }}
          />
          {error ? (
            <p className="l-login-note" role="alert" style={{ color: '#e05252' }}>
              {error}
            </p>
          ) : null}
          <div className="l-login-actions">
            <Pressable tone="primary" type="submit" disabled={state === 'sending'}>
              {state === 'sending' ? 'Sending…' : 'Send the sign-in link'}
            </Pressable>
          </div>
        </form>
      )}
    </Frame>
  );
}
