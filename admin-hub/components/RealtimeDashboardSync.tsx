'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useLive } from '@/components/live/useLive';

export const DASHBOARD_REFRESH_EVENT = 'dashboard:refresh';

/**
 * Triggers a real-time refresh across all listening components and browser tabs.
 */
export function triggerDashboardRefresh(source = 'client'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DASHBOARD_REFRESH_EVENT, { detail: { source, at: Date.now() } }));
  try {
    const channel = new BroadcastChannel('dashboard_sync');
    channel.postMessage({ type: 'refresh', source, at: Date.now() });
    channel.close();
  } catch {
    /* BroadcastChannel unsupported or restricted */
  }
}

/**
 * RealtimeDashboardSync: provides instantaneous, realtime status and data updates
 * across the dashboard (similar to Vercel and Hugging Face).
 *
 * It combines:
 * 1. Immediate in-tab CustomEvent dispatching (`dashboard:refresh`)
 * 2. Cross-tab BroadcastChannel sync (`dashboard_sync`)
 * 3. Server-Sent Events (SSE) via useLive(['dashboard']) for server/agent tool changes
 * 4. Automatic refresh on tab focus / visibilitychange
 */
export function RealtimeDashboardSync() {
  const router = useRouter();
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const doRefresh = () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      try {
        router.refresh();
      } catch {
        /* router error ignored */
      }
    }, 250);
  };

  // 1. SSE realtime topic from backend
  useLive(['dashboard'], () => {
    doRefresh();
  });

  // 2. Window event & BroadcastChannel
  useEffect(() => {
    const handleEvent = () => doRefresh();
    window.addEventListener(DASHBOARD_REFRESH_EVENT, handleEvent);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('dashboard_sync');
      channel.onmessage = (event) => {
        if (event.data?.type === 'refresh') doRefresh();
      };
    } catch {
      /* ignore */
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') doRefresh();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener(DASHBOARD_REFRESH_EVENT, handleEvent);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (channel) {
        channel.close();
      }
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, []);

  return null;
}
