'use client';

import { fullJitterBackoff } from '@/lib/net/math';

export type LiveEvent = { topic: string; kind: 'live'; data: unknown };
export type LiveConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline';

type Subscriber = {
  topics: Set<string>;
  onEvent: (e: LiveEvent) => void;
  onState: (state: LiveConnectionState, attempts: number) => void;
};

const HEARTBEAT_TIMEOUT_MS = 35_000;

/**
 * Multiplexed singleton SSE browser client:
 * coerces all component topic subscriptions into ONE EventSource per browser tab,
 * tracks Last-Event-ID for delta replay, runs a heartbeat watchdog against half-open
 * sockets, and backs off reconnects with full jitter.
 */
class LiveStreamClient {
  private subs = new Set<Subscriber>();
  private es: EventSource | null = null;
  private activeKey = '';
  private lastEventId = -1;
  private state: LiveConnectionState = 'idle';
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconcileTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private listenersBound = false;

  private bindWindowListeners(): void {
    if (this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = true;
    window.addEventListener('online', () => {
      this.reconnectAttempts = 0;
      this.scheduleReconcile(true);
    });
    window.addEventListener('offline', () => {
      this.closeSocket();
      this.setState('offline');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.subs.size > 0 && !this.es) {
        this.reconnectAttempts = 0;
        this.scheduleReconcile(true);
      }
    });
  }

  private setState(next: LiveConnectionState): void {
    this.state = next;
    for (const s of this.subs) {
      try {
        s.onState(next, this.reconnectAttempts);
      } catch {
        // ignore subscriber errors
      }
    }
  }

  private clearWatchdog(): void {
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private resetWatchdog(): void {
    this.clearWatchdog();
    if (!this.es) return;
    this.watchdogTimer = setTimeout(() => {
      // Stalled/half-open stream on flaky bandwidth: tear down and reconnect with jitter
      this.closeSocket();
      this.scheduleReconnect();
    }, HEARTBEAT_TIMEOUT_MS);
  }

  private closeSocket(): void {
    this.clearWatchdog();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.es) {
      this.es.close();
      this.es = null;
    }
    this.activeKey = '';
  }

  private desiredTopics(): string[] {
    const all = new Set<string>();
    for (const s of this.subs) {
      for (const t of s.topics) {
        if (t) all.add(t);
      }
    }
    return [...all].sort().slice(0, 8);
  }

  private scheduleReconcile(immediate = false): void {
    if (this.reconcileTimer) {
      clearTimeout(this.reconcileTimer);
      this.reconcileTimer = null;
    }
    if (immediate) {
      this.reconcile();
      return;
    }
    // Micro-debounce lets sibling mounting components merge into a single handshake
    this.reconcileTimer = setTimeout(() => {
      this.reconcileTimer = null;
      this.reconcile();
    }, 25);
  }

  private scheduleReconnect(): void {
    if (this.subs.size === 0) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setState('offline');
      return;
    }
    this.reconnectAttempts += 1;
    this.setState('reconnecting');
    const waitMs = Math.max(500, fullJitterBackoff(this.reconnectAttempts - 1, 1_000, 30_000));
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconcile(true);
    }, waitMs);
  }

  private reconcile(forceNew = false): void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    this.bindWindowListeners();

    const topics = this.desiredTopics();
    if (topics.length === 0) {
      this.closeSocket();
      this.reconnectAttempts = 0;
      this.setState('idle');
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.closeSocket();
      this.setState('offline');
      return;
    }

    const key = topics.join(',');
    if (!forceNew && this.es && this.activeKey === key) {
      return;
    }

    this.closeSocket();
    this.activeKey = key;
    this.setState(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const base = `/api/stream?topics=${encodeURIComponent(key)}&ping=1`;
    const url = this.lastEventId >= 0 ? `${base}&lastEventId=${this.lastEventId}` : base;

    const es = new EventSource(url);
    this.es = es;
    this.resetWatchdog();

    es.onopen = () => {
      if (this.es !== es) return;
      this.reconnectAttempts = 0;
      this.setState('connected');
      this.resetWatchdog();
    };

    es.addEventListener('ping', (m: MessageEvent) => {
      if (this.es !== es) return;
      this.resetWatchdog();
      try {
        const payload = JSON.parse(String(m.data)) as { seq?: number };
        if (typeof payload.seq === 'number' && payload.seq > this.lastEventId) {
          this.lastEventId = payload.seq;
        }
      } catch {
        // ignore malformed ping
      }
    });

    es.onmessage = (m: MessageEvent) => {
      if (this.es !== es) return;
      this.resetWatchdog();
      if (m.lastEventId) {
        const parsed = Number(m.lastEventId);
        if (Number.isFinite(parsed) && parsed > this.lastEventId) {
          this.lastEventId = parsed;
        }
      }
      try {
        const ev = JSON.parse(String(m.data)) as LiveEvent;
        for (const s of [...this.subs]) {
          if (s.topics.has(ev.topic)) {
            try {
              s.onEvent(ev);
            } catch {
              // ignore bad subscriber
            }
          }
        }
      } catch {
        /* malformed frame never crashes the client */
      }
    };

    es.onerror = () => {
      if (this.es !== es) return;
      // Close native EventSource and drive jittered reconnect ourselves so concurrent
      // failures across tabs do not thundering-herd the server at fixed 5s intervals.
      this.closeSocket();
      this.scheduleReconnect();
    };
  }

  subscribe(
    topics: readonly string[],
    onEvent: (e: LiveEvent) => void,
    onState: (state: LiveConnectionState, attempts: number) => void,
  ): () => void {
    const clean = [...new Set(topics)].filter(Boolean);
    if (clean.length === 0) {
      onState('idle', 0);
      return () => undefined;
    }

    const sub: Subscriber = {
      topics: new Set(clean),
      onEvent,
      onState,
    };
    this.subs.add(sub);
    onState(this.state, this.reconnectAttempts);
    this.scheduleReconcile();

    return () => {
      this.subs.delete(sub);
      this.scheduleReconcile();
    };
  }
}

const g = globalThis as typeof globalThis & { __founderosLiveClient?: LiveStreamClient };

export function getLiveClient(): LiveStreamClient {
  return (g.__founderosLiveClient ??= new LiveStreamClient());
}
