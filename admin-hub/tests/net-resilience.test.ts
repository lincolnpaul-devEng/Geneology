import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  CircuitBreaker,
  classifyHttpFailure,
  decorrelatedJitterBackoff,
  estimateApiCostUsd,
  fullJitterBackoff,
  LatencyEstimator,
  parseRetryAfterMs,
  TokenBucket,
} from '@/lib/net/math';
import {
  CircuitOpenError,
  getResilienceHealth,
  resetResilienceState,
  resilientFetch,
} from '@/lib/net/resilient-fetch';
import {
  getApiUsageLedgerSummary,
  recordApiUsage,
  resetApiUsageMemory,
} from '@/lib/net/usage-ledger';
import { makeLiveBus, streamResponse } from '@/lib/realtime/bus';
import {
  getSwrStats,
  invalidateSwr,
  MAX_SWR_ENTRIES,
  resetSwrStats,
  swr,
} from '@/lib/swr';

beforeEach(() => {
  resetResilienceState();
  resetApiUsageMemory();
  resetSwrStats();
  invalidateSwr();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('mathematical resilience primitives', () => {
  test('fullJitterBackoff and decorrelatedJitterBackoff respect bounds and randomness', () => {
    expect(fullJitterBackoff(0, 300, 15_000, () => 0)).toBe(0);
    expect(fullJitterBackoff(0, 300, 15_000, () => 0.999)).toBe(299);
    expect(fullJitterBackoff(10, 300, 15_000, () => 1)).toBe(15_000);

    const d = decorrelatedJitterBackoff(500, 300, 15_000, () => 0.5);
    expect(d).toBeGreaterThanOrEqual(300);
    expect(d).toBeLessThanOrEqual(15_000);
  });

  test('parseRetryAfterMs handles seconds, HTTP dates, and clamps to 120s', () => {
    expect(parseRetryAfterMs('5')).toBe(5000);
    expect(parseRetryAfterMs('999')).toBe(120_000);
    expect(parseRetryAfterMs('invalid')).toBeNull();
    const now = Date.parse('2026-12-03T12:00:00Z');
    expect(parseRetryAfterMs('Thu, 03 Dec 2026 12:00:12 GMT', now)).toBe(12_000);
  });

  test('LatencyEstimator computes EWMA stats, exact quantiles, and bandwidth-scaled deadlines', () => {
    const est = new LatencyEstimator({ alpha: 0.3, maxSamples: 64 });
    expect(est.adaptiveTimeoutMs({ baseMs: 10_000, bandwidthMultiplier: 2 })).toBe(20_000);

    for (const sample of [100, 120, 140, 160, 180, 200, 500, 1200]) {
      est.record(sample);
    }
    expect(est.count()).toBe(8);
    expect(est.p50()).toBe(160);
    expect(est.p95()).toBe(1200);
    expect(est.mean()).toBeGreaterThan(200);
    expect(est.stdDev()).toBeGreaterThan(100);

    const normalDeadline = est.adaptiveTimeoutMs({ baseMs: 5_000, minMs: 1_000, maxMs: 30_000, bandwidthMultiplier: 1 });
    const slow3gDeadline = est.adaptiveTimeoutMs({ baseMs: 5_000, minMs: 1_000, maxMs: 30_000, bandwidthMultiplier: 2 });
    expect(slow3gDeadline).toBeGreaterThan(normalDeadline);
    expect(slow3gDeadline).toBeLessThanOrEqual(30_000);
  });

  test('CircuitBreaker opens on failure threshold, probes after cooldown, doubles cooldown on failed probe, and closes on recovery', () => {
    const cb = new CircuitBreaker({
      windowSize: 10,
      minSamples: 5,
      failureRateThreshold: 0.6,
      consecutiveThreshold: 5,
      cooldownMs: 10_000,
      maxCooldownMs: 40_000,
    });

    const t0 = 1_000_000;
    cb.recordSuccess(t0);
    cb.recordSuccess(t0);
    cb.recordFailure(t0);
    cb.recordFailure(t0);
    cb.recordFailure(t0); // 3/5 = 60% failure rate -> opens
    expect(cb.snapshot(t0).state).toBe('open');
    expect(cb.canRequest(t0 + 5_000).allowed).toBe(false);

    // After 10s cooldown -> half_open allows probe
    const probeGate = cb.canRequest(t0 + 10_000);
    expect(probeGate).toEqual({ allowed: true, state: 'half_open', retryAfterMs: 0 });

    // Failed probe doubles cooldown to 20s
    cb.recordFailure(t0 + 10_050);
    expect(cb.snapshot(t0 + 10_050).state).toBe('open');
    expect(cb.snapshot(t0 + 10_050).cooldownMs).toBe(20_000);
    expect(cb.canRequest(t0 + 25_000).allowed).toBe(false);

    // After 20s -> half_open -> success closes circuit
    expect(cb.canRequest(t0 + 30_050).allowed).toBe(true);
    cb.recordSuccess(t0 + 30_100);
    expect(cb.snapshot(t0 + 30_100).state).toBe('closed');
    expect(cb.snapshot(t0 + 30_100).cooldownMs).toBe(10_000);
  });

  test('TokenBucket supports burst consumption and fractional time-based refill', () => {
    const bucket = new TokenBucket({ capacity: 3, refillPerSec: 2, nowMs: 1000 });
    expect(bucket.tryConsume(1, 1000).allowed).toBe(true);
    expect(bucket.tryConsume(1, 1000).allowed).toBe(true);
    expect(bucket.tryConsume(1, 1000).allowed).toBe(true);

    const denied = bucket.tryConsume(1, 1000);
    expect(denied.allowed).toBe(false);
    expect(denied.waitMs).toBe(500);

    // 500ms later at 2 tokens/sec -> +1 token refilled
    expect(bucket.tryConsume(1, 1500).allowed).toBe(true);
  });

  test('classifyHttpFailure and estimateApiCostUsd classify errors and meter token + API costs accurately', () => {
    expect(classifyHttpFailure(429)).toEqual({ errorClass: 'rate_limit', retryable: true });
    expect(classifyHttpFailure(503)).toEqual({ errorClass: 'server_5xx', retryable: true });
    expect(classifyHttpFailure(400)).toEqual({ errorClass: 'client_4xx', retryable: false });

    expect(
      estimateApiCostUsd({
        provider: 'openrouter',
        model: 'nvidia/nemotron-3.5-super-vl:free',
        promptTokens: 5000,
        completionTokens: 1000,
      }),
    ).toBe(0);

    expect(
      estimateApiCostUsd({
        provider: 'openrouter',
        model: 'openai/gpt-4o-mini',
        promptTokens: 1_000_000,
        completionTokens: 1_000_000,
      }),
    ).toBeCloseTo(0.75, 4);

    expect(estimateApiCostUsd({ provider: 'google_places', ok: true })).toBeCloseTo(0.017, 4);
    expect(estimateApiCostUsd({ provider: 'resend', ok: false })).toBe(0);
  });
});

describe('resilientFetch, retry guarantees, circuit protection, and usage ledger', () => {
  test('retries transient 503/429 on idempotent GET, coalesces concurrent identical GETs, and records usage', async () => {
    let calls = 0;
    const sleepCalls: number[] = [];
    const mockFetch = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return new Response('rate limit', { status: 429, headers: { 'Retry-After': '1' } });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-length': '11' },
      });
    });

    const [r1, r2] = await Promise.all([
      resilientFetch('https://api.serper.dev/test', {}, {
        provider: 'serper',
        operation: 'search',
        maxRetries: 2,
        fetchFn: mockFetch as unknown as typeof fetch,
        sleepFn: async (ms) => {
          sleepCalls.push(ms);
        },
      }),
      resilientFetch('https://api.serper.dev/test', {}, {
        provider: 'serper',
        operation: 'search',
        maxRetries: 2,
        fetchFn: mockFetch as unknown as typeof fetch,
        sleepFn: async (ms) => {
          sleepCalls.push(ms);
        },
      }),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(2); // 1 retry on singleflight GET, coalesced 2nd caller
    expect(sleepCalls[0]).toBeGreaterThanOrEqual(1000);

    const summary = await getApiUsageLedgerSummary({ rangeDays: 1 });
    const serper = summary.providers.find((p) => p.provider === 'serper');
    expect(serper?.calls).toBe(2);
    expect(serper?.cacheHits).toBe(0);
    expect(serper?.retries).toBe(1);
    expect(getResilienceHealth().find((h) => h.provider === 'serper')?.coalescedCount).toBe(1);
  });

  test('does NOT retry unsafe POST (Resend / WhatsApp send) and trips circuit breaker after 5 upstream 5xx failures', async () => {
    const unsafeFetch = vi.fn(async () => new Response('boom', { status: 503 }));

    for (let i = 0; i < 5; i++) {
      const res = await resilientFetch('https://api.resend.com/emails', { method: 'POST', body: '{}' }, {
        provider: 'resend',
        operation: 'email.send',
        retryOnPost: false,
        fetchFn: unsafeFetch as unknown as typeof fetch,
        sleepFn: async () => {},
      });
      expect(res.status).toBe(503);
    }

    // 5 calls with no duplicate retries
    expect(unsafeFetch).toHaveBeenCalledTimes(5);

    // 6th call immediately short-circuits without hitting network
    await expect(
      resilientFetch('https://api.resend.com/emails', { method: 'POST', body: '{}' }, {
        provider: 'resend',
        operation: 'email.send',
        retryOnPost: false,
        fetchFn: unsafeFetch as unknown as typeof fetch,
      }),
    ).rejects.toBeInstanceOf(CircuitOpenError);
    expect(unsafeFetch).toHaveBeenCalledTimes(5);
  });

  test('usage ledger aggregates AI token spend and third-party unit costs', async () => {
    recordApiUsage({
      provider: 'openrouter',
      operation: 'chat.completions',
      model: 'openai/gpt-4o-mini',
      promptTokens: 100_000,
      completionTokens: 50_000,
      latencyMs: 650,
    });
    recordApiUsage({
      provider: 'firecrawl',
      operation: 'search',
      latencyMs: 900,
      bytesIn: 24_000,
    });

    const summary = await getApiUsageLedgerSummary({ rangeDays: 1 });
    expect(summary.totals.calls).toBe(2);
    expect(summary.totals.totalTokens).toBe(150_000);
    expect(summary.totals.estimatedCostUsd).toBeGreaterThan(0.04);
  });
});

