/**
 * Pure mathematical primitives for distributed API resilience, bandwidth adaptation,
 * rate limiting, failure classification, and AI/third-party cost accounting.
 */

export type CircuitState = 'closed' | 'open' | 'half_open';

export type ApiErrorClass =
  | 'timeout'
  | 'network'
  | 'rate_limit'
  | 'server_5xx'
  | 'client_4xx'
  | 'circuit_open'
  | 'aborted';

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Exponential backoff with Full Jitter:
 * sleep = Uniform(0, min(capMs, baseMs * 2^attempt))
 * Desynchronizes retry storms across concurrent callers.
 */
export function fullJitterBackoff(
  attempt: number,
  baseMs = 300,
  capMs = 15_000,
  rand: () => number = Math.random,
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const ceil = Math.min(capMs, baseMs * Math.pow(2, safeAttempt));
  const r = clamp(0, 1, rand());
  return Math.floor(r * ceil);
}

/**
 * Decorrelated Jitter backoff:
 * sleep = min(capMs, Uniform(baseMs, prevMs * 3))
 */
export function decorrelatedJitterBackoff(
  prevMs: number,
  baseMs = 300,
  capMs = 15_000,
  rand: () => number = Math.random,
): number {
  const safePrev = Math.max(baseMs, prevMs);
  const span = Math.max(1, safePrev * 3 - baseMs);
  const r = clamp(0, 1, rand());
  return Math.min(capMs, Math.floor(baseMs + r * span));
}

/**
 * Parse an HTTP `Retry-After` header (integer seconds or HTTP-date),
 * clamped to `[0, 120_000]` ms.
 */
export function parseRetryAfterMs(
  headerValue: string | null | undefined,
  nowMs = Date.now(),
): number | null {
  if (!headerValue) return null;
  const raw = headerValue.trim();
  if (!raw) return null;

  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const secs = Number(raw);
    if (!Number.isFinite(secs) || secs < 0) return null;
    return clamp(0, 120_000, Math.round(secs * 1000));
  }

  const parsedMs = Date.parse(raw);
  if (!Number.isFinite(parsedMs)) return null;
  const delta = Math.max(0, parsedMs - nowMs);
  return clamp(0, 120_000, Math.round(delta));
}

/**
 * EWMA mean & variance estimator combined with a bounded circular buffer
 * for exact empirical quantiles (`p50`, `p95`, `p99`) and adaptive timeouts.
 */
export class LatencyEstimator {
  private readonly alpha: number;
  private readonly maxSamples: number;
  private readonly ring: number[] = [];
  private cursor = 0;
  private ewmaMean = 0;
  private ewmaVar = 0;
  private sampleCount = 0;

  constructor(opts: { alpha?: number; maxSamples?: number } = {}) {
    this.alpha = clamp(0.01, 0.9, opts.alpha ?? 0.25);
    this.maxSamples = Math.max(8, Math.floor(opts.maxSamples ?? 128));
  }

  record(latencyMs: number): void {
    if (!Number.isFinite(latencyMs) || latencyMs < 0) return;
    const x = Math.round(latencyMs);

    if (this.sampleCount === 0) {
      this.ewmaMean = x;
      this.ewmaVar = 0;
    } else {
      const diff = x - this.ewmaMean;
      this.ewmaMean = this.alpha * x + (1 - this.alpha) * this.ewmaMean;
      this.ewmaVar = (1 - this.alpha) * (this.ewmaVar + this.alpha * diff * diff);
    }

    this.sampleCount += 1;
    if (this.ring.length < this.maxSamples) {
      this.ring.push(x);
    } else {
      this.ring[this.cursor] = x;
      this.cursor = (this.cursor + 1) % this.maxSamples;
    }
  }

  count(): number {
    return this.sampleCount;
  }

  mean(): number {
    return this.ewmaMean;
  }

  stdDev(): number {
    return Math.sqrt(Math.max(0, this.ewmaVar));
  }

  quantile(q: number): number {
    if (this.ring.length === 0) return 0;
    const sorted = [...this.ring].sort((a, b) => a - b);
    const clampedQ = clamp(0, 1, q);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(clampedQ * sorted.length) - 1));
    return sorted[idx];
  }

  p50(): number {
    return this.quantile(0.5);
  }

  p95(): number {
    return this.quantile(0.95);
  }

  p99(): number {
    return this.quantile(0.99);
  }

  /**
   * Compute deadline as `max(mean + 3 * stdDev, p95 * 1.5) * bandwidthMultiplier`,
   * falling back to `baseMs * bandwidthMultiplier` when fewer than 3 samples exist.
   */
  adaptiveTimeoutMs(opts: {
    baseMs: number;
    minMs?: number;
    maxMs?: number;
    bandwidthMultiplier?: number;
  }): number {
    const minMs = opts.minMs ?? 2_000;
    const maxMs = opts.maxMs ?? 60_000;
    const bw = Math.max(0.5, opts.bandwidthMultiplier ?? 1);

    if (this.ring.length < 3) {
      return Math.round(clamp(minMs, maxMs, opts.baseMs * bw));
    }

    const tailBound = Math.max(this.ewmaMean + 3 * this.stdDev(), this.p95() * 1.5);
    return Math.round(clamp(minMs, maxMs, tailBound * bw));
  }
}

