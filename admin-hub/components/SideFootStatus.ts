import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * One source of truth for the sidebar foot on every tree: the connector board
 * (GET /api/connections/summary), the registered company (GET /api/company;
 * the host when no company is known) and the single real sign-out action.
 * The legacy foot and the G foot both render from this — the words are the
 * OS's, the styling is each tree's own.
 */
export type Live = { up: number; total: number };

export function useSideFootStatus() {
  const [live, setLive] = useState<Live | null>(null);
  const [company, setCompany] = useState<string | null>(null);
  const [host, setHost] = useState<string | null>(null);
  useEffect(() => {
    setHost(window.location.host);
    const ctrl = new AbortController();
    fetch('/api/connections/summary', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Live | null) => {
        if (d && Number.isFinite(d.up) && Number.isFinite(d.total)) setLive({ up: d.up, total: d.total });
      })
      .catch(() => {
        /* unknown stays a dash */
      });
    fetch('/api/company', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { company: string | null } | null) => {
        if (d && typeof d.company === 'string' && d.company.trim()) setCompany(d.company.trim());
      })
      .catch(() => {
        /* unknown keeps the host line */
      });
    return () => ctrl.abort();
  }, []);
  /** A board with nothing tracked (0 out of 0) is not "active": no green, honest word. */
  const allUp = !!live && live.total > 0 && live.up === live.total;
  const someUp = !!live && live.up > 0;
  const title = live ? `${allUp ? 'ACTIVE' : someUp ? 'LIVE' : 'DOWN'}: ${live.up} out of ${live.total}` : 'Systems live: checking';
  return { host, company, live, allUp, someUp, title };
}

/**
 * Sign out: ends the session server-side (the cookie is cleared by
 * POST /api/auth/logout) and returns to the welcome screen. It says what
 * happened only, which is all a footer control should ever have to say.
 */
export type SignOutState = { out: 'idle' | 'busy' | 'error'; signOut: () => void };

export function useSignOut(): SignOutState {
  const router = useRouter();
  const [out, setOut] = useState<'idle' | 'busy' | 'error'>('idle');
  const signOut = async () => {
    if (out === 'busy') return;
    setOut('busy');
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error('not ok');
      router.replace('/login');
      router.refresh();
    } catch {
      setOut('error');
    }
  };
  return { out, signOut };
}
