import { resolveCred } from '@/lib/creds';
import { getSetting, setSetting } from '@/lib/settings-store';
import {
  estimateApiCostUsd,
  LatencyEstimator,
  type ApiErrorClass,
  type CircuitState,
} from '@/lib/net/math';

export type CacheOutcome = 'miss' | 'hit' | 'stale' | 'stale_if_error' | 'coalesced';

export type ApiUsageEventInput = {
  provider: string;
  operation: string;
  model?: string | null;
  statusCode?: number | null;
  ok?: boolean;
  errorClass?: ApiErrorClass | null;
  latencyMs?: number;
  attempts?: number;
  bytesIn?: number;
  bytesOut?: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
  cacheStatus?: CacheOutcome;
  circuitState?: CircuitState;
  createdAt?: string;
};

export type StoredApiUsageEvent = {
  provider: string;
  operation: string;
  model: string | null;
  status_code: number | null;
  ok: boolean;
  error_class: string | null;
  latency_ms: number;
  attempts: number;
  bytes_in: number;
  bytes_out: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
  cache_status: CacheOutcome;
  circuit_state: string;
  created_at: string;
};

export type ProviderUsageSummary = {
  provider: string;
  calls: number;
  okCount: number;
  errors: number;
  retries: number;
  cacheHits: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  bytesIn: number;
  bytesOut: number;
  p50Ms: number;
  p95Ms: number;
  lastErrorClass: string | null;
  lastSeenAt: string;
};

export type ApiUsageSummary = {
  configured: boolean;
  rangeDays: number;
  dailyBudgetUsd: number;
  todayCostUsd: number;
  budgetUsedPct: number;
  totals: {
    calls: number;
    errors: number;
    errorRate: number;
    retries: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
    bytesIn: number;
    bytesOut: number;
  };
  providers: ProviderUsageSummary[];
  recentEvents: StoredApiUsageEvent[];
};

const MAX_RING_EVENTS = 500;
const BATCH_FLUSH_SIZE = 10;
const FLUSH_INTERVAL_MS = 5_000;
const DAILY_BUDGET_SETTING_KEY = 'api_budget:daily_usd';
const DEFAULT_DAILY_BUDGET_USD = 10;

type LedgerState = {
  ring: StoredApiUsageEvent[];
  pendingFlush: StoredApiUsageEvent[];
  flushTimer: ReturnType<typeof setTimeout> | null;
  flushing: boolean;
};

const g = globalThis as typeof globalThis & { __founderosApiUsage?: LedgerState };

function state(): LedgerState {
  return (g.__founderosApiUsage ??= {
    ring: [],
    pendingFlush: [],
    flushTimer: null,
    flushing: false,
  });
}