export type CircuitBreakerSnapshot = {
  state: CircuitState;
  failureRate: number;
  samples: number;
  consecutiveFailures: number;
  cooldownMs: number;
  nextAttemptAt: number | null;
};

/**
 * Sliding-window Circuit Breaker with exponential cooldown backoff on failed half-open probes.
 */
export class CircuitBreaker {
  private readonly windowSize: number;
  private readonly minSamples: number;
  private readonly failureRateThreshold: number;
  private readonly consecutiveThreshold: number;
  private readonly baseCooldownMs: number;
  private readonly maxCooldownMs: number;

  private state: CircuitState = 'closed';
  private outcomes: boolean[] = [];
  private consecutiveFailures = 0;
  private currentCooldownMs: number;
  private openUntilMs = 0;
  private probeInFlight = false;

  constructor(
    opts: {
      windowSize?: number;
      minSamples?: number;
      failureRateThreshold?: number;
      consecutiveThreshold?: number;
      cooldownMs?: number;
      maxCooldownMs?: number;
    } = {},
  ) {
    this.windowSize = Math.max(5, Math.floor(opts.windowSize ?? 20));
    this.minSamples = Math.max(2, Math.floor(opts.minSamples ?? 5));
    this.failureRateThreshold = clamp(0.1, 1, opts.failureRateThreshold ?? 0.5);
    this.consecutiveThreshold = Math.max(2, Math.floor(opts.consecutiveThreshold ?? 5));
    this.baseCooldownMs = Math.max(1_000, opts.cooldownMs ?? 30_000);
    this.maxCooldownMs = Math.max(this.baseCooldownMs, opts.maxCooldownMs ?? 300_000);
    this.currentCooldownMs = this.baseCooldownMs;
  }

  private failureRate(): number {
    if (this.outcomes.length === 0) return 0;
    let fails = 0;
    for (const ok of this.outcomes) if (!ok) fails += 1;
    return fails / this.outcomes.length;
  }

  canRequest(nowMs = Date.now()): { allowed: boolean; state: CircuitState; retryAfterMs: number } {
    if (this.state === 'closed') {
      return { allowed: true, state: 'closed', retryAfterMs: 0 };
    }
    if (this.state === 'open') {
      if (nowMs >= this.openUntilMs) {
        this.state = 'half_open';
        this.probeInFlight = true;
        return { allowed: true, state: 'half_open', retryAfterMs: 0 };
      }
      return {
        allowed: false,
        state: 'open',
        retryAfterMs: Math.max(0, this.openUntilMs - nowMs),
      };
    }
    // half_open: permit one active probe at a time
    if (!this.probeInFlight) {
      this.probeInFlight = true;
      return { allowed: true, state: 'half_open', retryAfterMs: 0 };
    }
    return { allowed: false, state: 'half_open', retryAfterMs: 1_000 };
  }

  recordSuccess(_nowMs = Date.now()): void {
    this.consecutiveFailures = 0;
    this.outcomes.push(true);
    if (this.outcomes.length > this.windowSize) this.outcomes.shift();

    if (this.state === 'half_open') {
      this.state = 'closed';
      this.probeInFlight = false;
      this.currentCooldownMs = this.baseCooldownMs;
      this.outcomes = [true];
    }
  }

  recordFailure(nowMs = Date.now()): void {
    this.consecutiveFailures += 1;
    this.outcomes.push(false);
    if (this.outcomes.length > this.windowSize) this.outcomes.shift();

    if (this.state === 'half_open') {
      this.probeInFlight = false;
      this.currentCooldownMs = Math.min(this.maxCooldownMs, this.currentCooldownMs * 2);
      this.openUntilMs = nowMs + this.currentCooldownMs;
      this.state = 'open';
      return;
    }

    const hitRate =
      this.outcomes.length >= this.minSamples &&
      this.failureRate() >= this.failureRateThreshold;
    const hitConsecutive = this.consecutiveFailures >= this.consecutiveThreshold;

    if (this.state === 'closed' && (hitRate || hitConsecutive)) {
      this.state = 'open';
      this.currentCooldownMs = this.baseCooldownMs;
      this.openUntilMs = nowMs + this.currentCooldownMs;
    }
  }

  snapshot(nowMs = Date.now()): CircuitBreakerSnapshot {
    const state =
      this.state === 'open' && nowMs >= this.openUntilMs ? 'half_open' : this.state;
    return {
      state,
      failureRate: Number(this.failureRate().toFixed(3)),
      samples: this.outcomes.length,
      consecutiveFailures: this.consecutiveFailures,
      cooldownMs: this.currentCooldownMs,
      nextAttemptAt: state === 'open' ? this.openUntilMs : null,
    };
  }
}

/**
 * Continuous fractional Token Bucket for smooth client/server request pacing.
 */
export class TokenBucket {
  private readonly capacity: number;
  private readonly refillPerSec: number;
  private tokens: number;
  private lastRefillMs: number;

