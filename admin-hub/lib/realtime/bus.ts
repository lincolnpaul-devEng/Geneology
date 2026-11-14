/**
 * The realtime hub (SSE). Route handlers and pages read the store per request;
 * this module pushes changes instead: one shared poller per topic diff-checks
 * the store and broadcasts to every subscribed connection, so five open tabs
 * cost five cheap subscriptions — not five polling loops.
 *
 * Transport: GET /api/stream?topics=a,b answers text/event-stream (middleware
 * still 401s unauthenticated browsers). Each frame is `data: {topic, kind,
 * data}\n\n`; a `: ka` comment every heartbeat keeps proxies from buffering.
 * The browser side is components/live/useLive.ts.
 */

export type LiveEvent = { topic: string; kind: 'live'; data: unknown };

export type TopicSnapshot = { sig: string; data: unknown };
export type TopicHandler = {
  /** How often the poller re-reads the store while someone is listening. */
  cadenceMs: number;
  snapshot: () => Promise<TopicSnapshot>;
};

type Topic = {
  handler: TopicHandler;
  subs: Set<(e: LiveEvent) => void>;
  timer: ReturnType<typeof setInterval> | null;
  lastSig: string | null;
  inflight: boolean;
};

export type LiveBus = {
  subscribe(topics: readonly string[], emit: (e: LiveEvent) => void): () => void;
  /** One snapshot pass for one topic, now (tests and warm-up). */
  poll(topic: string): Promise<void>;
};

export function makeLiveBus(handlers: Record<string, TopicHandler>, opts: { resolve?: (topic: string) => TopicHandler | null } = {}): LiveBus {
  const topics = new Map<string, Topic>();
  const resolve = opts.resolve ?? (() => null);

  const topicFor = (name: string): Topic | null => {
    const handler = handlers[name] ?? resolve(name);
    if (!handler) return null;
    let t = topics.get(name);
    if (!t) {
      t = { handler, subs: new Set(), timer: null, lastSig: null, inflight: false };
      topics.set(name, t);
    }
    return t;
  };

  const poll = async (name: string, t: Topic): Promise<void> => {
    if (t.inflight || t.subs.size === 0) return;
    t.inflight = true;
    try {
      const { sig, data } = await t.handler.snapshot();
      if (sig === t.lastSig || t.subs.size === 0) return;
      t.lastSig = sig;
      const event: LiveEvent = { topic: name, kind: 'live', data };
      for (const emit of [...t.subs]) {
        try {
          emit(event);
        } catch {
          /* one bad subscriber never blocks the rest */
        }
      }
    } catch (err) {
      // the poller keeps the last good snapshot, but a dead one must be visible
      console.error(`[live:${name}] snapshot failed:`, err instanceof Error ? err.message : err);
    } finally {
      t.inflight = false;
    }
  };

  const pollTopic = (name: string): Promise<void> => {
    const t = topics.get(name);
    return t ? poll(name, t) : Promise.resolve();
  };

  return {
    subscribe(wanted, emit) {
      const names = [...new Set(wanted)].filter((n) => topicFor(n) !== null);
      for (const name of names) {
        const t = topics.get(name)!;
        t.subs.add(emit);
        // first listener on a topic: the cadence poller starts, and one immediate
        // snapshot syncs anything the page's first paint may have missed
        if (t.subs.size === 1 && !t.timer) {
          t.timer = setInterval(() => void poll(name, t), t.handler.cadenceMs);
          void poll(name, t);
        }
      }
      return () => {
        for (const name of names) {
          const t = topics.get(name);
          if (!t) continue;
          t.subs.delete(emit);
          if (t.subs.size === 0 && t.timer) {
            clearInterval(t.timer);
            t.timer = null;
            t.lastSig = null; // a re-subscribe re-syncs from scratch
          }
        }
      };
    },
    poll: pollTopic,
  };
}

/**
 * The SSE response for one connection: `retry` hint, live frames, heartbeat
 * comments, and teardown on client disconnect (request.signal aborts when the
 * browser goes away, cancel() when the stream is dropped some other way).
 */
export function streamResponse(bus: LiveBus, topics: readonly string[], signal: AbortSignal, opts: { heartbeatMs?: number } = {}): Response {
  const heartbeatMs = opts.heartbeatMs ?? 15_000;
  const encoder = new TextEncoder();
  let close: () => void = () => undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const write = (chunk: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          open = false;
        }
      };
      write('retry: 5000\n\n');
      const unsub = bus.subscribe(topics, (e) => {
        try {
          write(`data: ${JSON.stringify(e)}\n\n`);
        } catch {
          open = false;
        }
      });
      const hb = setInterval(() => write(': ka\n\n'), heartbeatMs);
      close = () => {
        if (!open) return;
        open = false;
        clearInterval(hb);
        unsub();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      signal.addEventListener('abort', close);
    },
    cancel() {
      close();
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
