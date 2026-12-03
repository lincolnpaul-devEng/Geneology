import {
  CircuitBreaker,
  classifyHttpFailure,
  fullJitterBackoff,
  LatencyEstimator,
  parseRetryAfterMs,
  TokenBucket,
  type ApiErrorClass,
  type CircuitBreakerSnapshot,
} from '@/lib/net/math';
import { recordApiUsage } from '@/lib/net/usage-ledger';

export class CircuitOpenError extends Error {
  readonly provider: string;
  readonly retryAfterMs: number;
  constructor(provider: string, retryAfterMs: number) {
    super(`Circuit open for ${provider} (retry in ${Math.ceil(retryAfterMs / 1000)}s)`);
    this.name = 'CircuitOpenError';
    this.provider = provider;
    this.retryAfterMs = retryAfterMs;
  }
}

export type ResilientFetchOptions = {
  provider: string;
  operation: string;
  model?: string | null;
  /** Allow retrying POST/PUT/PATCH calls only when upstream action is safely idempotent (e.g., search/LLM chat). */
  retryOnPost?: boolean;
  maxRetries?: number;
  baseTimeoutMs?: number;
  minTimeoutMs?: number;
  maxTimeoutMs?: number;
  /** Optional token bucket capacity + steady refill rate per provider. */
  rateLimit?: { capacity: number; refillPerSec: number };
  /** Custom sleep function (useful in unit tests). */
  sleepFn?: (ms: number) => Promise<void>;
  /** Custom fetch override (defaults to global `fetch`). */
  fetchFn?: typeof fetch;
};

export type ProviderResilienceHealth = {
  provider: string;
  circuit: CircuitBreakerSnapshot;
  samples: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  meanMs: number;
  stdDevMs: number;
  coalescedCount: number;
};

type ProviderControl = {
  breaker: CircuitBreaker;
  latency: LatencyEstimator;
  bucket?: TokenBucket;
  inflightGets: Map<string, Promise<Response>>;
  coalescedCount: number;
};

const g = globalThis as typeof globalThis & {
  __founderosResilience?: Map<string, ProviderControl>;
};

function registry(): Map<string, ProviderControl> {
  return (g.__founderosResilience ??= new Map());
}

