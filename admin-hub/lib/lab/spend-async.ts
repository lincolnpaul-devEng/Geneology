/**
 * Async twin of lib/lab/spend.ts for the write engine (Supabase). The sync gate above stays for
 * the frozen read path (lib/lab/view, lib/connectors). Every rule here is verbatim from spend.ts,
 * with `await` in front of each store call. Pure helpers (caps, flags, errors, types) are re-used,
 * not copied.
 */
import { randomUUID } from 'node:crypto';
import { LAB_SPEND_PROVIDERS, providerOf, type LabRun, type LabRunKind, type LabSpendLine, type LabSpendProvider } from '@/lib/schemas';
import { isDry } from '@/lib/lab/dry';
import type { AsyncLabStore } from '@/lib/lab/store';
import { freezeForecastAsync } from '@/lib/lab/setup/forecast-rows';
import { gradeCostForecastAsync } from '@/lib/lab/setup/calibration';
import {
  CapError,
  capFor,
  capEnvFor,
  lineCapFor,
  runMaxUsd,
  PROVIDER_FLAGS,
  X_LINES,
  type Env,
  type CapScope,
  type GateEstimate,
  type GateRequest,
  type GateResult,
  type LiveContext,
  type LiveOutcome,
  type DryOutcome,
  type ReservePlan,
} from '@/lib/lab/spend';

const liveEnv = (): Env => ({ ...process.env });

/** Async twin of lineOffReason (08.6.1 "Off means off"). */
export async function lineOffReasonAsync(line: LabSpendLine, opts: { env?: Env; store: AsyncLabStore }): Promise<string | null> {
  const env = opts.env ?? liveEnv();
  const provider = providerOf(line);
  const flag = PROVIDER_FLAGS[provider];
  if (flag && !flag.on(env[flag.env])) return `Off. Turn on with ${flag.env} and a cap above $0.`;
  if (capFor(provider, env) === 0) return `Off. Turn on with ${capEnvFor(provider)} above $0.`;
  if (lineCapFor(line, env) === 0) return `Off. Turn on with ${capEnvFor(line)} above $0.`;
  if (X_LINES.includes(line)) {
    const plan = (await opts.store.priors.get('apify:plan'))?.value as { tier?: string } | null | undefined;
    if (plan?.tier === 'FREE') return "The X scraper allows 5 runs a month on Apify's Free plan. X reads are off until you upgrade.";
  }
  return null;
}

/** Async twin of lineEnabled. */
export async function lineEnabledAsync(line: LabSpendLine, opts: { env?: Env; store: AsyncLabStore }): Promise<boolean> {
  return (await lineOffReasonAsync(line, opts)) === null;
}

/* ── month spend ──────────────────────────────────────────────────────────── */

const monthStartOf = (now: Date): string => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
const round4 = (x: number) => Math.round(x * 10_000) / 10_000;
const rowUsd = (r: { actualUsd: number | null; estUsd: number | null; reservedUsd?: number | null }) => r.actualUsd ?? r.estUsd ?? r.reservedUsd ?? 0;

/** Async twin of monthSpend. */
export async function monthSpendAsync(store: AsyncLabStore, provider: LabSpendProvider, now: Date = new Date()): Promise<number> {
  return round4((await store.spend.since(monthStartOf(now), provider)).filter((r) => !r.dry).reduce((a, r) => a + rowUsd(r), 0));
}

/** Async twin of lineSpend. */
export async function lineSpendAsync(store: AsyncLabStore, line: LabSpendLine, now: Date = new Date()): Promise<number> {
  return round4((await store.spend.since(monthStartOf(now), providerOf(line))).filter((r) => !r.dry && r.line === line).reduce((a, r) => a + rowUsd(r), 0));
}

/** Async twin of headroom. */
export async function headroomAsync(store: AsyncLabStore, line: LabSpendLine, now: Date = new Date(), env: Env = liveEnv()): Promise<{ line: number | null; provider: number | null; lineSpent: number; providerSpent: number; lineCap: number | null; providerCap: number | null }> {
  const provider = providerOf(line);
  const lineCap = lineCapFor(line, env);
  const providerCap = capFor(provider, env);
  const lineSpent = await lineSpendAsync(store, line, now);
  const providerSpent = await monthSpendAsync(store, provider, now);
  return {
    line: lineCap === null ? null : round4(lineCap - lineSpent),
    provider: providerCap === null ? null : round4(providerCap - providerSpent),
    lineSpent,
    providerSpent,
    lineCap,
    providerCap,
  };
}