describe('upgraded SWR LRU cache & SSE bus replay/heartbeat/backoff', () => {
  test('SWR supports staleIfError rescue, tracks stats, and enforces bounded LRU capacity', async () => {
    vi.stubEnv('VITEST', '');

    let fail = false;
    const v1 = await swr(
      'net:test-key',
      { freshMs: 0, maxStaleMs: 0, staleIfError: true },
      async () => {
        if (fail) throw new Error('upstream slow');
        return { count: 42 };
      },
    );
    expect(v1).toEqual({ count: 42 });

    fail = true;
    const rescued = await swr(
      'net:test-key',
      { freshMs: 0, maxStaleMs: 0, staleIfError: true },
      async () => {
        throw new Error('upstream timeout');
      },
    );
    expect(rescued).toEqual({ count: 42 });

    for (let i = 0; i < MAX_SWR_ENTRIES + 20; i++) {
      await swr(`lru:${i}`, { freshMs: 60_000, maxStaleMs: 120_000 }, async () => i);
    }
    const stats = getSwrStats();
    expect(stats.staleIfErrorFallbacks).toBe(1);
    expect(stats.size).toBe(MAX_SWR_ENTRIES);
    expect(stats.evictions).toBeGreaterThanOrEqual(20);
  });

  test('SSE streamResponse replays missed events by Last-Event-ID and emits ping heartbeats', async () => {
    vi.useFakeTimers();
    let seqVal = 'first';
    const bus = makeLiveBus({
      funnel: { cadenceMs: 100, snapshot: async () => ({ sig: seqVal, data: seqVal }) },
    });

    // Trigger initial poll + 1 change via a temporary subscriber
    const unsubSeed = bus.subscribe(['funnel'], () => {});
    await vi.advanceTimersByTimeAsync(0); // seq 1 ("first")
    seqVal = 'second';
    await vi.advanceTimersByTimeAsync(100); // seq 2 ("second")
    unsubSeed();

    // Reconnect passing lastEventId = 1 -> should immediately replay seq 2 without duplicating seq 1
    const ctrl = new AbortController();
    const res = streamResponse(bus, ['funnel'], ctrl.signal, {
      heartbeatMs: 1000,
      lastEventId: 1,
      structuredPing: true,
    });
    const reader = res.body!.getReader();
    const dec = new TextDecoder();

    const chunk1 = dec.decode((await reader.read()).value);
    const chunk2 = dec.decode((await reader.read()).value);
    const combinedInit = chunk1 + chunk2;
    expect(combinedInit).toContain('retry: 5000');
    expect(combinedInit).toContain('id: 2');
    expect(combinedInit).toContain('"data":"second"');
    expect(combinedInit).not.toContain('"data":"first"');

    // Advance past heartbeat interval -> structured ping event emitted
    await vi.advanceTimersByTimeAsync(1050);
    const hbChunk = dec.decode((await reader.read()).value);
    expect(hbChunk).toContain('event: ping');

    ctrl.abort();
    await reader.cancel();
    expect(bus.stats().replaysSent).toBeGreaterThanOrEqual(1);
  });

  test('SSE bus applies exponential backoff after repeated snapshot errors and recovers cleanly', async () => {
    vi.useFakeTimers();
    let attempts = 0;
    let shouldFail = true;
    const bus = makeLiveBus({
      t: {
        cadenceMs: 100,
        snapshot: async () => {
          attempts += 1;
          if (shouldFail) throw new Error('flaky');
          return { sig: 'ok', data: 'recovered' };
        },
      },
    });

    const received: unknown[] = [];
    const unsub = bus.subscribe(['t'], (e) => received.push(e.data));
    await vi.advanceTimersByTimeAsync(0); // attempt 1 (consecutiveErrors=1)
    expect(attempts).toBe(1);

    await vi.advanceTimersByTimeAsync(100); // attempt 2 (consecutiveErrors=2 -> skipTicks=1)
    expect(attempts).toBe(2);

    await vi.advanceTimersByTimeAsync(100); // skipped! attempts stays 2
    expect(attempts).toBe(2);

    shouldFail = false;
    await vi.advanceTimersByTimeAsync(100); // attempt 3 -> recovers!
    expect(attempts).toBe(3);
    expect(received).toEqual(['recovered']);
    unsub();
  });
});
