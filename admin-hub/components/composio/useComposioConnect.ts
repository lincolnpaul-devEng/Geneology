'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Client-side hook for Composio OAuth connections. When the integration
 * has a Composio toolkit mapping, the "Connect" button calls our API
 * which returns a redirect URL to Composio's hosted auth page.
 */
export function useComposioConnect(slug: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/composio/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          // Use a stable userId — the org identifier. In a multi-user setup
          // this should be the logged-in user's email or id. For now we use
          // a generic org-level id since admin-hub is a single-operator app.
          userId: 'tedora-admin',
        }),
      });
      const body = await res.json() as { ok: boolean; redirectUrl?: string; error?: string };
      if (!body.ok || !body.redirectUrl) {
        throw new Error(body.error ?? 'Failed to start connection');
      }
      // Navigate in the same tab so OAuth redirects directly back to /integrations?connected=...
      window.location.assign(body.redirectUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connection failed');
    } finally {
      setBusy(false);
    }
  }, [slug]);

  const disconnect = useCallback(async (accountId: string) => {
    setBusy(true);
    setError(null);
    try {
      await fetch(`/api/composio/accounts/${accountId}`, { method: 'DELETE' });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Disconnect failed');
    } finally {
      setBusy(false);
    }
  }, [router]);

  return { connect, disconnect, busy, error, setError };
}
