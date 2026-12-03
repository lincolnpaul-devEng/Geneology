/**
 * Bounded-LRU Stale-While-Revalidate memo for slow live checks on the render path.
 *
 *   fresh (age < freshMs)      the last real result, no call
 *   stale (age < maxStaleMs)   the last real result now, one refresh starts in the background
 *   older / never run          the caller waits for a real call; with `staleIfError`, falls back
 *                              to the last good real result if the network/upstream call fails.
 *
 * Concurrent callers share one in-flight call (singleflight coalescing). Held on globalThis so
 * `next dev` module reloads share one cache per server process.
 */
import { createHash } from 'node:crypto';
import { envOf } from '@/lib/env';

/** Shared keys, so writers can invalidate what readers cache. Every connector status key starts
 *  with CONNECTORS_SWR_PREFIX, so one invalidation covers the board and the single-status reads. */
export const CONNECTORS_SWR_PREFIX = 'connectors:';
export const CONNECTORS_SWR_KEY = 'connectors:all';
export const BRAIN_SWR_PREFIX = 'brain:';

const MIN = 60_000;
export const MAX_SWR_ENTRIES = 500;

/**
 * Freshness windows per source (founderos-ui SPEC 4.1 a3). `freshMs`: served with no call.
 * `maxStaleMs`: served at once while one refresh runs behind it. Older than that, the caller waits.
 */
export const TTL = {
  /** connector health checks (the board and single statuses) */
  connector: { freshMs: MIN, maxStaleMs: 10 * MIN },
  /** CRM pipelines: Attio deals and contacts, GHL opportunities */
  crm: { freshMs: MIN, maxStaleMs: 10 * MIN },
  /** Zernio accounts, history and posts; Beehiiv subscribers and posts */
  social: { freshMs: MIN, maxStaleMs: 10 * MIN },
  /** the comms feed: IMAP, Slack */
  comms: { freshMs: 30_000, maxStaleMs: 5 * MIN },
  /** money: Stripe, FanBasis, Wise */
  money: { freshMs: 5 * MIN, maxStaleMs: 30 * MIN },
  /** engine doctor and stats */
  brain: { freshMs: 5 * MIN, maxStaleMs: 30 * MIN },
  /** Phantom wallet balance on /trading (pages/trading.md §2: 60 s) */
  wallet: { freshMs: MIN, maxStaleMs: 10 * MIN },
  /** MIOSA computers and credits */
  compute: { freshMs: 30_000, maxStaleMs: 5 * MIN },
} as const;

/** The default window for a live third-party read on the render path: 60s fresh, 10 min stale-while-revalidate. */
export const LIVE_READ = TTL.crm;

/** A short one-way tag for a credential, so a cache key never holds the secret itself. */
export function keyTag(secret: string): string {
  return createHash('sha256').update(secret).digest('hex').slice(0, 12);
}

type Entry = { at: number; value?: unknown; has: boolean; pending?: Promise<unknown> };

export type SwrStats = {
  hits: number;
  staleHits: number;
  staleIfErrorFallbacks: number;
  misses: number;
  coalesced: number;
  evictions: number;
  size: number;
  maxEntries: number;
  hitRate: number;
};

const g = globalThis as typeof globalThis & {
  __gladosSwr?: Map<string, Entry>;
  __gladosSwrStats?: {
    hits: number;
    staleHits: number;
    staleIfErrorFallbacks: number;
    misses: number;
    coalesced: number;
    evictions: number;
  };
};

const store: Map<string, Entry> = (g.__gladosSwr ??= new Map());
const metrics = (g.__gladosSwrStats ??= {
  hits: 0,
  staleHits: 0,
  staleIfErrorFallbacks: 0,
  misses: 0,
  coalesced: 0,
  evictions: 0,
});

/** Bumped by invalidateSwr: a call that started before an invalidation never lands in the cache. */
let generation = 0;

/** Off under vitest, so every test sees a real call unless it opts in with `force`. */
const disabled = () => process.env.VITEST === 'true' || envOf('SWR') === '0';

function touchLru(key: string, entry: Entry): void {
  store.delete(key);
  store.set(key, entry);
  while (store.size > MAX_SWR_ENTRIES) {
    let evicted = false;
    for (const [candidateKey, candidateVal] of store.entries()) {
      if (!candidateVal.pending) {
        store.delete(candidateKey);
        metrics.evictions += 1;
        evicted = true;
        break;
      }
    }
    if (!evicted) break;
  }
}

export async function swr<T>(
  key: string,
  opts: { freshMs: number; maxStaleMs: number; force?: boolean; staleIfError?: boolean; maxEntries?: number },
  load: () => Promise<T>,
): Promise<T> {
  if (disabled() && !opts.force) return load();
  const now = Date.now();
  const e = store.get(key);

  const refresh = (isBackground: boolean): Promise<T> => {
    const cur = store.get(key);
    if (cur?.pending) {
      if (!isBackground) metrics.coalesced += 1;
      return cur.pending as Promise<T>;
    }
    if (!isBackground && !cur?.has) metrics.misses += 1;
    const gen = generation;
    const p = load().then(
      (value) => {
        if (gen === generation) {
          touchLru(key, { at: Date.now(), value, has: true });
        }
        return value;
      },
      (err) => {
        const prev = store.get(key);
        if (prev && gen === generation) {
          store.set(key, { ...prev, pending: undefined });
        }
        if (opts.staleIfError && prev?.has && gen === generation) {
          metrics.staleIfErrorFallbacks += 1;
          return prev.value as T;
        }
        throw err;
      },
    );
    touchLru(key, { ...(cur ?? { at: 0, has: false }), pending: p });
    return p;
  };

  if (e?.has) {
    const age = now - e.at;
    if (age < opts.freshMs) {
      metrics.hits += 1;
      touchLru(key, e);
      return e.value as T;
    }
    if (age < opts.maxStaleMs) {
      metrics.staleHits += 1;
      touchLru(key, e);
      refresh(true).catch(() => {});
      return e.value as T;
    }
  }
  return refresh(false);
}

/**
 * The last real value stored under `key`, whatever its age, or undefined.
 */
export function lastSwr<T>(key: string): T | undefined {
  const e = store.get(key);
  return e?.has ? (e.value as T) : undefined;
}

export function getSwrStats(): SwrStats {
  const servedFromCache = metrics.hits + metrics.staleHits + metrics.staleIfErrorFallbacks;
  const totalLookups = servedFromCache + metrics.misses + metrics.coalesced;
  return {
    hits: metrics.hits,
    staleHits: metrics.staleHits,
    staleIfErrorFallbacks: metrics.staleIfErrorFallbacks,
    misses: metrics.misses,
    coalesced: metrics.coalesced,
    evictions: metrics.evictions,
    size: store.size,
    maxEntries: MAX_SWR_ENTRIES,
    hitRate: totalLookups > 0 ? Number((servedFromCache / totalLookups).toFixed(4)) : 0,
  };
}

export function resetSwrStats(): void {
  metrics.hits = 0;
  metrics.staleHits = 0;
  metrics.staleIfErrorFallbacks = 0;
  metrics.misses = 0;
  metrics.coalesced = 0;
  metrics.evictions = 0;
}

/** Drop every entry whose key starts with `prefix` (all of them with no argument). */
export function invalidateSwr(prefix = ''): void {
  generation++;
  for (const k of [...store.keys()]) if (k.startsWith(prefix)) store.delete(k);
}