/* ── cap check ────────────────────────────────────────────────────────────── */

const floorCents = (x: number) => Math.floor(x * 100 + 1e-9) / 100;
const ceilCents = (x: number) => Math.ceil(x * 100 - 1e-9) / 100;

/** Async twin of enforceCap. Throws CapError exactly as the sync gate does. */
export async function enforceCapAsync(
  store: AsyncLabStore,
  req: { provider: LabSpendProvider; line: LabSpendLine; reserve?: boolean; maxRunUsd?: number; estimate?: GateEstimate | null },
  override: boolean,
  now: Date = new Date(),
  env: Env = liveEnv(),
): Promise<ReservePlan | null> {
  if (isDry()) return null;
  const { provider, line } = req;
  const off = await lineOffReasonAsync(line, { env, store });
  if (off) {
    const h = await headroomAsync(store, line, now, env);
    throw new CapError(provider, h.lineSpent, h.lineCap ?? h.providerCap ?? 0, { reason: 'off', scope: lineCapFor(line, env) === 0 ? 'line' : 'provider', line, message: off });
  }
  const h = await headroomAsync(store, line, now, env);
  const reserving = req.reserve ?? provider === 'apify';
  const runMax = Math.min(req.maxRunUsd ?? runMaxUsd(env), runMaxUsd(env));
  const capErr = (scope: CapScope) => {
    const spent = scope === 'line' ? h.lineSpent : h.providerSpent;
    const cap = (scope === 'line' ? h.lineCap : h.providerCap) ?? 0;
    return new CapError(provider, spent, cap, {
      reason: 'cap',
      scope,
      line,
      message: scope === 'line'
        ? `${line} monthly cap reached: $${spent.toFixed(2)} of $${cap.toFixed(2)} spent. Confirm again to pass it once, or raise ${capEnvForLocal(line)}.`
        : undefined,
    });
  };

  if (!reserving) {
    if (!override) {
      if (h.line !== null && h.line <= 0) throw capErr('line');
      if (h.provider !== null && h.provider <= 0) throw capErr('provider');
    }
    return null;
  }

  // 08.6.3 item 2: reserve = min(run max, line headroom, provider headroom), floored to the cent.
  const caps = override ? [runMax] : [runMax, h.line ?? Infinity, h.provider ?? Infinity];
  let reserve = floorCents(Math.min(...caps));
  if (reserve < 0.01) throw capErr(h.line !== null && h.line < 0.01 ? 'line' : 'provider');
  // 09.2.6: lowered to 1.5 x the estimate's high bound, never below the actor's published minimum.
  const est = req.estimate ?? null;
  const minimum = est?.minMaxTotalChargeUsd ?? null;
  if (minimum !== null && !override && minimum > reserve + 1e-9) {
    throw new CapError(provider, h.lineSpent, h.lineCap ?? h.providerCap ?? 0, {
      reason: 'needs_headroom',
      scope: h.line !== null && (h.provider === null || h.line <= h.provider) ? 'line' : 'provider',
      line,
      message: `This actor needs at least $${minimum.toFixed(2)} headroom.`,
    });
  }
  if (est) reserve = Math.max(minimum ?? 0.01, Math.min(reserve, ceilCents(1.5 * est.high)));
  return { reserveUsd: Math.round(reserve * 100) / 100, estUsd: est ? est.point : null };
}

/* ── the gate ─────────────────────────────────────────────────────────────── */

/**
 * Async twin of gatedCall: the single gate for paid calls in the write engine.
 * `live` is only invoked when not dry and inside the caps.
 */