  constructor(opts: { capacity: number; refillPerSec: number; nowMs?: number }) {
    this.capacity = Math.max(1, opts.capacity);
    this.refillPerSec = Math.max(0.01, opts.refillPerSec);
    this.tokens = this.capacity;
    this.lastRefillMs = opts.nowMs ?? Date.now();
  }

  private refill(nowMs: number): void {
    const elapsedSec = Math.max(0, (nowMs - this.lastRefillMs) / 1000);
    this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSec);
    this.lastRefillMs = nowMs;
  }

  tryConsume(
    cost = 1,
    nowMs = Date.now(),
  ): { allowed: boolean; waitMs: number; remaining: number } {
    this.refill(nowMs);
    const needed = Math.max(0, cost);
    if (this.tokens >= needed) {
      this.tokens -= needed;
      return { allowed: true, waitMs: 0, remaining: Number(this.tokens.toFixed(3)) };
    }
    const deficit = needed - this.tokens;
    const waitMs = Math.ceil((deficit / this.refillPerSec) * 1000);
    return { allowed: false, waitMs, remaining: Number(this.tokens.toFixed(3)) };
  }
}

export function classifyHttpFailure(
  statusCode?: number | null,
  err?: unknown,
): { errorClass: ApiErrorClass; retryable: boolean } {
  if (typeof statusCode === 'number') {
    if (statusCode === 429) return { errorClass: 'rate_limit', retryable: true };
    if (statusCode === 408) return { errorClass: 'timeout', retryable: true };
    if (statusCode >= 500) return { errorClass: 'server_5xx', retryable: true };
    if (statusCode >= 400) return { errorClass: 'client_4xx', retryable: false };
  }

  const name = (err as { name?: string })?.name ?? '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  if (msg.includes('circuit') && msg.includes('open')) {
    return { errorClass: 'circuit_open', retryable: false };
  }
  if (
    name === 'TimeoutError' ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  ) {
    return { errorClass: 'timeout', retryable: true };
  }
  if (name === 'AbortError' || msg.includes('aborted')) {
    return { errorClass: 'aborted', retryable: false };
  }
  return { errorClass: 'network', retryable: true };
}

type ModelRate = { inputPer1M: number; outputPer1M: number };

const MODEL_PRICING_PER_1M: Array<[RegExp, ModelRate]> = [
  [/:free$/i, { inputPer1M: 0, outputPer1M: 0 }],
  [/^openrouter\/free$/i, { inputPer1M: 0, outputPer1M: 0 }],
  [/gpt-4o-mini/i, { inputPer1M: 0.15, outputPer1M: 0.6 }],
  [/gpt-4\.1-mini/i, { inputPer1M: 0.4, outputPer1M: 1.6 }],
  [/gpt-4\.1/i, { inputPer1M: 2.0, outputPer1M: 8.0 }],
  [/gpt-4o/i, { inputPer1M: 2.5, outputPer1M: 10.0 }],
  [/claude-(?:3[.-]5-)?sonnet|claude-sonnet-4/i, { inputPer1M: 3.0, outputPer1M: 15.0 }],
  [/claude-(?:3[.-]5-)?haiku|claude-haiku/i, { inputPer1M: 0.8, outputPer1M: 4.0 }],
  [/gemini-2\.5-flash|gemini-2\.0-flash/i, { inputPer1M: 0.15, outputPer1M: 0.6 }],
  [/gemini-2\.5-pro/i, { inputPer1M: 1.25, outputPer1M: 10.0 }],
  [/grok-3|grok-4/i, { inputPer1M: 3.0, outputPer1M: 15.0 }],
];

const PROVIDER_PER_CALL_USD: Record<string, number> = {
  resend: 0.0005,
  firecrawl: 0.005,
  serper: 0.001,
  exa: 0.005,
  google_places: 0.017,
  hunter: 0.01,
  composio: 0.0002,
  whatsapp_cloud: 0.005,
  attio: 0,
  ghl: 0,
  apify: 0.01,
  stripe: 0,
  wise: 0,
  supabase: 0,
};

/**
 * Estimate USD cost from model token rates or known per-call third-party platform rates.
 */
export function estimateApiCostUsd(input: {
  provider: string;
  model?: string | null;
  promptTokens?: number | null;
  completionTokens?: number | null;
  ok?: boolean;
}): number {
  const prompt = Math.max(0, input.promptTokens ?? 0);
  const completion = Math.max(0, input.completionTokens ?? 0);

  if (input.model && (prompt > 0 || completion > 0)) {
    const model = input.model.trim();
    const matched = MODEL_PRICING_PER_1M.find(([re]) => re.test(model));
    const rate = matched ? matched[1] : { inputPer1M: 0.5, outputPer1M: 1.5 };
    const cost = (prompt / 1_000_000) * rate.inputPer1M + (completion / 1_000_000) * rate.outputPer1M;
    return Number(cost.toFixed(6));
  }

  if (input.ok === false) return 0;
  const prov = input.provider.trim().toLowerCase();
  return PROVIDER_PER_CALL_USD[prov] ?? 0;
}