function supabaseRestConfig(): { url: string; key: string } | null {
  const url = (resolveCred('SUPABASE_URL', []) || resolveCred('NEXT_PUBLIC_SUPABASE_URL', []) || '')
    .trim()
    .replace(/\/$/, '');
  const key = (resolveCred('SUPABASE_SERVICE_ROLE_KEY', []) || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

/**
 * Flush buffered usage events into `public.api_usage_events`.
 * Never throws: drops/re-caps cleanly if Supabase is offline.
 */
export async function flushApiUsageQueue(): Promise<number> {
  const st = state();
  if (st.flushTimer) {
    clearTimeout(st.flushTimer);
    st.flushTimer = null;
  }
  if (st.flushing || st.pendingFlush.length === 0) return 0;

  const cfg = supabaseRestConfig();
  if (!cfg) {
    st.pendingFlush = [];
    return 0;
  }

  st.flushing = true;
  const batch = st.pendingFlush.splice(0, 50);
  try {
    const res = await fetch(`${cfg.url}/rest/v1/api_usage_events`, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      // Keep bounded tail on transient failure; never grow unbounded
      st.pendingFlush = [...batch.slice(-25), ...st.pendingFlush].slice(0, 100);
      return 0;
    }
    return batch.length;
  } catch {
    st.pendingFlush = [...batch.slice(-25), ...st.pendingFlush].slice(0, 100);
    return 0;
  } finally {
    st.flushing = false;
  }
}

/**
 * Record one AI or third-party API call in memory and queue durable persistence.
 */
export function recordApiUsage(input: ApiUsageEventInput): StoredApiUsageEvent {
  const promptTokens = Math.max(0, Math.round(input.promptTokens ?? 0));
  const completionTokens = Math.max(0, Math.round(input.completionTokens ?? 0));
  const totalTokens = Math.max(
    promptTokens + completionTokens,
    Math.round(input.totalTokens ?? 0),
  );
  const ok = input.ok ?? (typeof input.statusCode === 'number' ? input.statusCode < 400 : true);
  const estimatedCostUsd =
    typeof input.estimatedCostUsd === 'number' && Number.isFinite(input.estimatedCostUsd)
      ? Math.max(0, Number(input.estimatedCostUsd.toFixed(6)))
      : estimateApiCostUsd({
          provider: input.provider,
          model: input.model,
          promptTokens,
          completionTokens,
          ok,
        });

  const event: StoredApiUsageEvent = {
    provider: input.provider.trim().toLowerCase() || 'unknown',
    operation: input.operation.trim().slice(0, 140) || 'request',
    model: input.model?.trim().slice(0, 120) || null,
    status_code: typeof input.statusCode === 'number' ? input.statusCode : null,
    ok,
    error_class: input.errorClass ?? null,
    latency_ms: Math.max(0, Math.round(input.latencyMs ?? 0)),
    attempts: Math.max(1, Math.round(input.attempts ?? 1)),
    bytes_in: Math.max(0, Math.round(input.bytesIn ?? 0)),
    bytes_out: Math.max(0, Math.round(input.bytesOut ?? 0)),
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: totalTokens,
    estimated_cost_usd: estimatedCostUsd,
    cache_status: input.cacheStatus ?? 'miss',
    circuit_state: input.circuitState ?? 'closed',
    created_at: input.createdAt ?? new Date().toISOString(),
  };

  const st = state();
  st.ring.push(event);
  if (st.ring.length > MAX_RING_EVENTS) {
    st.ring.splice(0, st.ring.length - MAX_RING_EVENTS);
  }

  // Skip Supabase network writes under unit tests unless explicitly tested via flushApiUsageQueue
  if (process.env.VITEST !== 'true' && supabaseRestConfig()) {
    st.pendingFlush.push(event);
    if (st.pendingFlush.length >= BATCH_FLUSH_SIZE) {
      void flushApiUsageQueue();
    } else if (!st.flushTimer) {
      st.flushTimer = setTimeout(() => {
        void flushApiUsageQueue();
      }, FLUSH_INTERVAL_MS);
    }
  }

  return event;
}

export async function getApiDailyBudgetUsd(): Promise<number> {
  const raw = await getSetting(DAILY_BUDGET_SETTING_KEY).catch(() => null);
  if (!raw) return DEFAULT_DAILY_BUDGET_USD;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_DAILY_BUDGET_USD;
}

export async function setApiDailyBudgetUsd(usd: number): Promise<number> {
  const safe = Math.max(0.1, Math.min(10_000, Number(usd.toFixed(2))));
  await setSetting(DAILY_BUDGET_SETTING_KEY, String(safe));
  return safe;
}

/**
 * Aggregate AI and third-party API consumption across Supabase + unflushed memory buffer.
 */
export async function getApiUsageLedgerSummary(
  opts: { rangeDays?: number } = {},
): Promise<ApiUsageSummary> {
  const rangeDays = Math.max(1, Math.min(90, Math.floor(opts.rangeDays ?? 7)));
  const cutoffIso = new Date(Date.now() - rangeDays * 86_400_000).toISOString();
  const todayUtcPrefix = new Date().toISOString().slice(0, 10);

  const cfg = supabaseRestConfig();
  let dbEvents: StoredApiUsageEvent[] = [];
  if (cfg) {
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/api_usage_events?created_at=gte.${encodeURIComponent(cutoffIso)}&order=created_at.desc&limit=1000`,
        {
          headers: {
            apikey: cfg.key,
            Authorization: `Bearer ${cfg.key}`,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(8_000),
        },
      );
      if (res.ok) {
        const rows = (await res.json().catch(() => [])) as StoredApiUsageEvent[];
        if (Array.isArray(rows)) dbEvents = rows;
      }
    } catch {
      // Fall back cleanly to in-memory buffer
    }
  }

  const st = state();
  const cutoffMs = Date.parse(cutoffIso);
  // Include unflushed in-memory events (and all ring events if DB returned none)
  const memSource = dbEvents.length > 0 ? st.pendingFlush : st.ring;
  const merged = [...memSource.filter((e) => Date.parse(e.created_at) >= cutoffMs), ...dbEvents];

  const dailyBudgetUsd = await getApiDailyBudgetUsd();

  const byProvider = new Map<
    string,
    {
      agg: ProviderUsageSummary;
      lat: LatencyEstimator;
    }
  >();

  let totalCalls = 0;
  let totalErrors = 0;
  let totalRetries = 0;
  let totalPrompt = 0;
  let totalCompletion = 0;
  let totalTokens = 0;
  let totalCost = 0;
  let todayCost = 0;
  let totalBytesIn = 0;
  let totalBytesOut = 0;

  for (const ev of merged) {
    totalCalls += 1;
    if (!ev.ok) totalErrors += 1;
    const retryCount = Math.max(0, (ev.attempts ?? 1) - 1);
    totalRetries += retryCount;
    totalPrompt += ev.prompt_tokens ?? 0;
    totalCompletion += ev.completion_tokens ?? 0;
    totalTokens += ev.total_tokens ?? 0;
    totalCost += ev.estimated_cost_usd ?? 0;
    totalBytesIn += ev.bytes_in ?? 0;
    totalBytesOut += ev.bytes_out ?? 0;
    if ((ev.created_at ?? '').startsWith(todayUtcPrefix)) {
      todayCost += ev.estimated_cost_usd ?? 0;
    }

    let bucket = byProvider.get(ev.provider);
    if (!bucket) {
      bucket = {
        agg: {
          provider: ev.provider,
          calls: 0,
          okCount: 0,
          errors: 0,
          retries: 0,
          cacheHits: 0,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          estimatedCostUsd: 0,
          bytesIn: 0,
          bytesOut: 0,
          p50Ms: 0,
          p95Ms: 0,
          lastErrorClass: null,
          lastSeenAt: ev.created_at,
        },
        lat: new LatencyEstimator(),
      };
      byProvider.set(ev.provider, bucket);
    }

    bucket.agg.calls += 1;
    if (ev.ok) bucket.agg.okCount += 1;
    else {
      bucket.agg.errors += 1;
      if (ev.error_class) bucket.agg.lastErrorClass = ev.error_class;
    }
    bucket.agg.retries += retryCount;
    if (ev.cache_status === 'hit' || ev.cache_status === 'stale' || ev.cache_status === 'stale_if_error') {
      bucket.agg.cacheHits += 1;
    }
    bucket.agg.promptTokens += ev.prompt_tokens ?? 0;
    bucket.agg.completionTokens += ev.completion_tokens ?? 0;
    bucket.agg.totalTokens += ev.total_tokens ?? 0;
    bucket.agg.estimatedCostUsd += ev.estimated_cost_usd ?? 0;
    bucket.agg.bytesIn += ev.bytes_in ?? 0;
    bucket.agg.bytesOut += ev.bytes_out ?? 0;
    if (ev.created_at > bucket.agg.lastSeenAt) {
      bucket.agg.lastSeenAt = ev.created_at;
    }
    bucket.lat.record(ev.latency_ms ?? 0);
  }

  const providers: ProviderUsageSummary[] = Array.from(byProvider.values())
    .map(({ agg, lat }) => ({
      ...agg,
      estimatedCostUsd: Number(agg.estimatedCostUsd.toFixed(4)),
      p50Ms: lat.p50(),
      p95Ms: lat.p95(),
    }))
    .sort((a, b) => b.calls - a.calls);

  const recentEvents = [...merged]
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .slice(0, 40);

  return {
    configured: Boolean(cfg),
    rangeDays,
    dailyBudgetUsd,
    todayCostUsd: Number(todayCost.toFixed(4)),
    budgetUsedPct: Number(Math.min(100, (todayCost / dailyBudgetUsd) * 100).toFixed(1)),
    totals: {
      calls: totalCalls,
      errors: totalErrors,
      errorRate: totalCalls > 0 ? Number((totalErrors / totalCalls).toFixed(4)) : 0,
      retries: totalRetries,
      promptTokens: totalPrompt,
      completionTokens: totalCompletion,
      totalTokens,
      estimatedCostUsd: Number(totalCost.toFixed(4)),
      bytesIn: totalBytesIn,
      bytesOut: totalBytesOut,
    },
    providers,
    recentEvents,
  };
}

export function resetApiUsageMemory(): void {
  const st = state();
  if (st.flushTimer) {
    clearTimeout(st.flushTimer);
    st.flushTimer = null;
  }
  st.ring = [];
  st.pendingFlush = [];
  st.flushing = false;
}
