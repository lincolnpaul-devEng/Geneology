import {
  type LabCluster,
  type LabComment,
  type LabControl,
  type LabControlStatus,
  type LabDissection,
  type LabEmbedSubject,
  type LabEmbedding,
  type LabEvent,
  type LabEventCoverage,
  type LabEventPing,
  type LabEventStatus,
  type LabExoReason,
  type LabForecast,
  type LabForecastKind,
  type LabIdea,
  type LabIdeaStatus,
  type LabMeasureV2,
  type LabMorningBrief,
  type LabOutcome,
  type LabPost,
  type LabPostMetrics,
  type LabPostTopic,
  type LabPrediction,
  type LabProfile,
  type LabRetention,
  type LabRun,
  type LabScript,
  type LabScriptVersion,
  type LabSource,
  type LabSourceKind,
  type LabSourceStatus,
  type LabSpend,
  type LabSpendProvider,
  type LabTrendItem,
  type LabTrendSnapshot,
  type LabTranscript,
} from '@/lib/schemas';
import { LAB_TABLES, type LabTable, type LabPredictionFilter, type LabStore, type LabTestFilter, type AsyncLabStore } from '@/lib/lab/store';

/**
 * The read-only bridge for the UI path (CLOUD_MIGRATION.md, lab slice). The view package,
 * frame, health and radar reads are deeply sync (~130 files); converting them all to await
 * the seam would be a rewrite with no behavioural gain. Instead `resolveLab` prefetches the
 * lab tables ONCE per request through the seam (local SQLite or Supabase Postgres) and this
 * module rebuilds the sync `LabStore` shape over those rows. Every read method reads the
 * prefetched rows; every write throws — the UI never writes, so a violation fails loudly
 * instead of silently doing nothing.
 */

const readonly = (what: string): never => {
  throw new Error(`readonly lab store: ${what} is a write (the UI never writes through this handle)`);
};

type Prefetched = {
  sources: LabSource[];
  creatorSnapshots: LabCreatorSnapshotRow[];
  posts: LabPost[];
  metricsRows: LabPostMetrics[];
  transcripts: LabTranscript[];
  dissections: LabDissection[];
  topics: LabPostTopic[];
  measures: LabMeasureV2[];
  clusters: LabCluster[];
  clusterCentroids: Map<string, Float32Array | null>;
  trendSnapshots: LabTrendSnapshot[];
  trendItems: LabTrendItem[];
  profilesLatest: LabProfile[];
  profilesRows: LabProfile[];
  ideas: LabIdea[];
  scripts: LabScript[];
  scriptVersions: Map<string, LabScriptVersion[]>;
  outcomes: LabOutcome[];
  priors: PriorRow[];
  runs: LabRun[];
  spend: LabSpend[];
  controls: LabControl[];
  events: LabEvent[];
  eventPings: LabEventPing[];
  eventCoverage: LabEventCoverage[];
  morningBrief: LabMorningBrief[];
  predictions: LabPrediction[];
  evals: LabEvalRow[];
  retention: LabRetention[];
  tests: LabTestRow[];
  embeddings: LabEmbedding[];
  comments: LabComment[];
  forecasts: LabForecast[];
};

/** Row types whose zod schema lives elsewhere but whose shape is plain here. */
type LabCreatorSnapshotRow = Awaited<ReturnType<AsyncLabStore['creatorSnapshots']['all']>>[number];
type PriorRow = Awaited<ReturnType<AsyncLabStore['priors']['all']>>[number];
type LabEvalRow = Awaited<ReturnType<AsyncLabStore['evals']['all']>>[number];
type LabTestRow = Awaited<ReturnType<AsyncLabStore['tests']['all']>>[number];

