/**
 * The realtime hub (SSE). Route handlers and pages read the store per request;
 * this module pushes changes instead: one shared poller per topic diff-checks
 * the store and broadcasts to every subscribed connection, so five open tabs
 * cost five cheap subscriptions — not five polling loops.
 *
 * Includes:
 * - Monotonic sequence IDs + bounded 32-frame ring buffer per topic for `Last-Event-ID` replay
 * - Exponential poller skip backoff after consecutive upstream errors
 * - Backpressure guard for stalled slow consumers
 * - Structured `event: ping` heartbeats alongside `: ka` keepalive comments
 */

export type LiveEvent = { topic: string; kind: 'live'; data: unknown };

export type TopicSnapshot = { sig: string; data: unknown };
export type TopicHandler = {
  /** How often the poller re-reads the store while someone is listening. */
  cadenceMs: number;
  snapshot: () => Promise<TopicSnapshot>;
};

export type SequencedFrame = {
  seq: number;
  event: LiveEvent;
};

export type LiveBusStats = {
  activeTopics: number;
  subscribers: number;
  currentSeq: number;
  eventsSent: number;
  replaysSent: number;
  backpressureDrops: number;
  pollerErrors: number;
};

type Topic = {
  handler: TopicHandler;
  subs: Set<(frame: SequencedFrame) => void>;
  timer: ReturnType<typeof setInterval> | null;
  lastSig: string | null;
  inflight: boolean;
  consecutiveErrors: number;
  skipTicks: number;
  ring: SequencedFrame[];
};

const MAX_TOPIC_RING = 32;

export type LiveBus = {
  subscribe(
    topics: readonly string[],
    emit: (e: LiveEvent) => void,
    opts?: { onFrame?: (frame: SequencedFrame) => void },
  ): () => void;
  /** One snapshot pass for one topic, now (tests and warm-up). */
  poll(topic: string): Promise<void>;
  /** Replay buffered frames whose sequence number is strictly greater than `lastEventId`. */
  replaySince(topics: readonly string[], lastEventId: number): SequencedFrame[];
  stats(): LiveBusStats;
};

export function makeLiveBus(
  handlers: Record<string, TopicHandler>,
  opts: { resolve?: (topic: string) => TopicHandler | null } = {},
): LiveBus {
  const topics = new Map<string, Topic>();
  const resolve = opts.resolve ?? (() => null);

  let seqCounter = 0;
  let eventsSent = 0;
  let replaysSent = 0;
  let backpressureDrops = 0;
  let pollerErrors = 0;

  const topicFor = (name: string): Topic | null => {
    const handler = handlers[name] ?? resolve(name);
    if (!handler) return null;
    let t = topics.get(name);
    if (!t) {
      t = {
        handler,
        subs: new Set(),
        timer: null,
        lastSig: null,
        inflight: false,
        consecutiveErrors: 0,
        skipTicks: 0,
        ring: [],
      };
      topics.set(name, t);
    }
    return t;
  };

  const poll = async (name: string, t: Topic, fromInterval = false): Promise<void> => {
    if (t.inflight || t.subs.size === 0) return;
    if (fromInterval && t.skipTicks > 0) {
      t.skipTicks -= 1;
      return;
    }

    t.inflight = true;
    try {
      const { sig, data } = await t.handler.snapshot();
      t.consecutiveErrors = 0;
      t.skipTicks = 0;
      if (sig === t.lastSig || t.subs.size === 0) return;
      t.lastSig = sig;

      seqCounter += 1;
      const frame: SequencedFrame = {
        seq: seqCounter,
        event: { topic: name, kind: 'live', data },
      };
      t.ring.push(frame);
      if (t.ring.length > MAX_TOPIC_RING) t.ring.shift();

      for (const emitFrame of [...t.subs]) {
        try {
          emitFrame(frame);
          eventsSent += 1;
        } catch {
          /* one bad subscriber never blocks the rest */
        }
      }
    } catch (err) {
      pollerErrors += 1;
      t.consecutiveErrors += 1;
      // First failure retries immediately on next cadence tick; subsequent consecutive
      // failures back off exponentially up to 8x cadence to protect slow/failing stores.
      if (t.consecutiveErrors >= 2) {
        t.skipTicks = Math.min(7, Math.pow(2, t.consecutiveErrors - 1) - 1);
      }
      console.error(`[live:${name}] snapshot failed:`, err instanceof Error ? err.message : err);
    } finally {
      t.inflight = false;
    }
  };

  const pollTopic = (name: string): Promise<void> => {
    const t = topics.get(name);
    return t ? poll(name, t, false) : Promise.resolve();
  };

  return {
    subscribe(wanted, emit, subOpts) {
      const names = [...new Set(wanted)].filter((n) => topicFor(n) !== null);
      const handler = (frame: SequencedFrame) => {
        if (subOpts?.onFrame) subOpts.onFrame(frame);
        else emit(frame.event);
      };

      for (const name of names) {
        const t = topics.get(name)!;
        t.subs.add(handler);
        // first listener on a topic: the cadence poller starts, and one immediate
        // snapshot syncs anything the page's first paint may have missed
        if (t.subs.size === 1 && !t.timer) {
          t.timer = setInterval(() => void poll(name, t, true), t.handler.cadenceMs);
          void poll(name, t, false);
        }
      }
      return () => {
        for (const name of names) {
          const t = topics.get(name);
          if (!t) continue;
          t.subs.delete(handler);
          if (t.subs.size === 0 && t.timer) {
            clearInterval(t.timer);
            t.timer = null;
            t.lastSig = null; // a re-subscribe re-syncs from scratch
            t.consecutiveErrors = 0;
            t.skipTicks = 0;
          }
        }
      };
    },
    poll: pollTopic,
    replaySince(wanted, lastEventId) {
      if (!Number.isFinite(lastEventId) || lastEventId < 0) return [];
      const frames: SequencedFrame[] = [];
      for (const name of new Set(wanted)) {
        const t = topics.get(name);
        if (!t) continue;
        for (const f of t.ring) {
          if (f.seq > lastEventId) frames.push(f);
        }
      }
      frames.sort((a, b) => a.seq - b.seq);
      replaysSent += frames.length;
      return frames;
    },
    stats() {
      let activeTopics = 0;
      let subscribers = 0;
      for (const t of topics.values()) {
        if (t.subs.size > 0) activeTopics += 1;
        subscribers += t.subs.size;
      }
      return {
        activeTopics,
        subscribers,
        currentSeq: seqCounter,
        eventsSent,
        replaysSent,
        backpressureDrops,
        pollerErrors,
      };
    },
  };
}

