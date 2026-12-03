'use client';

import { fullJitterBackoff } from '@/lib/net/math';

type ConnectionInfo = {
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g';
  rtt?: number;
  downlink?: number;
  saveData?: boolean;
};

type CachedEntry = {
  at: number;
  value: unknown;
};

const MAX_CLIENT_CACHE = 100;
const clientCache = new Map<string, CachedEntry>();
const clientInflight = new Map<string, Promise<unknown>>();

export function getBandwidthMultiplier(): number {
  if (typeof navigator === 'undefined') return 1;
  const conn = (navigator as unknown as { connection?: ConnectionInfo }).connection;
  if (!conn) return 1;
  let mult = 1;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') mult = 3;
  else if (conn.effectiveType === '3g') mult = 1.8;
  else if (typeof conn.rtt === 'number' && conn.rtt > 600) mult = 2;
  if (conn.saveData) mult = Math.max(mult, 1.5);
  return mult;
}

function getCached<T>(key: string): CachedEntry | undefined {
  const hit = clientCache.get(key);
  if (!hit) return undefined;
  // Move to MRU position
  clientCache.delete(key);
  clientCache.set(key, hit);
  return hit;
}

function putCached(key: string, value: unknown): void {
  if (clientCache.has(key)) clientCache.delete(key);
  clientCache.set(key, { at: Date.now(), value });
  while (clientCache.size > MAX_CLIENT_CACHE) {
    const oldest = clientCache.keys().next().value;
    if (!oldest) break;
    clientCache.delete(oldest);
  }
}

export type ClientFetchOptions = {
  freshMs?: number;
  maxStaleMs?: number;
  staleIfError?: boolean;
  baseTimeoutMs?: number;
  maxRetries?: number;
  init?: RequestInit;
};

/**
 * Bandwidth-aware browser JSON fetch with:
 * - dynamic timeouts scaled to navigator.connection (3g/2g/high-RTT)
 * - bounded LRU cache + stale-while-error fallback when offline or flaky
 * - singleflight deduping for concurrent identical GETs
 * - full-jitter retry on transient network/5xx errors
 */
export async function clientFetchJson<T>(
  url: string,
  opts: ClientFetchOptions = {},
): Promise<T> {
  const method = (opts.init?.method ?? 'GET').toUpperCase();
  const isGet = method === 'GET';
  const freshMs = opts.freshMs ?? 15_000;
  const maxStaleMs = opts.maxStaleMs ?? 5 * 60_000;
  const staleIfError = opts.staleIfError ?? true;

  const cached = isGet ? getCached<T>(url) : undefined;
  if (isGet && cached && Date.now() - cached.at < freshMs) {
    return cached.value as T;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (isGet && cached && staleIfError && Date.now() - cached.at < maxStaleMs) {
      return cached.value as T;
    }
    throw new Error('Browser appears offline');
  }

  if (isGet && !opts.init?.signal) {
    const pending = clientInflight.get(url);
    if (pending) return (await pending) as T;
  }

  const bw = getBandwidthMultiplier();
  const timeoutMs = Math.round((opts.baseTimeoutMs ?? 12_000) * bw);
  const maxRetries = isGet ? Math.max(0, Math.min(3, opts.maxRetries ?? 2)) : 0;

  const run = async (): Promise<T> => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          ...(opts.init ?? {}),
          signal: ctrl.signal,
        });
        clearTimeout(timer);

        if (res.ok) {
          const data = (await res.json()) as T;
          if (isGet) putCached(url, data);
          return data;
        }

        const retryable = res.status === 429 || res.status === 408 || res.status >= 500;
        const err = new Error(`HTTP ${res.status}`);
        if (!retryable || attempt >= maxRetries) throw err;
        lastErr = err;
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        const abortedByCaller = opts.init?.signal?.aborted;
        if (abortedByCaller || attempt >= maxRetries) break;
      }
      await new Promise<void>((r) => setTimeout(r, fullJitterBackoff(attempt, 350, 6_000)));
    }

    if (isGet && cached && staleIfError && Date.now() - cached.at < maxStaleMs) {
      return cached.value as T;
    }
    throw lastErr instanceof Error ? lastErr : new Error('Request failed');
  };

  if (isGet && !opts.init?.signal) {
    const promise = run().finally(() => {
      clientInflight.delete(url);
    });
    clientInflight.set(url, promise);
    return promise;
  }

  return run();
}