function controlFor(
  provider: string,
  rateLimit?: { capacity: number; refillPerSec: number },
): ProviderControl {
  const reg = registry();
  const key = provider.trim().toLowerCase() || 'unknown';
  let ctrl = reg.get(key);
  if (!ctrl) {
    ctrl = {
      breaker: new CircuitBreaker(),
      latency: new LatencyEstimator(),
      bucket: rateLimit ? new TokenBucket(rateLimit) : undefined,
      inflightGets: new Map(),
      coalescedCount: 0,
    };
    reg.set(key, ctrl);
  } else if (rateLimit && !ctrl.bucket) {
    ctrl.bucket = new TokenBucket(rateLimit);
  }
  return ctrl;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function bodyByteLength(body: RequestInit['body']): number {
  if (!body) return 0;
  if (typeof body === 'string') return Buffer.byteLength(body, 'utf8');
  if (body instanceof Uint8Array) return body.byteLength;
  if (body instanceof ArrayBuffer) return body.byteLength;
  return 0;
}

function combineSignals(
  callerSignal: AbortSignal | null | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cleanup: () => void; timedOut: () => boolean } {
  const ctrl = new AbortController();
  let didTimeout = false;

  const timer = setTimeout(() => {
    didTimeout = true;
    ctrl.abort(new Error(`Request timed out after ${timeoutMs}ms`));
  }, timeoutMs);

  const onCallerAbort = () => {
    ctrl.abort(callerSignal?.reason);
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      ctrl.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  return {
    signal: ctrl.signal,
    timedOut: () => didTimeout,
    cleanup: () => {
      clearTimeout(timer);
      if (callerSignal) {
        callerSignal.removeEventListener('abort', onCallerAbort);
      }
    },
  };
}

/**
 * Adaptive, circuit-broken, jitter-retried, singleflight-coalesced fetch wrapper
 * that meters latency, bytes, errors, and cost per provider.
 */
export async function resilientFetch(
  url: string | URL,
  init: RequestInit = {},
  opts: ResilientFetchOptions,
): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const ctrl = controlFor(opts.provider, opts.rateLimit);
  const fetchImpl =
    opts.fetchFn ??
    ((u: RequestInfo | URL, i?: RequestInit) => globalThis.fetch(u, i));
  const sleep = opts.sleepFn ?? defaultSleep;
  const targetUrl = typeof url === 'string' ? url : url.toString();

  // Singleflight dedupe for safe concurrent GET/HEAD calls
  const canCoalesce = (method === 'GET' || method === 'HEAD') && !init.signal;
  const inflightKey = canCoalesce ? `${method}:${targetUrl}` : null;
  if (inflightKey) {
    const existing = ctrl.inflightGets.get(inflightKey);
    if (existing) {
      ctrl.coalescedCount += 1;
      const res = await existing;
      recordApiUsage({
        provider: opts.provider,
        operation: opts.operation,
        model: opts.model,
        statusCode: res.status,
        ok: res.ok,
        latencyMs: 0,
        attempts: 1,
        cacheStatus: 'coalesced',
        circuitState: ctrl.breaker.snapshot().state,
      });
      return res.clone();
    }
  }

  const execute = async (): Promise<Response> => {
    const bytesOut = bodyByteLength(init.body);
    const t0 = Date.now();

    // Circuit check
    const gate = ctrl.breaker.canRequest();
    if (!gate.allowed) {
      recordApiUsage({
        provider: opts.provider,
        operation: opts.operation,
        model: opts.model,
        ok: false,
        errorClass: 'circuit_open',
        latencyMs: 0,
        attempts: 0,
        bytesOut,
        circuitState: gate.state,
      });
      throw new CircuitOpenError(opts.provider, gate.retryAfterMs);
    }

    // Optional token bucket pacing
    if (ctrl.bucket) {
      const tokenCheck = ctrl.bucket.tryConsume(1);
      if (!tokenCheck.allowed && tokenCheck.waitMs > 0) {
        await sleep(Math.min(tokenCheck.waitMs, 5_000));
      }
    }

    const isIdempotent = method === 'GET' || method === 'HEAD' || Boolean(opts.retryOnPost);
    const maxRetries = isIdempotent ? Math.max(0, Math.min(5, opts.maxRetries ?? 2)) : 0;

    let attempts = 0;
    let lastStatus: number | null = null;
    let lastErrorClass: ApiErrorClass | null = null;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      attempts += 1;
      const timeoutMs = ctrl.latency.adaptiveTimeoutMs({
        baseMs: opts.baseTimeoutMs ?? 12_000,
        minMs: opts.minTimeoutMs ?? 2_500,
        maxMs: opts.maxTimeoutMs ?? 45_000,
      });
      const combined = combineSignals(init.signal, timeoutMs);

      try {
        const res = await fetchImpl(targetUrl, {
          ...init,
          signal: combined.signal,
        });
        combined.cleanup();
        lastStatus = res.status;

        if (res.ok) {
          const totalMs = Date.now() - t0;
          ctrl.latency.record(totalMs);
          ctrl.breaker.recordSuccess();
          const contentLen = Number(res.headers.get('content-length') ?? 0);
          const bytesIn = Number.isFinite(contentLen) && contentLen > 0 ? contentLen : 0;

          // Do not double-record OpenRouter/AI usage here if caller handles token metering;
          // callers pass skipUsageRecord? No — instead log basic transport metric only when not token-metered,
          // OR always record transport and pass tokens when available via recordApiUsage.
          if (opts.provider !== 'openrouter') {
            recordApiUsage({
              provider: opts.provider,
              operation: opts.operation,
              model: opts.model,
              statusCode: res.status,
              ok: true,
              latencyMs: totalMs,
              attempts,
              bytesIn,
              bytesOut,
              circuitState: ctrl.breaker.snapshot().state,
            });
          }
          return res;
        }

        const classified = classifyHttpFailure(res.status);
        lastErrorClass = classified.errorClass;

        if (!classified.retryable || attempt >= maxRetries) {
          // 4xx client errors (except 429/408) reflect bad input rather than upstream outage
          if (classified.errorClass !== 'client_4xx') {
            ctrl.breaker.recordFailure();
          }
          recordApiUsage({
            provider: opts.provider,
            operation: opts.operation,
            model: opts.model,
            statusCode: res.status,
            ok: false,
            errorClass: lastErrorClass,
            latencyMs: Date.now() - t0,
            attempts,
            bytesOut,
            circuitState: ctrl.breaker.snapshot().state,
          });
          return res;
        }

        const retryAfter = parseRetryAfterMs(res.headers.get('retry-after'));
        const delayMs =
          retryAfter !== null
            ? Math.max(retryAfter, fullJitterBackoff(attempt, 300, 5_000))
            : fullJitterBackoff(attempt, 300, 8_000);
        // Drain body so sockets can be reused cleanly
        await res.arrayBuffer().catch(() => {});
        await sleep(delayMs);
      } catch (err) {
        const timedOut = combined.timedOut();
        combined.cleanup();
        lastErr = timedOut ? new Error(`Request timed out after ${timeoutMs}ms`) : err;
        const classified = classifyHttpFailure(null, lastErr);
        lastErrorClass = timedOut ? 'timeout' : classified.errorClass;

        if (!classified.retryable || attempt >= maxRetries) {
          if (lastErrorClass !== 'aborted') {
            ctrl.breaker.recordFailure();
          }
          recordApiUsage({
            provider: opts.provider,
            operation: opts.operation,
            model: opts.model,
            statusCode: lastStatus,
            ok: false,
            errorClass: lastErrorClass,
            latencyMs: Date.now() - t0,
            attempts,
            bytesOut,
            circuitState: ctrl.breaker.snapshot().state,
          });
          throw lastErr;
        }

        await sleep(fullJitterBackoff(attempt, 300, 8_000));
      }
    }

    throw lastErr ?? new Error(`Request failed (${opts.provider}:${opts.operation})`);
  };

  if (inflightKey) {
    const p = execute().finally(() => {
      ctrl.inflightGets.delete(inflightKey);
    });
    ctrl.inflightGets.set(inflightKey, p);
    const res = await p;
    return res.clone();
  }

  return execute();
}

export function getResilienceHealth(): ProviderResilienceHealth[] {
  const reg = registry();
  return Array.from(reg.entries())
    .map(([provider, ctrl]) => ({
      provider,
      circuit: ctrl.breaker.snapshot(),
      samples: ctrl.latency.count(),
      p50Ms: ctrl.latency.p50(),
      p95Ms: ctrl.latency.p95(),
      p99Ms: ctrl.latency.p99(),
      meanMs: Math.round(ctrl.latency.mean()),
      stdDevMs: Math.round(ctrl.latency.stdDev()),
      coalescedCount: ctrl.coalescedCount,
    }))
    .sort((a, b) => b.samples - a.samples);
}

export function resetResilienceState(): void {
  registry().clear();
}
