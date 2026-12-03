'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';

/**
 * Handles the OAuth return leg on `/integrations?connected=<slug>`:
 * calls POST /api/composio/sync so the newly linked account is settled,
 * persisted into founderos.settings, and immediately reflected across reloads.
 */
export function ComposioReturnSync() {
  const router = useRouter();
  const { toast } = useToast();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const connected = url.searchParams.get('connected')?.trim();
    if (!connected) return;

    handled.current = true;
    const connectedAccountId =
      url.searchParams.get('connectedAccountId')?.trim() ||
      url.searchParams.get('connected_account_id')?.trim() ||
      undefined;
    const oauthStatus = url.searchParams.get('status')?.trim().toLowerCase();

    url.searchParams.delete('connected');
    url.searchParams.delete('connectedAccountId');
    url.searchParams.delete('connected_account_id');
    url.searchParams.delete('status');
    window.history.replaceState(window.history.state, '', url);

    if (oauthStatus && (oauthStatus === 'failed' || oauthStatus === 'error' || oauthStatus === 'cancelled')) {
      toast({ text: `Connection for ${connected} was cancelled or failed.`, tone: 'err', ms: 5000 });
      return;
    }

    fetch('/api/composio/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: connected, connectedAccountId }),
    })
      .then((r) => r.json())
      .then((body: { ok?: boolean; account?: { status?: string } | null }) => {
        if (body.ok && body.account?.status === 'ACTIVE') {
          toast({ text: `${connected} connected and saved.`, tone: 'ok', ms: 4000 });
        } else {
          toast({
            text: `Synced integrations — ${connected} is still pending confirmation.`,
            tone: 'ok',
            ms: 4500,
          });
        }
        router.refresh();
      })
      .catch(() => {
        toast({ text: `Could not confirm ${connected} connection yet.`, tone: 'err', ms: 5000 });
      });
  }, [router, toast]);

  return null;
}