/** Prefetch every lab table (and per-script versions, per-cluster centroids) through the seam. */
export async function prefetchLab(lab: AsyncLabStore): Promise<Prefetched> {
  const scripts = await lab.scripts.all();
  const scriptVersions = new Map<string, LabScriptVersion[]>(
    await Promise.all(scripts.map(async (s) => [s.id, await lab.scripts.versions(s.id)] as const)),
  );
  const profilesLatest = await lab.profiles.latest();
  const families = [...new Set(profilesLatest.map((p) => p.formatFamily))];
  const histories = await Promise.all(families.map(async (f) => lab.profiles.history(f)));
  const profilesRows = histories.flat();
  const clusters = await lab.clusters.all();
  const clusterCentroids = new Map<string, Float32Array | null>(
    await Promise.all(clusters.map(async (c) => [c.id, await lab.clusters.centroid(c.id)] as const)),
  );

  const [
    sources, creatorSnapshots, posts, metricsRows, transcripts, dissections, topics, measures,
    trendSnapshots, trendItems, ideas, outcomes, priors, runs, spend, controls, events,
    eventPings, eventCoverage, morningBrief, predictions, evals, retention, tests,
    embeddings, comments, forecasts,
  ] = await Promise.all([
    lab.sources.all(), lab.creatorSnapshots.all(), lab.posts.all(), lab.metrics.byPost().then((m) => [...m.values()].flat()),
    lab.transcripts.all(), lab.dissections.all(), lab.topics.all(), lab.measures.all(),
    lab.trendSnapshots.all(), lab.trendItems.all(), lab.ideas.all(), lab.outcomes.all(), lab.priors.all(),
    lab.runs.recent(1_000_000), lab.spend.all(), lab.controls.all(), lab.events.all(),
    lab.eventPings.all(), lab.eventCoverage.all(), lab.morningBrief.since('0000-00-00'), lab.predictions.list({ limit: 1_000_000 }),
    lab.evals.all(), lab.retention.all(), lab.tests.all(),
    Promise.resolve([] as LabEmbedding[]), // lab_embeddings has no bulk read; the UI path never reads vectors
    lab.comments.all(), lab.forecasts.all(),
  ]);

  return {
    sources, creatorSnapshots, posts, metricsRows, transcripts, dissections, topics, measures, clusters, clusterCentroids,
    trendSnapshots, trendItems, profilesLatest, profilesRows, ideas, scripts, scriptVersions, outcomes, priors, runs,
    spend, controls, events, eventPings, eventCoverage, morningBrief, predictions, evals, retention, tests,
    embeddings: [], comments, forecasts,
  };
}

export type PrefetchedLab = Prefetched;

const groupBy = <K, V>(rows: V[], key: (v: V) => K): Map<K, V[]> => {
  const out = new Map<K, V[]>();
  for (const r of rows) {
    const k = key(r);
    const list = out.get(k);
    if (list) list.push(r);
    else out.set(k, [r]);
  }
  return out;
};

