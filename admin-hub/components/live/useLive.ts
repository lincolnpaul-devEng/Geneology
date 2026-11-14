'use client';

/**
 * The browser half of the realtime hub: one EventSource per subscribing
 * component, pointed at /api/stream?topics=... The browser reconnects on its
 * own (the `retry` hint paces it); `connected` drops while the wire is down so
 * components can fall back to their old polling until it returns. Sample and
 * Filming previews pass `enabled: false` — a preview never opens a wire.
 */
import { useEffect, useRef, useState } from 'react';

export type LiveEvent = { topic: string; kind: 'live'; data: unknown };

/** Stable, deduplicated stream URL; null when there is nothing to watch. */
export function liveUrl(topics: readonly string[]): string | null {
  const wanted = [...new Set(topics)].filter(Boolean).sort();
  return wanted.length ? `/api/stream?topics=${encodeURIComponent(wanted.join(','))}` : null;
}

export function useLive(topics: readonly string[], onEvent: (e: LiveEvent) => void, opts: { enabled?: boolean } = {}): { connected: boolean } {
  const enabled = opts.enabled ?? true;
  const [connected, setConnected] = useState(false);
  const url = liveUrl(enabled ? topics : []);
  const handler = useRef(onEvent);
  handler.current = onEvent;
  useEffect(() => {
    if (!url) {
      setConnected(false);
      return;
    }
    const es = new EventSource(url);
    es.onopen = () => setConnected(true);
    es.onmessage = (m) => {
      try {
        handler.current(JSON.parse(m.data) as LiveEvent);
      } catch {
        /* a malformed frame never takes the page down */
      }
    };
    es.onerror = () => setConnected(false); // the browser retries; polls cover the gap
    return () => {
      es.close();
      setConnected(false);
    };
  }, [url]);
  return { connected };
}