/**
 * The SSE response for one connection: `retry` hint, `Last-Event-ID` delta replay,
 * sequenced live frames, structured `ping` heartbeats, backpressure protection,
 * and teardown on client disconnect.
 */
export function streamResponse(
  bus: LiveBus,
  topics: readonly string[],
  signal: AbortSignal,
  opts: { heartbeatMs?: number; lastEventId?: number; structuredPing?: boolean } = {},
): Response {
  const heartbeatMs = opts.heartbeatMs ?? 15_000;
  const encoder = new TextEncoder();
  let close: () => void = () => undefined;
  let lastWrittenSeq = typeof opts.lastEventId === 'number' && opts.lastEventId >= 0 ? opts.lastEventId : 0;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const write = (chunk: string, dropIfFull = false) => {
        if (!open) return;
        if (dropIfFull && controller.desiredSize !== null && controller.desiredSize <= 0) {
          return;
        }
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          open = false;
        }
      };

      write('retry: 5000\n\n');

      // Replay missed sequenced frames on reconnect before streaming new live frames
      if (typeof opts.lastEventId === 'number' && Number.isFinite(opts.lastEventId) && opts.lastEventId >= 0) {
        for (const frame of bus.replaySince(topics, opts.lastEventId)) {
          lastWrittenSeq = Math.max(lastWrittenSeq, frame.seq);
          write(`id: ${frame.seq}\ndata: ${JSON.stringify(frame.event)}\n\n`);
        }
      }

      const emitFrame = (frame: SequencedFrame) => {
        if (typeof opts.lastEventId === 'number' && frame.seq <= lastWrittenSeq) return;
        lastWrittenSeq = Math.max(lastWrittenSeq, frame.seq);
        write(`id: ${frame.seq}\ndata: ${JSON.stringify(frame.event)}\n\n`, true);
      };

      const unsub = bus.subscribe(topics, () => undefined, { onFrame: emitFrame });

      const hb = setInterval(() => {
        const chunk = opts.structuredPing
          ? `: ka\n\nevent: ping\ndata: ${JSON.stringify({ ts: Date.now(), seq: lastWrittenSeq })}\n\n`
          : ': ka\n\n';
        write(chunk, true);
      }, heartbeatMs);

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
