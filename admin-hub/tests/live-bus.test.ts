import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { makeLiveBus, streamResponse, type TopicHandler, type LiveEvent } from '@/lib/realtime/bus';
import { liveUrl } from '@/components/live/useLive';

/**
 * The realtime hub (lib/realtime): one poller per topic diffs the store and
 * pushes to every subscriber; the SSE response frames those pushes. The
 * browser half (EventSource) can't run in node — its URL builder is tested
 * here instead.
 */

const handler = (sig: () => string, data: () => unknown): TopicHandler => ({
  cadenceMs: 50,
  snapshot: async () => ({ sig: sig(), data: data() }),
});

const events = (bus: ReturnType<typeof makeLiveBus>, topics: string[]): { list: LiveEvent[]; unsub: () => void } => {
  const list: LiveEvent[] = [];
  const unsub = bus.subscribe(topics, (e) => list.push(e));
  return { list, unsub };
};

describe('live bus', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test('syncs on subscribe, pushes on change, stays quiet when unchanged, stops when the last listener leaves', async () => {
    let sig = 'a';
    const bus = makeLiveBus({ t: handler(() => sig, () => ({ sig })) });
    const { list, unsub } = events(bus, ['t']);
    await vi.advanceTimersByTimeAsync(0);
    expect(list).toEqual([{ topic: 't', kind: 'live', data: { sig: 'a' } }]);
    sig = 'b';
    await vi.advanceTimersByTimeAsync(50);
    expect(list).toHaveLength(2);
    expect(list[1]).toEqual({ topic: 't', kind: 'live', data: { sig: 'b' } });
    await vi.advanceTimersByTimeAsync(200);
    expect(list).toHaveLength(2);
    unsub();
    sig = 'c';
    await vi.advanceTimersByTimeAsync(200);
    expect(list).toHaveLength(2);
  });

  test('a snapshot failure keeps the last good state and the poller alive', async () => {
    let fail = true;
    const bus = makeLiveBus({
      t: { cadenceMs: 50, snapshot: async () => (fail ? Promise.reject(new Error('db down')) : { sig: 'ok', data: 1 }) },
    });
    const { list, unsub } = events(bus, ['t']);
    await vi.advanceTimersByTimeAsync(0);
    expect(list).toHaveLength(0);
    fail = false;
    await vi.advanceTimersByTimeAsync(50);
    expect(list).toEqual([{ topic: 't', kind: 'live', data: 1 }]);
    unsub();
  });

  test('one poller serves two subscribers; dynamic chat topics resolve on demand', async () => {
    let sig = '1';
    const bus = makeLiveBus(
      { rail: handler(() => sig, () => sig) },
      { resolve: (topic) => (topic.startsWith('chat:') ? handler(() => sig, () => sig) : null) },
    );
    const a = events(bus, ['rail']);
    await vi.advanceTimersByTimeAsync(0);
    const b = events(bus, ['rail', 'chat:x']);
    await vi.advanceTimersByTimeAsync(0);
    // the first rail snapshot was a's alone; b's first frame is its new topic
    expect(a.list.map((e) => e.data)).toEqual(['1']);
    expect(b.list.map((e) => e.topic)).toEqual(['chat:x']);
    // two subscribers, one timer: a change pushes to both
    sig = '2';
    await vi.advanceTimersByTimeAsync(50);
    expect(a.list.map((e) => e.data)).toEqual(['1', '2']);
    expect(b.list.map((e) => e.data)).toEqual(['1', '2', '2']);
    b.unsub();
    a.unsub();
    await vi.advanceTimersByTimeAsync(200);
    // resubscribe re-syncs from scratch (lastSig was reset)
    const again = events(bus, ['chat:x']);
    await vi.advanceTimersByTimeAsync(0);
    expect(again.list.map((e) => e.data)).toEqual(['2']);
    again.unsub();
  });

  test('unknown topics subscribe to nothing', async () => {
    const bus = makeLiveBus({});
    const { list, unsub } = events(bus, ['nope', 'chat:']);
    await vi.advanceTimersByTimeAsync(100);
    expect(list).toHaveLength(0);
    unsub();
  });
});

describe('stream response', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test('frames: retry hint, one data frame per push, heartbeat comments, clean close on abort', async () => {
    let sig = 'a';
    const bus = makeLiveBus({ t: handler(() => sig, () => sig) });
    const ac = new AbortController();
    const res = streamResponse(bus, ['t'], ac.signal, { heartbeatMs: 100 });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    expect(res.headers.get('cache-control')).toContain('no-cache');
    const reader = res.body!.getReader();
    const chunks: string[] = [];
    const done = (async () => {
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(dec.decode(value));
      }
    })();
    await vi.advanceTimersByTimeAsync(0);
    let out = chunks.join('');
    expect(out).toContain('retry: 5000');
    expect(out).toContain('"topic":"t"');
    expect(out).toContain('"data":"a"');
    sig = 'b';
    await vi.advanceTimersByTimeAsync(150);
    out = chunks.join('');
    expect(out).toContain('"data":"b"');
    expect(out).toContain(': ka\n\n');
    ac.abort();
    await done;
    // nothing after the abort: the frames are exactly the retry + two pushes + heartbeats
    expect((out.match(/data: /g) ?? []).length).toBe(2);
  });

  test('cancel without abort tears the subscription down', async () => {
    let sig = 'a';
    const bus = makeLiveBus({ t: handler(() => sig, () => sig) });
    const res = streamResponse(bus, ['t'], new AbortController().signal);
    const reader = res.body!.getReader();
    await reader.read();
    await reader.cancel();
    sig = 'b';
    const { list } = events(bus, ['t']); // a fresh subscriber still gets pushes: the topic poller was released, not killed
    await vi.advanceTimersByTimeAsync(50);
    expect(list).toHaveLength(1);
    list.length = 0;
  });
});

describe('client url builder', () => {
  test('deduplicates, sorts, encodes; null when empty', () => {
    expect(liveUrl([])).toBeNull();
    expect(liveUrl(['rail', 'rail'])).toBe('/api/stream?topics=rail');
    expect(liveUrl(['chat:x', 'rail'])).toBe('/api/stream?topics=chat%3Ax%2Crail');
    expect(liveUrl([''])).toBeNull();
  });
});
