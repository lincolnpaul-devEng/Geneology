'use client';

/**
 * The browser half of the realtime hub: multiplexed across all active hooks
 * into a single EventSource per tab (`components/live/live-client.ts`), with
 * `Last-Event-ID` delta replay, heartbeat timeout detection, and full-jitter
 * exponential reconnect backoff. Sample and Filming previews pass `enabled: false`.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { getLiveClient, type LiveConnectionState, type LiveEvent } from './live-client';

export type { LiveConnectionState, LiveEvent };

/** Stable, deduplicated stream URL; null when there is nothing to watch. */
export function liveUrl(topics: readonly string[]): string | null {
  const wanted = [...new Set(topics)].filter(Boolean).sort();
  return wanted.length ? `/api/stream?topics=${encodeURIComponent(wanted.join(','))}` : null;
}

export function useLive(
  topics: readonly string[],
  onEvent: (e: LiveEvent) => void,
  opts: { enabled?: boolean } = {},
): { connected: boolean; state: LiveConnectionState; reconnectAttempts: number } {
  const enabled = opts.enabled ?? true;
  const urlKey = useMemo(() => liveUrl(enabled ? topics : []) ?? '', [enabled, topics]);
  const [state, setState] = useState<LiveConnectionState>('idle');
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    if (!urlKey) {
      setState('idle');
      setReconnectAttempts(0);
      return;
    }

    const wanted = [...new Set(topics)].filter(Boolean);
    return getLiveClient().subscribe(
      wanted,
      (ev) => handler.current(ev),
      (nextState, attempts) => {
        setState(nextState);
        setReconnectAttempts(attempts);
      },
    );
    // `urlKey` uniquely captures the sorted topic set and enabled flag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlKey]);

  return {
    connected: state === 'connected',
    state,
    reconnectAttempts,
  };
}