/** Rebuild the sync LabStore surface over prefetched rows. Reads hit the rows; writes throw. */
export function readonlyLabStore(p: Prefetched): LabStore {
  const postsById = new Map(p.posts.map((x) => [x.id, x]));
  const postsBySource = groupBy(p.posts, (x) => x.sourceId);
  const sourcesById = new Map(p.sources.map((x) => [x.id, x]));
  const metricsByPost = groupBy(p.metricsRows, (m) => m.postId);
  const metricsLatest = new Map<string, LabPostMetrics>();
  for (const [id, list] of metricsByPost) metricsLatest.set(id, list[list.length - 1]);
  const transcriptsByPost = new Map(p.transcripts.map((t) => [t.postId, t]));
  const dissectionsByPost = new Map(p.dissections.map((d) => [d.postId, d]));
  const topicsByPost = groupBy(p.topics, (t) => t.postId);
  const measuresByPost = new Map(p.measures.map((m) => [m.postId, m]));
  const ideasById = new Map(p.ideas.map((i) => [i.id, i]));
  const scriptsById = new Map(p.scripts.map((s) => [s.id, s]));
  const profilesById = new Map(p.profilesRows.map((x) => [x.id, x]));
  const priorsByKey = new Map(p.priors.map((x) => [x.key, x]));
  const runsById = new Map(p.runs.map((r) => [r.id, r]));
  const creatorSnapsBySource = groupBy(p.creatorSnapshots, (s) => s.sourceId);
  const controlsByStratum = groupBy(p.controls, (c) => c.stratum);
  const eventsById = new Map(p.events.map((e) => [e.id, e]));
  const eventsByKey = new Map(p.events.filter((e) => e.status !== 'merged' && e.status !== 'dismissed').map((e) => [e.key, e]));
  const pingsByEvent = groupBy(p.eventPings, (x) => x.eventId ?? '');
  const coverageByEvent = groupBy(p.eventCoverage, (x) => x.eventId);
  const coverageByPost = groupBy(p.eventCoverage, (x) => x.postId);
  const predictionsByScript = groupBy(p.predictions, (x) => x.scriptId ?? '');
  const predictionsByPost = groupBy(p.predictions, (x) => x.postId ?? '');
  const retentionByPost = groupBy(p.retention, (r) => r.postId);
  const commentsByPost = groupBy(p.comments, (c) => c.postId);
  const forecastsBySubject = groupBy(p.forecasts, (f) => f.subject);

  return {
    sources: {
      all(kind?: LabSourceKind): LabSource[] {
        return (kind ? p.sources.filter((s) => s.kind === kind) : p.sources).slice();
      },
      get(id: string): LabSource | null {
        return sourcesById.get(id) ?? null;
      },
      byHandle(platform: string, handle: string): LabSource | null {
        return p.sources.find((s) => s.platform === platform && s.handle.toLowerCase() === handle.toLowerCase()) ?? null;
      },
      upsert(): void {
        return readonly('sources.upsert');
        },
      setStatus(): boolean {
        return readonly('sources.setStatus');
        },
      setKind(): boolean {
        return readonly('sources.setKind');
        },
    },
    creatorSnapshots: {
      add(): void {
        return readonly('creatorSnapshots.add');
        },
      forSource(sourceId: string): LabCreatorSnapshotRow[] {
        return (creatorSnapsBySource.get(sourceId) ?? []).slice();
      },
      all(): LabCreatorSnapshotRow[] {
        return p.creatorSnapshots.slice();
      },
    },
    posts: {
      all(): LabPost[] {
        return p.posts.slice();
      },
      get(id: string): LabPost | null {
        return postsById.get(id) ?? null;
      },
      bySource(sourceId: string): LabPost[] {
        return (postsBySource.get(sourceId) ?? []).slice();
      },
      upsert(): string {
        return readonly('posts.upsert');
        },
      count(): number {
        return p.posts.length;
      },
      flagExo(): boolean {
        return readonly('posts.flagExo');
        },
      unflagExo(): boolean {
        return readonly('posts.unflagExo');
        },
    },
    metrics: {
      add(): void {
        return readonly('metrics.add');
        },
      forPost(postId: string): LabPostMetrics[] {
        return (metricsByPost.get(postId) ?? []).slice();
      },
      byPost(): Map<string, LabPostMetrics[]> {
        return new Map([...metricsByPost.entries()].map(([k, v]) => [k, v.slice()]));
      },
      latest(): Map<string, LabPostMetrics> {
        return new Map(metricsLatest);
      },
    },
    transcripts: {
      upsert(): void {
        return readonly('transcripts.upsert');
        },
      get(postId: string): LabTranscript | null {
        return transcriptsByPost.get(postId) ?? null;
      },
      all(): LabTranscript[] {
        return p.transcripts.slice();
      },
    },
    dissections: {
      upsert(): void {
        return readonly('dissections.upsert');
        },
      get(postId: string): LabDissection | null {
        return dissectionsByPost.get(postId) ?? null;
      },
      all(): LabDissection[] {
        return p.dissections.slice();
      },
    },
    topics: {
      replaceForPost(): void {
        return readonly('topics.replaceForPost');
        },
      forPost(postId: string): LabPostTopic[] {
        return (topicsByPost.get(postId) ?? []).slice().sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
      },
      all(): LabPostTopic[] {
        return p.topics.slice();
      },
      setCluster(): void {
        return readonly('topics.setCluster');
        },
      setEmbedding(): void {
        return readonly('topics.setEmbedding');
        },
      embedding(): Float32Array | null {
        return readonly('topics.embedding (vectors are not prefetched for the UI path)');
        },
    },
    measures: {
      upsert(): void {
        return readonly('measures.upsert');
        },
      get(postId: string): LabMeasureV2 | null {
        return measuresByPost.get(postId) ?? null;
      },
      all(): LabMeasureV2[] {
        return p.measures.slice();
      },
      clear(): void {
        return readonly('measures.clear');
        },
    },
    clusters: {
      upsert(): void {
        return readonly('clusters.upsert');
        },
      centroid(id: string): Float32Array | null {
        return p.clusterCentroids.get(id) ?? null;
      },
      all(): LabCluster[] {
        return p.clusters.slice();
      },
    },
    trendSnapshots: {
      upsert(): void {
        return readonly('trendSnapshots.upsert');
        },
      all(sinceDay?: string): LabTrendSnapshot[] {
        return (sinceDay ? p.trendSnapshots.filter((s) => s.day >= sinceDay) : p.trendSnapshots).slice();
      },
    },
    trendItems: {
      upsert(): void {
        return readonly('trendItems.upsert');
        },
      all(): LabTrendItem[] {
        return p.trendItems.slice();
      },
    },
    profiles: {
      insert(): void {
        return readonly('profiles.insert');
        },
      latest(): LabProfile[] {
        return p.profilesLatest.slice();
      },
      get(id: string): LabProfile | null {
        return profilesById.get(id) ?? null;
      },
      history(formatFamily: string): LabProfile[] {
        return p.profilesRows.filter((x) => x.formatFamily === formatFamily).sort((a, b) => b.version - a.version);
      },
      nextVersion(formatFamily: string): number {
        return Math.max(0, ...p.profilesRows.filter((x) => x.formatFamily === formatFamily).map((x) => x.version)) + 1;
      },
    },
    ideas: {
      upsert(): void {
        return readonly('ideas.upsert');
        },
      get(id: string): LabIdea | null {
        return ideasById.get(id) ?? null;
      },
      all(status?: LabIdeaStatus): LabIdea[] {
        const rows = status ? p.ideas.filter((i) => i.status === status) : p.ideas;
        return rows.slice().sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
      },
      setStatus(): boolean {
        return readonly('ideas.setStatus');
        },
    },
    scripts: {
      upsert(): void {
        return readonly('scripts.upsert');
        },
      get(id: string): LabScript | null {
        return scriptsById.get(id) ?? null;
      },
      all(): LabScript[] {
        return p.scripts.slice();
      },
      addVersion(): void {
        return readonly('scripts.addVersion');
        },
      versions(scriptId: string): LabScriptVersion[] {
        return (p.scriptVersions.get(scriptId) ?? []).slice();
      },
      latestVersion(scriptId: string): LabScriptVersion | null {
        const v = p.scriptVersions.get(scriptId);
        return v && v.length ? v[v.length - 1] : null;
      },
      markPublished(): boolean {
        return readonly('scripts.markPublished');
        },
    },
    outcomes: {
      add(): void {
        return readonly('outcomes.add');
        },
      all(): LabOutcome[] {
        return p.outcomes.slice();
      },
    },
    priors: {
      set(): void {
        return readonly('priors.set');
        },
      get(key: string): PriorRow | null {
        return priorsByKey.get(key) ?? null;
      },
      all(): PriorRow[] {
        return p.priors.slice();
      },
      byPrefix(prefix: string): PriorRow[] {
        return p.priors.filter((x) => x.key.startsWith(prefix));
      },
      remove(): boolean {
        return readonly('priors.remove');
        },
    },
    runs: {
      insert(): void {
        return readonly('runs.insert');
        },
      update(): LabRun | null {
        return readonly('runs.update');
        },
      get(id: string): LabRun | null {
        return runsById.get(id) ?? null;
      },
      recent(limit = 50): LabRun[] {
        return p.runs.slice(0, limit);
      },
      since(sinceIso: string, kind?: LabRun['kind']): LabRun[] {
        return p.runs.filter((r) => r.startedAt >= sinceIso && (!kind || r.kind === kind));
      },
      open(): LabRun[] {
        return p.runs.filter((r) => r.status === 'queued' || r.status === 'running');
      },
      byBatch(batchId: string): LabRun[] {
        return p.runs.filter((r) => r.batchId === batchId).sort((a, b) => (a.startedAt ?? '').localeCompare(b.startedAt ?? '') || a.id.localeCompare(b.id));
      },
      openForActor(actor: string): LabRun[] {
        return p.runs.filter((r) => r.actor === actor && (r.status === 'queued' || r.status === 'running'));
      },
    },
    spend: {
      add(): number {
        return readonly('spend.add');
        },
      settle(): boolean {
        return readonly('spend.settle');
        },
      forRun(runId: string): LabSpend[] {
        return p.spend.filter((s) => s.runId === runId);
      },
      since(sinceIso: string, provider?: LabSpendProvider): LabSpend[] {
        return p.spend.filter((s) => s.at >= sinceIso && (!provider || s.provider === provider));
      },
      all(): LabSpend[] {
        return p.spend.slice();
      },
    },
    controls: {
      upsert(): void {
        return readonly('controls.upsert');
        },
      get(postId: string): LabControl | null {
        return p.controls.find((c) => c.postId === postId) ?? null;
      },
      byStratum(stratum: string): LabControl[] {
        return (controlsByStratum.get(stratum) ?? []).slice();
      },
      all(): LabControl[] {
        return p.controls.slice();
      },
      setStatus(): boolean {
        return readonly('controls.setStatus');
        },
    },
    events: {
      get(id: string): LabEvent | null {
        return eventsById.get(id) ?? null;
      },
      byKey(key: string): LabEvent | null {
        return eventsByKey.get(key) ?? null;
      },
      all(filter: { status?: LabEventStatus[]; since?: string } = {}): LabEvent[] {
        const rows = p.events.filter((e) => (!filter.status?.length || filter.status.includes(e.status)) && (!filter.since || (e.t0 ?? e.firstSeenAt) >= filter.since));
        return rows.sort((a, b) => (b.t0 ?? b.firstSeenAt).localeCompare(a.t0 ?? a.firstSeenAt) || a.id.localeCompare(b.id));
      },
      upsert(): void {
        return readonly('events.upsert');
        },
      setStatus(): boolean {
        return readonly('events.setStatus');
        },
    },
    eventPings: {
      get(id: string): LabEventPing | null {
        return p.eventPings.find((x) => x.id === id) ?? null;
      },
      upsert(): void {
        return readonly('eventPings.upsert');
        },
      forEvent(eventId: string): LabEventPing[] {
        return (pingsByEvent.get(eventId) ?? []).slice();
      },
      forSource(source: LabEventPing['source'], since: string): LabEventPing[] {
        return p.eventPings.filter((x) => x.source === source && x.firstSeenAt >= since);
      },
      unattached(since: string): LabEventPing[] {
        return p.eventPings.filter((x) => x.eventId === null && x.firstSeenAt >= since);
      },
      deleteOlderUnattached(): number {
        return readonly('eventPings.deleteOlderUnattached');
        },
      all(): LabEventPing[] {
        return p.eventPings.slice();
      },
    },
    eventCoverage: {
      upsert(): void {
        return readonly('eventCoverage.upsert');
        },
      forEvent(eventId: string): LabEventCoverage[] {
        return (coverageByEvent.get(eventId) ?? []).slice();
      },
      forPost(postId: string): LabEventCoverage[] {
        return (coverageByPost.get(postId) ?? []).slice();
      },
      remove(): boolean {
        return readonly('eventCoverage.remove');
        },
      all(): LabEventCoverage[] {
        return p.eventCoverage.slice();
      },
    },
    morningBrief: {
      get(day: string): LabMorningBrief | null {
        return p.morningBrief.find((b) => b.day === day) ?? null;
      },
      latest(): LabMorningBrief | null {
        return p.morningBrief.length ? p.morningBrief.reduce((a, b) => (b.day > a.day ? b : a)) : null;
      },
      upsert(): void {
        return readonly('morningBrief.upsert');
        },
      since(day: string): LabMorningBrief[] {
        return p.morningBrief.filter((b) => b.day >= day).sort((a, b) => b.day.localeCompare(a.day));
      },
    },
    predictions: {
      insert(): void {
        return readonly('predictions.insert');
        },
      get(id: string): LabPrediction | null {
        return p.predictions.find((x) => x.id === id) ?? null;
      },
      forScript(scriptId: string): LabPrediction[] {
        return (predictionsByScript.get(scriptId) ?? []).slice();
      },
      forPost(postId: string): LabPrediction[] {
        return (predictionsByPost.get(postId) ?? []).slice();
      },
      list(filter: LabPredictionFilter = {}): LabPrediction[] {
        const rows = p.predictions.filter((x) => (!filter.origin || x.origin === filter.origin) && (!filter.status || x.status === filter.status) && (!filter.predictor || x.predictor === filter.predictor) && (!filter.kind || x.kind === filter.kind) && (!filter.scriptId || x.scriptId === filter.scriptId) && (!filter.postId || x.postId === filter.postId) && (filter.dry === undefined || x.dry === filter.dry));
        return rows.slice(0, filter.limit ?? 200);
      },
      linkPost(): number {
        return readonly('predictions.linkPost');
        },
      linkOne(): boolean {
        return readonly('predictions.linkOne');
        },
      grade(): boolean {
        return readonly('predictions.grade');
        },
      gradePairwise(): boolean {
        return readonly('predictions.gradePairwise');
        },
      void(): boolean {
        return readonly('predictions.void');
        },
      replaceBacktest(): void {
        return readonly('predictions.replaceBacktest');
        },
    },
    evals: {
      upsert(): void {
        return readonly('evals.upsert');
        },
      latest(predictor: string, scope: LabEvalRow['scope'], population: LabEvalRow['population'], platform: LabEvalRow['platform'], windowWeeks: number): LabEvalRow | null {
        return p.evals.filter((e) => e.predictor === predictor && e.scope === scope && e.population === population && e.platform === platform && e.windowWeeks === windowWeeks).sort((a, b) => b.computedDate.localeCompare(a.computedDate) || b.computedAt.localeCompare(a.computedAt))[0] ?? null;
      },
      history(predictor: string, platform: LabEvalRow['platform'], weeks: number): LabEvalRow[] {
        const recent = p.evals.filter((e) => e.predictor === predictor && e.platform === platform).sort((a, b) => b.computedDate.localeCompare(a.computedDate) || b.computedAt.localeCompare(a.computedAt)).slice(0, weeks);
        return recent.reverse();
      },
      all(): LabEvalRow[] {
        return p.evals.slice();
      },
    },
    retention: {
      add(): void {
        return readonly('retention.add');
        },
      forPost(postId: string): LabRetention[] {
        return (retentionByPost.get(postId) ?? []).slice().sort((a, b) => a.ageH - b.ageH);
      },
      newestAtAge(postId: string, ageH: number, tolH: number): LabRetention | null {
        return (retentionByPost.get(postId) ?? []).filter((r) => r.ageH >= ageH - tolH && r.ageH <= ageH + tolH).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0] ?? null;
      },
      all(): LabRetention[] {
        return p.retention.slice();
      },
    },
    tests: {
      create(): void {
        return readonly('tests.create');
        },
      get(id: string): LabTestRow | null {
        return p.tests.find((t) => t.id === id) ?? null;
      },
      all(filter: LabTestFilter = {}): LabTestRow[] {
        const rows = p.tests.filter((t) => (!filter.kind || t.kind === filter.kind) && (!filter.status || t.status === filter.status) && (!filter.featureKey || t.featureKey === filter.featureKey) && (!filter.scriptId || t.scriptId === filter.scriptId) && (filter.dry === undefined || t.dry === filter.dry));
        return rows.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || a.id.localeCompare(b.id));
      },
      update(): LabTestRow | null {
        return readonly('tests.update');
        },
      forFeature(featureKey: string): LabTestRow[] {
        return p.tests.filter((t) => t.featureKey === featureKey);
      },
    },
    embeddings: {
      upsert(): void {
        return readonly('embeddings.upsert');
        },
      get(): LabEmbedding | null {
        return null;
      },
      forKind(): LabEmbedding[] {
        return [];
      },
      count(): number {
        return 0;
      },
    },
    comments: {
      upsert(): void {
        return readonly('comments.upsert');
        },
      forPost(postId: string, limit = 500): LabComment[] {
        return (commentsByPost.get(postId) ?? []).slice().sort((a, b) => (b.postedAt ?? b.capturedAt).localeCompare(a.postedAt ?? a.capturedAt) || a.id.localeCompare(b.id)).slice(0, limit);
      },
      all(): LabComment[] {
        return p.comments.slice();
      },
      count(postId?: string): number {
        return postId ? (commentsByPost.get(postId)?.length ?? 0) : p.comments.length;
      },
    },
    forecasts: {
      insert(): void {
        return readonly('forecasts.insert');
        },
      get(id: string): LabForecast | null {
        return p.forecasts.find((f) => f.id === id) ?? null;
      },
      bySubject(subject: string): LabForecast[] {
        return (forecastsBySubject.get(subject) ?? []).slice();
      },
      open(kind?: LabForecastKind): LabForecast[] {
        return p.forecasts.filter((f) => (f.status === 'open' || f.status === 'late') && (!kind || f.kind === kind));
      },
      grade(): boolean {
        return readonly('forecasts.grade');
        },
      all(kind?: LabForecastKind): LabForecast[] {
        return (kind ? p.forecasts.filter((f) => f.kind === kind) : p.forecasts).slice();
      },
    },
    counts(): Record<LabTable, number> {
      const byTable: Record<LabTable, unknown[]> = {
        lab_sources: p.sources, lab_creator_snapshots: p.creatorSnapshots, lab_posts: p.posts, lab_post_metrics: p.metricsRows,
        lab_transcripts: p.transcripts, lab_dissections: p.dissections, lab_post_topics: p.topics, lab_measures: p.measures,
        lab_clusters: p.clusters, lab_trend_snapshots: p.trendSnapshots, lab_trend_items: p.trendItems, lab_profiles: p.profilesRows,
        lab_ideas: p.ideas, lab_scripts: p.scripts, lab_script_versions: [...p.scriptVersions.values()].flat(), lab_outcomes: p.outcomes,
        lab_priors: p.priors, lab_runs: p.runs, lab_spend: p.spend, lab_controls: p.controls, lab_events: p.events,
        lab_event_pings: p.eventPings, lab_event_coverage: p.eventCoverage, lab_brief: p.morningBrief, lab_predictions: p.predictions,
        lab_evals: p.evals, lab_retention: p.retention, lab_tests: p.tests, lab_embeddings: p.embeddings, lab_comments: p.comments,
        lab_forecasts: p.forecasts,
      };
      const out = {} as Record<LabTable, number>;
      for (const t of LAB_TABLES) out[t] = (byTable[t] as unknown[]).length;
      return out;
    },
    isEmpty(): boolean {
      return p.sources.length === 0 && p.posts.length === 0;
    },
    clearAll(): void {
      return readonly('clearAll');
      },
    rawDb(): never {
      return readonly('rawDb (the sample world uses its own local store)');
      },
    transaction<T>(fn: () => T): T {
      return fn();
    },
  } satisfies LabStore;
}