export async function gatedCallAsync<T>(
  store: AsyncLabStore,
  req: GateRequest,
  branches: { live: (run: LabRun, ctx: LiveContext) => Promise<LiveOutcome<T>>; dry: (run: LabRun) => Promise<DryOutcome<T>> | DryOutcome<T> },
): Promise<GateResult<T>> {
  if (providerOf(req.line) !== req.provider) throw new Error(`gatedCall: line ${req.line} does not belong to provider ${req.provider}`);
  const now = req.now ?? new Date();
  const at = now.toISOString();
  const dry = isDry();
  const base: LabRun = {
    id: `lrun-${randomUUID().slice(0, 12)}`,
    kind: req.kind,
    apifyRunId: null,
    datasetId: null,
    actor: req.actor ?? null,
    input: req.input ?? {},
    status: 'running',
    items: null,
    costUsd: null,
    dry,
    startedAt: at,
    finishedAt: null,
    error: null,
    line: req.line,
    job: req.job ?? null,
    scheduled: Boolean(req.scheduled),
    batchId: req.batchId ?? null,
    progress: null,
  };

  let plan: ReservePlan | null = null;
  if (!dry) {
    try {
      plan = await enforceCapAsync(store, req, Boolean(req.override) && !req.scheduled, now);
    } catch (err) {
      if (err instanceof CapError && req.scheduled) {
        await store.runs.insert({ ...base, status: 'blocked', finishedAt: at, error: err.message });
      }
      throw err;
    }
  }

  await store.runs.insert(base);
  try {
    if (dry) {
      const out = await branches.dry(base);
      await store.spend.add({ runId: base.id, provider: req.provider, line: req.line, units: out.units ?? 0, estUsd: 0, actualUsd: 0, dry: true, at, actualSource: 'dry' });
      const run = (await store.runs.update(base.id, { status: 'succeeded', items: out.items ?? null, costUsd: 0, finishedAt: new Date().toISOString() }))!;
      return { run, result: out.result, dry: true, reserveUsd: null };
    }
    // 09.3.6: every gated live run that carries an estimate freezes it before it starts
    if (req.estimate) {
      const e = req.estimate;
      await freezeForecastAsync(store, { kind: 'run_cost', subject: base.id, inputs: { ...(e.inputs ?? {}), actorId: req.actor ?? null, line: req.line, known: Boolean(e.known), reserveUsd: plan?.reserveUsd ?? null }, predicted: e.point, lo: e.low ?? null, hi: e.high, expectedItems: e.expectedItems ?? null, now, dry: false });
    }
    const out = await branches.live(base, { maxTotalChargeUsd: plan?.reserveUsd ?? null });
    const known = out.actualUsd !== null;
    await store.spend.add({
      runId: base.id,
      provider: req.provider,
      line: req.line,
      units: out.units,
      estUsd: plan?.estUsd ?? out.estUsd ?? null,
      actualUsd: out.actualUsd,
      dry: false,
      at,
      reservedUsd: plan?.reserveUsd ?? null,
      actualSource: known ? (out.actualSource ?? (req.provider === 'apify' ? 'provider' : 'published_price')) : null,
      settledAt: known ? at : null,
    });
    const run = (await store.runs.update(base.id, {
      apifyRunId: out.apifyRunId ?? null,
      datasetId: out.datasetId ?? null,
      items: out.items ?? null,
      costUsd: out.actualUsd,
      status: out.pending ? 'running' : 'succeeded',
      finishedAt: out.pending ? null : new Date().toISOString(),
    }))!;
    return { run, result: out.result, dry: false, reserveUsd: plan?.reserveUsd ?? null };
  } catch (err) {
    await store.runs.update(base.id, { status: 'failed', finishedAt: new Date().toISOString(), error: (err instanceof Error ? err.message : String(err)).slice(0, 500) });
    // a run that never started cannot be graded: its frozen estimate is voided, not left open
    for (const f of await store.forecasts.bySubject(base.id)) if (f.kind === 'run_cost' && f.status === 'open') await store.forecasts.grade(f.id, { actual: null, status: 'void', gradedAt: new Date().toISOString() });
    throw err;
  }
}

/**
 * Async twin of settleSpend: record a finished run's actual charge and grade its frozen
 * run_cost forecast in the same transaction (08.6.3 item 3, 09.2.5).
 */
export async function settleSpendAsync(store: AsyncLabStore, runId: string, actualUsd: number, opts: { units?: number; items?: number | null; status?: LabRun['status']; error?: string | null; events?: Record<string, number> | null; now?: Date } = {}): Promise<void> {
  const at = (opts.now ?? new Date()).toISOString();
  await store.transaction(async () => {
    await store.spend.settle(runId, actualUsd, opts.units, { events: opts.events ?? null, source: 'provider', at });
    // 08.6.3 item 3: the run's frozen run_cost forecast is graded in the same transaction
    await gradeCostForecastAsync(store, runId, actualUsd, { items: opts.items ?? null, now: opts.now });
    await store.runs.update(runId, {
      costUsd: actualUsd,
      ...(opts.items !== undefined ? { items: opts.items } : {}),
      status: opts.status ?? 'succeeded',
      finishedAt: at,
      error: opts.error ?? null,
    });
  });
}
