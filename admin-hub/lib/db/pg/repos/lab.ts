import type { Sql } from 'postgres';
import type Database from 'better-sqlite3';
import {
  LabCommentSchema,
  LabControlSchema,
  LabCreatorSnapshotSchema,
  LabDissectionSchema,
  LabEvalSchema,
  LabEventCoverageSchema,
  LabEventPingSchema,
  LabEventSchema,
  LabForecastSchema,
  LabIdeaSchema,
  LabMeasureSchema,
  LabMorningBriefSchema,
  LabPostMetricsSchema,
  LabProfileSchema,
  LabRetentionSchema,
  LabScriptSchema,
  LabTrendItemSchema,
  LabTrendSnapshotSchema,
  LabPostSchema,
  LabPredictionSchema,
  LabRunSchema,
  LabScriptBodySchema,
  LabGateSchema,
  LabSpendSchema,
  LabTestSchema,
  type LabCluster,
  type LabComment,
  type LabControl,
  type LabControlStatus,
  type LabCreatorSnapshot,
  type LabDissection,
  type LabEmbedSubject,
  type LabEmbedding,
  type LabEval,
  type LabEvent,
  type LabEventCoverage,
  type LabEventPing,
  type LabEventStatus,
  type LabExoReason,
  type LabForecast,
  type LabForecastKind,
  type LabIdea,
  type LabIdeaStatus,
  type LabMeasure,
  type LabMeasureV2,
  type LabMorningBrief,
  type LabPost,
  type LabPostMetrics,
  type LabPostTopic,
  type LabPrior,
  type LabOutcome,
  type LabRadarSource,
  type LabPrediction,
  type LabPredictionGrade,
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
  type LabTest,
  type LabTestFilter,
  type LabTranscript,
  type LabTrendItem,
  type LabTrendSnapshot,
} from '@/lib/schemas';
import {
  blobToVec,
  bool,
  defaultLine,
  int,
  json,
  nint,
  toBrief,
  toComment,
  toControl,
  toCoverage,
  toDissection,
  toEmbedding,
  toEval,
  toEvent,
  toForecast,
  toIdea,
  toMeasure,
  toMetrics,
  toPing,
  toPost,
  toPrediction,
  toProfile,
  toRetention,
  toRun,
  toScript,
  toSnapshot,
  toSpend,
  toSource,
  toTest,
  toTopic,
  toTrendItem,
  toTranscript,
  toVersion,
  vecToBlob,
} from '@/lib/lab/rows';
import { LAB_TABLES, type LabPredictionGrade, type LabTestFilter } from '@/lib/lab/store';

/**
 * Async Postgres port of lib/lab/store.ts (SPEC §6, CONTRACT.md "Store"). The
 * only code that reads or writes lab_* rows. Typed in and out (camelCase rows
 * validated by the zod schemas in lib/schemas.ts); JSON columns are parsed
 * here so callers never see a string blob. Row mappers are shared verbatim
 * with the sqlite store (lib/lab/rows.ts) so both engines parse identically.
 *
 * Rules carried over: metrics are append-only (a re-read is a new row, never
 * an update); posts upsert on (platform, external_id) and keep their first id;
 * measures/profiles/trend snapshots are derived and may be rebuilt wholesale.
 *
 * The sqlite store's read memo (data_version + total_changes) has no cheap PG
 * equivalent, so the cloud store always queries; correctness over cache until
 * the read path proves hot. `rawDb()` is the sample world's escape hatch and
 * has no cloud meaning. `transaction(fn)` runs fn inside a real sql.begin
 * transaction: the store's own handle is swapped to the transaction's under an
 * exclusive lock for the callback's duration, so every query inside — through
 * any method of this store — lands on the transaction connection. Concurrent
 * transactions queue behind the mutex (studio builds and cron are the only
 * multi-write callers; they are sequential jobs).
 */

type Row = Record<string, unknown>;
type LabTable = (typeof LAB_TABLES)[number];

/** Every lab table, in dependency-free order (for clears and counts). */
export const LAB_TABLES = [
  'lab_sources', 'lab_creator_snapshots', 'lab_posts', 'lab_post_metrics', 'lab_transcripts', 'lab_dissections',
  'lab_post_topics', 'lab_measures', 'lab_clusters', 'lab_trend_snapshots', 'lab_trend_items', 'lab_profiles',
  'lab_ideas', 'lab_scripts', 'lab_script_versions', 'lab_outcomes', 'lab_priors', 'lab_runs', 'lab_spend',
  // v2 (S0; SPEC.md 3.4)
  'lab_controls', 'lab_events', 'lab_event_pings', 'lab_event_coverage', 'lab_brief',
  'lab_predictions', 'lab_evals', 'lab_retention', 'lab_tests', 'lab_embeddings', 'lab_comments', 'lab_forecasts',
] as const;

/** The sqlite ledger guards, as PL/pgSQL (clearAll drops the no-delete guard, clears, and re-creates these). */
export const LAB_PG_TRIGGERS_DDL = `
CREATE OR REPLACE TRIGGER lab_predictions_frozen_cols
BEFORE UPDATE OF id, origin, predictor, predictor_version, kind, script_id, script_version, source_id, platform, surface,
  ref_age_h, as_of, frozen_at, backtest_origin, band, score, ratio_point, ratio_lo, ratio_hi, views_point,
  views_lo, views_hi, p_breakout, interval_level, baseline_7d_views, baseline_n, inputs_json, note, payload_sha256
ON lab_predictions
FOR EACH ROW WHEN (OLD.origin = 'live')
EXECUTE FUNCTION lab_raise('lab_predictions: frozen fields are immutable');
CREATE OR REPLACE TRIGGER lab_predictions_post_once
BEFORE UPDATE OF post_id, late ON lab_predictions
FOR EACH ROW WHEN (OLD.origin = 'live' AND OLD.post_id IS NOT NULL)
EXECUTE FUNCTION lab_raise('lab_predictions: post link is set once');
CREATE OR REPLACE TRIGGER lab_predictions_grade_once
BEFORE UPDATE OF outcome_views_7d, outcome_ratio_7d, outcome_band, outcome_is_breakout, outcome_method,
  hit_band, in_interval, abs_log_err, test_id, pair_right, graded_at
ON lab_predictions
FOR EACH ROW WHEN (OLD.origin = 'live' AND OLD.graded_at IS NOT NULL)
EXECUTE FUNCTION lab_raise('lab_predictions: a grade is written once');
CREATE OR REPLACE TRIGGER lab_predictions_status_flow
BEFORE UPDATE OF status ON lab_predictions
FOR EACH ROW WHEN (OLD.origin = 'live' AND NOT (
  (OLD.status = 'frozen' AND NEW.status IN ('frozen','graded','ungradable','void')) OR
  (OLD.status IN ('graded','ungradable') AND NEW.status IN (OLD.status,'void')) OR
  (OLD.status = 'void' AND NEW.status = 'void')))
EXECUTE FUNCTION lab_raise('lab_predictions: illegal status change');
CREATE OR REPLACE TRIGGER lab_predictions_no_delete
BEFORE DELETE ON lab_predictions
FOR EACH ROW WHEN (OLD.origin = 'live' AND OLD.dry = 0)
EXECUTE FUNCTION lab_raise('lab_predictions: live predictions are never deleted');
CREATE OR REPLACE TRIGGER lab_forecasts_lock
BEFORE UPDATE ON lab_forecasts
FOR EACH ROW WHEN (OLD.status IN ('graded','void') OR (OLD.status = 'late' AND NEW.status <> 'graded'))
EXECUTE FUNCTION lab_raise('lab_forecasts: a graded forecast is immutable');
`;

export function labPgRepos(sql: Sql) {
  // The handle every query goes through. transaction() swaps it to the
  // transaction's own connection under an exclusive lock, so a callback's
  // nested method calls are transactional too.
  let cur: Sql = sql;
  let tail: Promise<unknown> = Promise.resolve();
  const exclusive = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = tail.then(fn);
    tail = run.catch(() => undefined);
    return run;
  };

  type Frag = Promise<unknown>;
  const rows = async (q: Frag): Promise<Row[]> => (await q) as unknown as Row[];
  const oneR = async (q: Frag): Promise<Row | undefined> => ((await q) as unknown as Row[])[0];
  const changes = async (q: Frag): Promise<number> => ((await q) as unknown as { count: number }).count;

  const lab = {
    sources: {
      async all(kind?: LabSourceKind): Promise<LabSource[]> {
        return (await rows(kind ? cur`SELECT * FROM lab_sources WHERE kind = ${kind} ORDER BY added_at, id` : cur`SELECT * FROM lab_sources ORDER BY added_at, id`)).map(toSource);
      },
      async get(id: string): Promise<LabSource | null> {
        const r = await oneR(cur`SELECT * FROM lab_sources WHERE id = ${id}`);
        return r ? toSource(r) : null;
      },
      async byHandle(platform: string, handle: string): Promise<LabSource | null> {
        const r = await oneR(cur`SELECT * FROM lab_sources WHERE platform = ${platform} AND lower(handle) = lower(${handle})`);
        return r ? toSource(r) : null;
      },
      async upsert(s: LabSource): Promise<void> {
        await cur`
          INSERT INTO lab_sources (id, kind, platform, handle, url, display_name, status, added_at, reason, score) VALUES (${s.id}, ${s.kind}, ${s.platform}, ${s.handle}, ${s.url}, ${s.displayName}, ${s.status}, ${s.addedAt}, ${s.reason}, ${s.score})
          ON CONFLICT(id) DO UPDATE SET kind = EXCLUDED.kind, platform = EXCLUDED.platform, handle = EXCLUDED.handle, url = EXCLUDED.url, display_name = EXCLUDED.display_name, status = EXCLUDED.status, reason = EXCLUDED.reason, score = EXCLUDED.score`;
      },
      async setStatus(id: string, status: LabSourceStatus): Promise<boolean> {
        return (await changes(cur`UPDATE lab_sources SET status = ${status} WHERE id = ${id}`)) > 0;
      },
      /** Accepting a suggestion makes it tracked (it keeps its id, sample posts and reason). */
      async setKind(id: string, kind: LabSourceKind): Promise<boolean> {
        return (await changes(cur`UPDATE lab_sources SET kind = ${kind} WHERE id = ${id}`)) > 0;
      },
    },

    creatorSnapshots: {
      async add(s: LabCreatorSnapshot): Promise<void> {
        const v = LabCreatorSnapshotSchema.parse(s);
        await cur`INSERT INTO lab_creator_snapshots (source_id, captured_at, followers, following, post_count) VALUES (${v.sourceId}, ${v.capturedAt}, ${v.followers}, ${v.following}, ${v.postCount})`;
      },
      async forSource(sourceId: string): Promise<LabCreatorSnapshot[]> {
        return (await rows(cur`SELECT * FROM lab_creator_snapshots WHERE source_id = ${sourceId} ORDER BY captured_at`)).map((r) => ({ sourceId: String(r.source_id), capturedAt: String(r.captured_at), followers: (r.followers as number | null) ?? null, following: (r.following as number | null) ?? null, postCount: (r.post_count as number | null) ?? null }));
      },
      async all(): Promise<LabCreatorSnapshot[]> {
        return (await rows(cur`SELECT * FROM lab_creator_snapshots ORDER BY source_id, captured_at`)).map((r) => ({ sourceId: String(r.source_id), capturedAt: String(r.captured_at), followers: (r.followers as number | null) ?? null, following: (r.following as number | null) ?? null, postCount: (r.post_count as number | null) ?? null }));
      },
    },

    posts: {
      async all(): Promise<LabPost[]> {
        return (await rows(cur`SELECT * FROM lab_posts ORDER BY posted_at DESC, id`)).map(toPost);
      },
      async get(id: string): Promise<LabPost | null> {
        const r = await oneR(cur`SELECT * FROM lab_posts WHERE id = ${id}`);
        return r ? toPost(r) : null;
      },
      async bySource(sourceId: string): Promise<LabPost[]> {
        return (await rows(cur`SELECT * FROM lab_posts WHERE source_id = ${sourceId} ORDER BY posted_at DESC, id`)).map(toPost);
      },
      /** Upsert on (platform, external_id). Returns the stored id (the first one ever written wins). */
      async upsert(p: LabPost): Promise<string> {
        const v = LabPostSchema.parse(p);
        await cur`
          INSERT INTO lab_posts (id, source_id, platform, external_id, url, posted_at, caption, content_type, thumbnail_url, media_url, duration_s, is_owned, epoch) VALUES (${v.id}, ${v.sourceId}, ${v.platform}, ${v.externalId}, ${v.url}, ${v.postedAt}, ${v.caption}, ${v.contentType}, ${v.thumbnailUrl}, ${v.mediaUrl}, ${v.durationS}, ${int(v.isOwned)}, ${v.epoch ?? 'current'})
          ON CONFLICT(platform, external_id) DO UPDATE SET
            url = EXCLUDED.url, posted_at = COALESCE(EXCLUDED.posted_at, lab_posts.posted_at), caption = EXCLUDED.caption, content_type = EXCLUDED.content_type,
            thumbnail_url = COALESCE(EXCLUDED.thumbnail_url, lab_posts.thumbnail_url), media_url = COALESCE(EXCLUDED.media_url, lab_posts.media_url),
            duration_s = COALESCE(EXCLUDED.duration_s, lab_posts.duration_s), epoch = EXCLUDED.epoch`;
        // the exogenous flag is a user action (flagExo), never overwritten by a re-scrape; an insert may carry one (fixtures)
        if (v.exoReason)
          await cur`UPDATE lab_posts SET exo_reason = ${v.exoReason}, exo_note = ${v.exoNote ?? null}, exo_at = ${v.exoAt ?? null} WHERE platform = ${v.platform} AND external_id = ${v.externalId} AND exo_reason IS NULL`;
        const r = await oneR(cur`SELECT id FROM lab_posts WHERE platform = ${v.platform} AND external_id = ${v.externalId}`);
        return String(r!.id);
      },
      async count(): Promise<number> {
        return Number((await oneR(cur`SELECT COUNT(*) AS n FROM lab_posts`))!.n);
      },
      /** 04 3.10: mark an outside push (owned posts; the API checks ownership). */
      async flagExo(id: string, reason: LabExoReason, note: string | null, at: string): Promise<boolean> {
        return (await changes(cur`UPDATE lab_posts SET exo_reason = ${reason}, exo_note = ${note}, exo_at = ${at} WHERE id = ${id}`)) > 0;
      },
      async unflagExo(id: string): Promise<boolean> {
        return (await changes(cur`UPDATE lab_posts SET exo_reason = NULL, exo_note = NULL, exo_at = NULL WHERE id = ${id}`)) > 0;
      },
    },

    metrics: {
      /** Append-only: every read is a new row. */
      async add(m: LabPostMetrics): Promise<void> {
        const v = LabPostMetricsSchema.parse(m);
        // age_h: the writer's value, else hours since the post's posted_at (null when unknown or negative)
        await cur`
          INSERT INTO lab_post_metrics (post_id, captured_at, views, likes, comments, shares, saves, age_h, target_age_h, read_kind, quotes)
          VALUES (${v.postId}, ${v.capturedAt}, ${v.views}, ${v.likes}, ${v.comments}, ${v.shares}, ${v.saves},
            COALESCE(${v.ageH ?? null},
              (SELECT CASE WHEN EXTRACT(EPOCH FROM ${v.capturedAt}::timestamptz) >= EXTRACT(EPOCH FROM p.posted_at::timestamptz)
                           THEN (EXTRACT(EPOCH FROM ${v.capturedAt}::timestamptz) - EXTRACT(EPOCH FROM p.posted_at::timestamptz)) / 3600 END
                 FROM lab_posts p WHERE p.id = ${v.postId} AND p.posted_at IS NOT NULL),
            ${v.targetAgeH ?? null}, ${v.readKind ?? 'cycle'}, ${v.quotes ?? null})`;
      },
      async forPost(postId: string): Promise<LabPostMetrics[]> {
        return (await rows(cur`SELECT * FROM lab_post_metrics WHERE post_id = ${postId} ORDER BY captured_at`)).map(toMetrics);
      },
      /** Every snapshot, grouped by post, oldest first. */
      async byPost(): Promise<Map<string, LabPostMetrics[]>> {
        const ms = (await rows(cur`SELECT * FROM lab_post_metrics ORDER BY post_id, captured_at`)).map(toMetrics);
        const out = new Map<string, LabPostMetrics[]>();
        for (const m of ms) {
          const list = out.get(m.postId);
          if (list) list.push(m);
          else out.set(m.postId, [m]);
        }
        return out;
      },
      /** The latest read per post. */
      async latest(): Promise<Map<string, LabPostMetrics>> {
        const out = new Map<string, LabPostMetrics>();
        for (const [id, list] of await lab.metrics.byPost()) out.set(id, list[list.length - 1]);
        return out;
      },
    },

    transcripts: {
      async upsert(t: LabTranscript): Promise<void> {
        await cur`
          INSERT INTO lab_transcripts (post_id, text, word_count, wpm, provider, cost_usd, status) VALUES (${t.postId}, ${t.text}, ${t.wordCount}, ${t.wpm}, ${t.provider}, ${t.costUsd}, ${t.status})
          ON CONFLICT(post_id) DO UPDATE SET text = EXCLUDED.text, word_count = EXCLUDED.word_count, wpm = EXCLUDED.wpm, provider = EXCLUDED.provider, cost_usd = EXCLUDED.cost_usd, status = EXCLUDED.status`;
      },
      async get(postId: string): Promise<LabTranscript | null> {
        const r = await oneR(cur`SELECT * FROM lab_transcripts WHERE post_id = ${postId}`);
        return r ? toTranscript(r) : null;
      },
      async all(): Promise<LabTranscript[]> {
        return (await rows(cur`SELECT * FROM lab_transcripts`)).map(toTranscript);
      },
    },

    dissections: {
      async upsert(d: LabDissection): Promise<void> {
        const v = LabDissectionSchema.parse(d);
        await cur`
          INSERT INTO lab_dissections (post_id, format, hook_form, emotional_trigger, hook_channel, hook_text, first_frame_text, structure_type, beats_json, pacing, pillar, cta_type, tension_json, confidences_json, quality_notes, model_id, prompt_version, analysed_at, frames_used, on_screen_text_density, face_first_frame, sheet_path)
          VALUES (${v.postId}, ${v.format}, ${v.hookForm}, ${v.emotionalTrigger}, ${v.hookChannel}, ${v.hookText}, ${v.firstFrameText}, ${v.structureType}, ${JSON.stringify(v.beats)}, ${v.pacing}, ${v.pillar}, ${v.ctaType}, ${v.tension ? JSON.stringify(v.tension) : null}, ${JSON.stringify(v.confidences)}, ${v.qualityNotes}, ${v.modelId}, ${v.promptVersion}, ${v.analysedAt}, ${v.framesUsed ?? 0}, ${v.onScreenTextDensity ?? null}, ${v.faceFirstFrame == null ? null : int(v.faceFirstFrame)}, ${v.sheetPath ?? null})
          ON CONFLICT(post_id) DO UPDATE SET
            format = EXCLUDED.format, hook_form = EXCLUDED.hook_form, emotional_trigger = EXCLUDED.emotional_trigger, hook_channel = EXCLUDED.hook_channel,
            hook_text = EXCLUDED.hook_text, first_frame_text = EXCLUDED.first_frame_text, structure_type = EXCLUDED.structure_type, beats_json = EXCLUDED.beats_json,
            pacing = EXCLUDED.pacing, pillar = EXCLUDED.pillar, cta_type = EXCLUDED.cta_type, tension_json = EXCLUDED.tension_json,
            confidences_json = EXCLUDED.confidences_json, quality_notes = EXCLUDED.quality_notes, model_id = EXCLUDED.model_id, prompt_version = EXCLUDED.prompt_version,
            analysed_at = EXCLUDED.analysed_at, frames_used = EXCLUDED.frames_used, on_screen_text_density = EXCLUDED.on_screen_text_density,
            face_first_frame = EXCLUDED.face_first_frame, sheet_path = EXCLUDED.sheet_path`;
      },
      async get(postId: string): Promise<LabDissection | null> {
        const r = await oneR(cur`SELECT * FROM lab_dissections WHERE post_id = ${postId}`);
        return r ? toDissection(r) : null;
      },
      async all(): Promise<LabDissection[]> {
        return (await rows(cur`SELECT * FROM lab_dissections`)).map(toDissection);
      },
    },

    topics: {
      /** Replaces a post's topics (a re-dissection supersedes the old ones). Embeddings are Float32 blobs. */
      async replaceForPost(postId: string, list: (LabPostTopic & { embedding?: Float32Array | null })[]): Promise<void> {
        await exclusive(async () => {
          await sql.begin(async (tx) => {
            const prev = cur;
            cur = tx as unknown as Sql;
            try {
              await cur`DELETE FROM lab_post_topics WHERE post_id = ${postId}`;
              for (const t of list) {
                await cur`INSERT INTO lab_post_topics (post_id, topic, angle, is_primary, cluster_id, embedding) VALUES (${postId}, ${t.topic}, ${t.angle}, ${int(t.isPrimary)}, ${t.clusterId}, ${t.embedding ? vecToBlob(t.embedding) : null})`;
              }
            } finally {
              cur = prev;
            }
          });
        });
      },
      async forPost(postId: string): Promise<LabPostTopic[]> {
        return (await rows(cur`SELECT * FROM lab_post_topics WHERE post_id = ${postId} ORDER BY is_primary DESC`)).map(toTopic);
      },
      async all(): Promise<LabPostTopic[]> {
        return (await rows(cur`SELECT * FROM lab_post_topics`)).map(toTopic);
      },
      async setCluster(postId: string, topic: string, clusterId: string | null): Promise<void> {
        await cur`UPDATE lab_post_topics SET cluster_id = ${clusterId} WHERE post_id = ${postId} AND topic = ${topic}`;
      },
      async setEmbedding(postId: string, topic: string, v: Float32Array): Promise<void> {
        await cur`UPDATE lab_post_topics SET embedding = ${vecToBlob(v)} WHERE post_id = ${postId} AND topic = ${topic}`;
      },
      async embedding(postId: string, topic: string): Promise<Float32Array | null> {
        const r = await oneR(cur`SELECT embedding FROM lab_post_topics WHERE post_id = ${postId} AND topic = ${topic}`);
        const b = r?.embedding as Buffer | null | undefined;
        return b ? new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) : null;
      },
    },

    measures: {
      /** v1 writers pass a LabMeasure; v2 writers (04) pass the v2 fields too. Absent v2 fields take the column defaults. */
      async upsert(m: LabMeasure & Partial<LabMeasureV2>): Promise<void> {
        const v = LabMeasureSchema.parse(m);
        const x = m as Partial<LabMeasureV2>;
        await cur`
          INSERT INTO lab_measures (post_id, depth, breakout, breakout_lo, breakout_hi, baseline_n, baseline_confidence, reach, velocity, trajectory, quadrant, is_breakout, computed_at,
            measure_version, metric_basis, judged_age_h, basis_at_age, baseline_log, baseline_var, prior_log, shrink_b, baseline_source, robust_z, volatility, volatility_class, max_over_median, niche_ratio, dual_high, trajectory_class, peak_day_share, exo_auto, shares_per_view, saves_per_view, x_action_score, followers_as_of, ages_json)
          VALUES (${v.postId}, ${v.depth}, ${v.breakout}, ${v.breakoutLo}, ${v.breakoutHi}, ${v.baselineN}, ${v.baselineConfidence}, ${v.reach}, ${v.velocity}, ${v.trajectory}, ${v.quadrant}, ${int(v.isBreakout)}, ${v.computedAt},
            ${x.measureVersion ?? 'measure-v1'}, ${x.metricBasis ?? 'views'}, ${x.judgedAgeH ?? null}, ${x.basisAtAge ?? null}, ${x.baselineLog ?? null}, ${x.baselineVar ?? null}, ${x.priorLog ?? null}, ${x.shrinkB ?? null}, ${x.baselineSource ?? null}, ${x.robustZ ?? null}, ${x.volatility ?? null}, ${x.volatilityClass ?? null}, ${x.maxOverMedian ?? null}, ${x.nicheRatio ?? null}, ${int(Boolean(x.dualHigh))}, ${x.trajectoryClass ?? null}, ${x.peakDayShare ?? null}, ${int(Boolean(x.exoAuto))}, ${x.sharesPerView ?? null}, ${x.savesPerView ?? null}, ${x.xActionScore ?? null}, ${x.followersAsOf ?? null}, ${JSON.stringify(x.ages ?? {})})
          ON CONFLICT(post_id) DO UPDATE SET
            depth = EXCLUDED.depth, breakout = EXCLUDED.breakout, breakout_lo = EXCLUDED.breakout_lo, breakout_hi = EXCLUDED.breakout_hi, baseline_n = EXCLUDED.baseline_n,
            baseline_confidence = EXCLUDED.baseline_confidence, reach = EXCLUDED.reach, velocity = EXCLUDED.velocity, trajectory = EXCLUDED.trajectory, quadrant = EXCLUDED.quadrant,
            is_breakout = EXCLUDED.is_breakout, computed_at = EXCLUDED.computed_at, measure_version = EXCLUDED.measure_version, metric_basis = EXCLUDED.metric_basis,
            judged_age_h = EXCLUDED.judged_age_h, basis_at_age = EXCLUDED.basis_at_age, baseline_log = EXCLUDED.baseline_log, baseline_var = EXCLUDED.baseline_var,
            prior_log = EXCLUDED.prior_log, shrink_b = EXCLUDED.shrink_b, baseline_source = EXCLUDED.baseline_source, robust_z = EXCLUDED.robust_z, volatility = EXCLUDED.volatility,
            volatility_class = EXCLUDED.volatility_class, max_over_median = EXCLUDED.max_over_median, niche_ratio = EXCLUDED.niche_ratio, dual_high = EXCLUDED.dual_high,
            trajectory_class = EXCLUDED.trajectory_class, peak_day_share = EXCLUDED.peak_day_share, exo_auto = EXCLUDED.exo_auto, shares_per_view = EXCLUDED.shares_per_view,
            saves_per_view = EXCLUDED.saves_per_view, x_action_score = EXCLUDED.x_action_score, followers_as_of = EXCLUDED.followers_as_of, ages_json = EXCLUDED.ages_json`;
      },
      async get(postId: string): Promise<LabMeasureV2 | null> {
        const r = await oneR(cur`SELECT * FROM lab_measures WHERE post_id = ${postId}`);
        return r ? toMeasure(r) : null;
      },
      async all(): Promise<LabMeasureV2[]> {
        return (await rows(cur`SELECT * FROM lab_measures`)).map(toMeasure);
      },
      async clear(): Promise<void> {
        await cur`DELETE FROM lab_measures`;
      },
    },

    clusters: {
      async upsert(c: LabCluster & { centroid?: Float32Array | null }): Promise<void> {
        await cur`
          INSERT INTO lab_clusters (id, label, centroid, created_at) VALUES (${c.id}, ${c.label}, ${c.centroid ? vecToBlob(c.centroid) : null}, ${c.createdAt})
          ON CONFLICT(id) DO UPDATE SET label = EXCLUDED.label, centroid = COALESCE(EXCLUDED.centroid, lab_clusters.centroid)`;
      },
      async centroid(id: string): Promise<Float32Array | null> {
        const r = await oneR(cur`SELECT centroid FROM lab_clusters WHERE id = ${id}`);
        const b = r?.centroid as Buffer | null | undefined;
        return b ? new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) : null;
      },
      async all(): Promise<LabCluster[]> {
        return (await rows(cur`SELECT id, label, created_at FROM lab_clusters ORDER BY created_at, id`)).map((r) => ({ id: String(r.id), label: String(r.label), createdAt: String(r.created_at) }));
      },
    },

    trendSnapshots: {
      async upsert(s: LabTrendSnapshot): Promise<void> {
        const v = LabTrendSnapshotSchema.parse(s);
        await cur`
          INSERT INTO lab_trend_snapshots (cluster_id, day, posts, breakouts, creators, platforms, feed_mentions, source_count, momentum, timing) VALUES (${v.clusterId}, ${v.day}, ${v.posts}, ${v.breakouts}, ${v.creators}, ${v.platforms}, ${v.feedMentions}, ${v.sourceCount}, ${v.momentum}, ${v.timing})
          ON CONFLICT(cluster_id, day) DO UPDATE SET posts = EXCLUDED.posts, breakouts = EXCLUDED.breakouts, creators = EXCLUDED.creators, platforms = EXCLUDED.platforms, feed_mentions = EXCLUDED.feed_mentions, source_count = EXCLUDED.source_count, momentum = EXCLUDED.momentum, timing = EXCLUDED.timing`;
      },
      /** Days on or after `sinceDay` (YYYY-MM-DD), oldest first. */
      async all(sinceDay?: string): Promise<LabTrendSnapshot[]> {
        return (await rows(sinceDay ? cur`SELECT * FROM lab_trend_snapshots WHERE day >= ${sinceDay} ORDER BY day, cluster_id` : cur`SELECT * FROM lab_trend_snapshots ORDER BY day, cluster_id`)).map(toSnapshot);
      },
    },

    trendItems: {
      async upsert(t: LabTrendItem): Promise<void> {
        const v = LabTrendItemSchema.parse(t);
        await cur`
          INSERT INTO lab_trend_items (id, feed, url, title, score, comments, sources_json, source_count, cluster_id, seen_at, acted_on_at) VALUES (${v.id}, ${v.feed}, ${v.url}, ${v.title}, ${v.score}, ${v.comments}, ${JSON.stringify(v.sources)}, ${v.sourceCount}, ${v.clusterId}, ${v.seenAt}, ${v.actedOnAt})
          ON CONFLICT(id) DO UPDATE SET title = EXCLUDED.title, score = EXCLUDED.score, comments = EXCLUDED.comments, sources_json = EXCLUDED.sources_json, source_count = EXCLUDED.source_count, cluster_id = EXCLUDED.cluster_id`;
      },
      async all(): Promise<LabTrendItem[]> {
        return (await rows(cur`SELECT * FROM lab_trend_items ORDER BY seen_at DESC, id`)).map(toTrendItem);
      },
    },

    profiles: {
      /** Profiles are versioned: insert a new row per distillation, never update one. */
      async insert(p: LabProfile): Promise<void> {
        const v = LabProfileSchema.parse(p);
        await cur`
          INSERT INTO lab_profiles (id, format_family, label, version, window_days, posts_n, breakouts_n, features_json, strand_json, stats_json, created_at, method, controls_n, fdr_q) VALUES (${v.id}, ${v.formatFamily}, ${v.label}, ${v.version}, ${v.windowDays}, ${v.postsN}, ${v.breakoutsN}, ${JSON.stringify(v.features)}, ${JSON.stringify(v.strand)}, ${JSON.stringify(v.stats)}, ${v.createdAt}, ${v.method ?? 'lift_wilson_v1'}, ${v.controlsN ?? 0}, ${v.fdrQ ?? null})`;
      },
      /** The newest version of each format family, most breakouts first. */
      async latest(): Promise<LabProfile[]> {
        return (await rows(cur`
          SELECT p.* FROM lab_profiles p JOIN (SELECT format_family, MAX(version) AS v FROM lab_profiles GROUP BY format_family) m ON m.format_family = p.format_family AND m.v = p.version ORDER BY p.breakouts_n DESC, p.format_family`)).map(toProfile);
      },
      async get(id: string): Promise<LabProfile | null> {
        const r = await oneR(cur`SELECT * FROM lab_profiles WHERE id = ${id}`);
        return r ? toProfile(r) : null;
      },
      /** Every version of one family, newest first. */
      async history(formatFamily: string): Promise<LabProfile[]> {
        return (await rows(cur`SELECT * FROM lab_profiles WHERE format_family = ${formatFamily} ORDER BY version DESC`)).map(toProfile);
      },
      async nextVersion(formatFamily: string): Promise<number> {
        return Number((await oneR(cur`SELECT COALESCE(MAX(version), 0) + 1 AS v FROM lab_profiles WHERE format_family = ${formatFamily}`))!.v);
      },
    },

    ideas: {
      async upsert(i: LabIdea): Promise<void> {
        const v = LabIdeaSchema.parse(i);
        await cur`
          INSERT INTO lab_ideas (id, title, cluster_id, angle, tension_json, format_family, strand_json, hook_recs_json, evidence_json, timing, fit, thin, status, dismiss_reason, created_at, acted_on_at,
            event_id, launch_angle, source, batch_id, seed_id, notes, hook_form, hook_trigger, vs_probability, mmr_rank, grounding_json, prompt_version)
          VALUES (${v.id}, ${v.title}, ${v.clusterId}, ${v.angle}, ${v.tension ? JSON.stringify(v.tension) : null}, ${v.formatFamily}, ${JSON.stringify(v.strand)}, ${JSON.stringify(v.hookRecs)}, ${JSON.stringify(v.evidence)}, ${v.timing}, ${v.fit}, ${int(v.thin)}, ${v.status}, ${v.dismissReason}, ${v.createdAt}, ${v.actedOnAt},
            ${v.eventId ?? null}, ${v.launchAngle ?? null}, ${v.source ?? 'sync'}, ${v.batchId ?? null}, ${v.seedId ?? null}, ${v.notes ?? null}, ${v.hookForm ?? null}, ${v.hookTrigger ?? null}, ${v.vsProbability ?? null}, ${v.mmrRank ?? null}, ${JSON.stringify(v.grounding ?? {})}, ${v.promptVersion ?? null})
          ON CONFLICT(id) DO UPDATE SET
            title = EXCLUDED.title, cluster_id = EXCLUDED.cluster_id, angle = EXCLUDED.angle, tension_json = EXCLUDED.tension_json, format_family = EXCLUDED.format_family,
            strand_json = EXCLUDED.strand_json, hook_recs_json = EXCLUDED.hook_recs_json, evidence_json = EXCLUDED.evidence_json, timing = EXCLUDED.timing, fit = EXCLUDED.fit,
            thin = EXCLUDED.thin, status = EXCLUDED.status, dismiss_reason = EXCLUDED.dismiss_reason, created_at = EXCLUDED.created_at, acted_on_at = EXCLUDED.acted_on_at,
            event_id = EXCLUDED.event_id, launch_angle = EXCLUDED.launch_angle, source = EXCLUDED.source, batch_id = EXCLUDED.batch_id, seed_id = EXCLUDED.seed_id, notes = EXCLUDED.notes,
            hook_form = EXCLUDED.hook_form, hook_trigger = EXCLUDED.hook_trigger, vs_probability = EXCLUDED.vs_probability, mmr_rank = EXCLUDED.mmr_rank,
            grounding_json = EXCLUDED.grounding_json, prompt_version = EXCLUDED.prompt_version`;
      },
      async get(id: string): Promise<LabIdea | null> {
        const r = await oneR(cur`SELECT * FROM lab_ideas WHERE id = ${id}`);
        return r ? toIdea(r) : null;
      },
      async all(status?: LabIdeaStatus): Promise<LabIdea[]> {
        return (await rows(status ? cur`SELECT * FROM lab_ideas WHERE status = ${status} ORDER BY fit DESC, created_at DESC` : cur`SELECT * FROM lab_ideas ORDER BY fit DESC, created_at DESC`)).map(toIdea);
      },
      async setStatus(id: string, status: LabIdeaStatus, opts: { reason?: string | null; at?: string } = {}): Promise<boolean> {
        const at = opts.at ?? new Date().toISOString();
        return (
          (await changes(cur`UPDATE lab_ideas SET status = ${status}, dismiss_reason = ${status === 'dismissed' ? (opts.reason ?? null) : null}, acted_on_at = ${status === 'open' ? null : at} WHERE id = ${id}`)) > 0
        );
      },
    },

    scripts: {
      async upsert(s: LabScript): Promise<void> {
        const v = LabScriptSchema.parse(s);
        await cur`
          INSERT INTO lab_scripts (id, idea_id, title, status, published_post_id, created_at) VALUES (${v.id}, ${v.ideaId}, ${v.title}, ${v.status}, ${v.publishedPostId}, ${v.createdAt})
          ON CONFLICT(id) DO UPDATE SET idea_id = EXCLUDED.idea_id, title = EXCLUDED.title, status = EXCLUDED.status, published_post_id = EXCLUDED.published_post_id, created_at = EXCLUDED.created_at`;
      },
      async get(id: string): Promise<LabScript | null> {
        const r = await oneR(cur`SELECT * FROM lab_scripts WHERE id = ${id}`);
        return r ? toScript(r) : null;
      },
      async all(): Promise<LabScript[]> {
        return (await rows(cur`SELECT * FROM lab_scripts ORDER BY created_at DESC, id`)).map(toScript);
      },
      async addVersion(v: LabScriptVersion): Promise<void> {
        await cur`INSERT INTO lab_script_versions (script_id, version, body_json, gate_json, created_at, edit_diff) VALUES (${v.scriptId}, ${v.version}, ${JSON.stringify(LabScriptBodySchema.parse(v.body))}, ${JSON.stringify(LabGateSchema.parse(v.gate))}, ${v.createdAt}, ${v.editDiff})`;
      },
      async versions(scriptId: string): Promise<LabScriptVersion[]> {
        return (await rows(cur`SELECT * FROM lab_script_versions WHERE script_id = ${scriptId} ORDER BY version`)).map(toVersion);
      },
      async latestVersion(scriptId: string): Promise<LabScriptVersion | null> {
        const r = await oneR(cur`SELECT * FROM lab_script_versions WHERE script_id = ${scriptId} ORDER BY version DESC LIMIT 1`);
        return r ? toVersion(r) : null;
      },
      async markPublished(id: string, postId: string): Promise<boolean> {
        return (await changes(cur`UPDATE lab_scripts SET status = 'published', published_post_id = ${postId} WHERE id = ${id}`)) > 0;
      },
    },

    outcomes: {
      async add(o: LabOutcome): Promise<void> {
        await cur`INSERT INTO lab_outcomes (script_id, post_id, captured_at, breakout, depth) VALUES (${o.scriptId}, ${o.postId}, ${o.capturedAt}, ${o.breakout}, ${o.depth})`;
      },
      async all(): Promise<LabOutcome[]> {
        return (await rows(cur`SELECT * FROM lab_outcomes ORDER BY captured_at`)).map((r) => ({ scriptId: String(r.script_id), postId: String(r.post_id), capturedAt: String(r.captured_at), breakout: (r.breakout as number | null) ?? null, depth: (r.depth as number | null) ?? null }));
      },
    },

    priors: {
      async set(p: LabPrior): Promise<void> {
        await cur`
          INSERT INTO lab_priors (key, value_json, n, supersedes_default, updated_at) VALUES (${p.key}, ${JSON.stringify(p.value ?? null)}, ${p.n}, ${int(p.supersedesDefault)}, ${p.updatedAt})
          ON CONFLICT(key) DO UPDATE SET value_json = EXCLUDED.value_json, n = EXCLUDED.n, supersedes_default = EXCLUDED.supersedes_default, updated_at = EXCLUDED.updated_at`;
      },
      async get(key: string): Promise<LabPrior | null> {
        const r = await oneR(cur`SELECT * FROM lab_priors WHERE key = ${key}`);
        return r ? { key: String(r.key), value: json(r.value_json, null), n: Number(r.n), supersedesDefault: bool(r.supersedes_default), updatedAt: String(r.updated_at) } : null;
      },
      async all(): Promise<LabPrior[]> {
        return (await rows(cur`SELECT * FROM lab_priors ORDER BY key`)).map((r) => ({ key: String(r.key), value: json(r.value_json, null), n: Number(r.n), supersedesDefault: bool(r.supersedes_default), updatedAt: String(r.updated_at) }));
      },
      /** v2: every prior whose key starts with `prefix` (`job:`, `health:`, `jobcfg:`, `pricing:`), in key order. */
      async byPrefix(prefix: string): Promise<LabPrior[]> {
        return (await rows(cur`SELECT * FROM lab_priors WHERE substr(key, 1, ${prefix.length}) = ${prefix} ORDER BY key`)).map((r) => ({ key: String(r.key), value: json(r.value_json, null), n: Number(r.n), supersedesDefault: bool(r.supersedes_default), updatedAt: String(r.updated_at) }));
      },
      async remove(key: string): Promise<boolean> {
        return (await changes(cur`DELETE FROM lab_priors WHERE key = ${key}`)) > 0;
      },
    },

    runs: {
      async insert(r: LabRun): Promise<void> {
        const v = LabRunSchema.parse(r);
        await cur`
          INSERT INTO lab_runs (id, kind, apify_run_id, dataset_id, actor, input_json, status, items, cost_usd, dry, started_at, finished_at, error, line, job, scheduled, batch_id, progress_json) VALUES (${v.id}, ${v.kind}, ${v.apifyRunId}, ${v.datasetId}, ${v.actor}, ${JSON.stringify(v.input ?? {})}, ${v.status}, ${v.items}, ${v.costUsd}, ${int(v.dry)}, ${v.startedAt}, ${v.finishedAt}, ${v.error}, ${v.line ?? null}, ${v.job ?? null}, ${int(Boolean(v.scheduled))}, ${v.batchId ?? null}, ${v.progress ? JSON.stringify(v.progress) : null})`;
      },
      async update(id: string, patch: Partial<Omit<LabRun, 'id'>>): Promise<LabRun | null> {
        const got = await lab.runs.get(id);
        if (!got) return null;
        const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
        const next = LabRunSchema.parse({ ...got, ...defined, id });
        await cur`
          UPDATE lab_runs SET kind = ${next.kind}, apify_run_id = ${next.apifyRunId}, dataset_id = ${next.datasetId}, actor = ${next.actor}, input_json = ${JSON.stringify(next.input ?? {})}, status = ${next.status}, items = ${next.items}, cost_usd = ${next.costUsd}, dry = ${int(next.dry)}, started_at = ${next.startedAt}, finished_at = ${next.finishedAt}, error = ${next.error}, line = ${next.line ?? null}, job = ${next.job ?? null}, scheduled = ${int(Boolean(next.scheduled))}, batch_id = ${next.batchId ?? null}, progress_json = ${next.progress ? JSON.stringify(next.progress) : null} WHERE id = ${id}`;
        return next;
      },
      async get(id: string): Promise<LabRun | null> {
        const r = await oneR(cur`SELECT * FROM lab_runs WHERE id = ${id}`);
        return r ? toRun(r) : null;
      },
      async recent(limit = 50): Promise<LabRun[]> {
        return (await rows(cur`SELECT * FROM lab_runs ORDER BY started_at DESC, id LIMIT ${limit}`)).map(toRun);
      },
      /** Runs started at or after `sinceIso`, newest first, optionally of one kind (the sync planner reads cadence from these). */
      async since(sinceIso: string, kind?: LabRun['kind']): Promise<LabRun[]> {
        return (await rows(kind ? cur`SELECT * FROM lab_runs WHERE started_at >= ${sinceIso} AND kind = ${kind} ORDER BY started_at DESC, id` : cur`SELECT * FROM lab_runs WHERE started_at >= ${sinceIso} ORDER BY started_at DESC, id`)).map(toRun);
      },
      /** Runs still waiting on Apify (advance-on-read picks these up). */
      async open(): Promise<LabRun[]> {
        return (await rows(cur`SELECT * FROM lab_runs WHERE status IN ('queued', 'running') ORDER BY started_at`)).map(toRun);
      },
      /** 09.4.2: every run of one batch (`lbat-...`), oldest first. */
      async byBatch(batchId: string): Promise<LabRun[]> {
        return (await rows(cur`SELECT * FROM lab_runs WHERE batch_id = ${batchId} ORDER BY started_at, id`)).map(toRun);
      },
      /** 09.5.3 single-run guard: open runs of one actor. */
      async openForActor(actor: string): Promise<LabRun[]> {
        return (await rows(cur`SELECT * FROM lab_runs WHERE actor = ${actor} AND status IN ('queued', 'running') ORDER BY started_at`)).map(toRun);
      },
    },

    spend: {
      async add(s: LabSpend): Promise<number> {
        const v = LabSpendSchema.parse(s);
        const r = await oneR(cur`
          INSERT INTO lab_spend (run_id, provider, units, est_usd, actual_usd, dry, at, line, reserved_usd, actual_source, events_json, settled_at) VALUES (${v.runId}, ${v.provider}, ${v.units}, ${v.estUsd}, ${v.actualUsd}, ${int(v.dry)}, ${v.at}, ${v.line ?? defaultLine(v.provider)}, ${v.reservedUsd ?? null}, ${v.actualSource ?? (v.dry ? 'dry' : null)}, ${v.events ? JSON.stringify(v.events) : null}, ${v.settledAt ?? null})
          RETURNING id`);
        return Number(r!.id);
      },
      /** Record the actual charge once the run finished (Apify usageTotalUsd). v2: events, source and time (08.6.3 item 3). */
      async settle(runId: string, actualUsd: number, units?: number, opts: { events?: Record<string, number> | null; source?: 'provider' | 'published_price'; at?: string } = {}): Promise<boolean> {
        const source = opts.source ?? 'provider';
        const at = opts.at ?? new Date().toISOString();
        const events = opts.events ? JSON.stringify(opts.events) : null;
        return (
          units === undefined
            ? (await changes(cur`UPDATE lab_spend SET actual_usd = ${actualUsd}, actual_source = ${source}, events_json = COALESCE(${events}, events_json), settled_at = ${at} WHERE run_id = ${runId}`)) > 0
            : (await changes(cur`UPDATE lab_spend SET actual_usd = ${actualUsd}, units = ${units}, actual_source = ${source}, events_json = COALESCE(${events}, events_json), settled_at = ${at} WHERE run_id = ${runId}`)) > 0
        );
      },
      async forRun(runId: string): Promise<LabSpend[]> {
        return (await rows(cur`SELECT * FROM lab_spend WHERE run_id = ${runId} ORDER BY id`)).map(toSpend);
      },
      /** Rows at or after `sinceIso`, oldest first. */
      async since(sinceIso: string, provider?: LabSpendProvider): Promise<LabSpend[]> {
        return (await rows(provider ? cur`SELECT * FROM lab_spend WHERE at >= ${sinceIso} AND provider = ${provider} ORDER BY at, id` : cur`SELECT * FROM lab_spend WHERE at >= ${sinceIso} ORDER BY at, id`)).map(toSpend);
      },
      async all(): Promise<LabSpend[]> {
        return (await rows(cur`SELECT * FROM lab_spend ORDER BY at, id`)).map(toSpend);
      },
    },

    /* ── v2 accessors (S0; signatures from 04 8, 05 16, 06 12, 07 7.11 and 7.13.3, 09 09.6) ── */

    controls: {
      async upsert(c: LabControl): Promise<void> {
        const v = LabControlSchema.parse(c);
        await cur`
          INSERT INTO lab_controls (post_id, role, stratum, sampling_prob, eligible_n, drawn_n, seed, verdict_age_h, verdict_ratio, drawn_at, status, measure_version) VALUES (${v.postId}, ${v.role}, ${v.stratum}, ${v.samplingProb}, ${v.eligibleN}, ${v.drawnN}, ${v.seed}, ${v.verdictAgeH}, ${v.verdictRatio}, ${v.drawnAt}, ${v.status}, ${v.measureVersion})
          ON CONFLICT(post_id) DO UPDATE SET
            role = EXCLUDED.role, stratum = EXCLUDED.stratum, sampling_prob = EXCLUDED.sampling_prob, eligible_n = EXCLUDED.eligible_n, drawn_n = EXCLUDED.drawn_n, seed = EXCLUDED.seed,
            verdict_age_h = EXCLUDED.verdict_age_h, verdict_ratio = EXCLUDED.verdict_ratio, drawn_at = EXCLUDED.drawn_at, status = EXCLUDED.status, measure_version = EXCLUDED.measure_version`;
      },
      async get(postId: string): Promise<LabControl | null> {
        const r = await oneR(cur`SELECT * FROM lab_controls WHERE post_id = ${postId}`);
        return r ? toControl(r) : null;
      },
      async byStratum(stratum: string): Promise<LabControl[]> {
        return (await rows(cur`SELECT * FROM lab_controls WHERE stratum = ${stratum} ORDER BY drawn_at, post_id`)).map(toControl);
      },
      async all(): Promise<LabControl[]> {
        return (await rows(cur`SELECT * FROM lab_controls ORDER BY drawn_at, post_id`)).map(toControl);
      },
      async setStatus(postId: string, status: LabControlStatus): Promise<boolean> {
        return (await changes(cur`UPDATE lab_controls SET status = ${status} WHERE post_id = ${postId}`)) > 0;
      },
    },

    events: {
      async get(id: string): Promise<LabEvent | null> {
        const r = await oneR(cur`SELECT * FROM lab_events WHERE id = ${id}`);
        return r ? toEvent(r) : null;
      },
      /** The live (not merged, not dismissed) event with this canonical key. */
      async byKey(key: string): Promise<LabEvent | null> {
        const r = await oneR(cur`SELECT * FROM lab_events WHERE key = ${key} AND status NOT IN ('merged','dismissed')`);
        return r ? toEvent(r) : null;
      },
      async all(filter: { status?: LabEventStatus[]; since?: string } = {}): Promise<LabEvent[]> {
        const where: string[] = [];
        const args: unknown[] = [];
        if (filter.status?.length) {
          where.push(`status = ANY($${args.length + 1})`);
          args.push(filter.status);
        }
        if (filter.since) {
          where.push(`COALESCE(t0, first_seen_at) >= $${args.length + 1}`);
          args.push(filter.since);
        }
        return (
          await rows(cur.unsafe(`SELECT * FROM lab_events ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY COALESCE(t0, first_seen_at) DESC, id`, args as never[]))
        ).map(toEvent);
      },
      async upsert(e: LabEvent): Promise<void> {
        const v = LabEventSchema.parse(e);
        await cur`
          INSERT INTO lab_events (id, key, name, vendor, aliases_json, status, merged_into, dismiss_reason, novelty, novelty_source, class, class_basis, class_json, wiki_article, attention_json, t0, t0_rule, t0_ping_id, t0_revised_at, confirmed_at, first_seen_at, source_count, sources_json, wave_n, wave_started_at, window_state, window_opens_at, window_closing_at, window_closes_at, window_changed_at, window_reason, window_log_json, cluster_id, created_at, updated_at)
          VALUES (${v.id}, ${v.key}, ${v.name}, ${v.vendor}, ${JSON.stringify(v.aliases)}, ${v.status}, ${v.mergedInto}, ${v.dismissReason}, ${v.novelty}, ${v.noveltySource}, ${v.class}, ${v.classBasis}, ${JSON.stringify(v.classInfo)}, ${v.wikiArticle}, ${JSON.stringify(v.attention)}, ${v.t0}, ${v.t0Rule}, ${v.t0PingId}, ${v.t0RevisedAt}, ${v.confirmedAt}, ${v.firstSeenAt}, ${v.sourceCount}, ${JSON.stringify(v.sources)}, ${v.waveN}, ${v.waveStartedAt}, ${v.windowState}, ${v.windowOpensAt}, ${v.windowClosingAt}, ${v.windowClosesAt}, ${v.windowChangedAt}, ${v.windowReason}, ${JSON.stringify(v.windowLog)}, ${v.clusterId}, ${v.createdAt}, ${v.updatedAt})
          ON CONFLICT(id) DO UPDATE SET
            key = EXCLUDED.key, name = EXCLUDED.name, vendor = EXCLUDED.vendor, aliases_json = EXCLUDED.aliases_json, status = EXCLUDED.status, merged_into = EXCLUDED.merged_into,
            dismiss_reason = EXCLUDED.dismiss_reason, novelty = EXCLUDED.novelty, novelty_source = EXCLUDED.novelty_source, class = EXCLUDED.class, class_basis = EXCLUDED.class_basis,
            class_json = EXCLUDED.class_json, wiki_article = EXCLUDED.wiki_article, attention_json = EXCLUDED.attention_json, t0 = EXCLUDED.t0, t0_rule = EXCLUDED.t0_rule,
            t0_ping_id = EXCLUDED.t0_ping_id, t0_revised_at = EXCLUDED.t0_revised_at, confirmed_at = EXCLUDED.confirmed_at, first_seen_at = EXCLUDED.first_seen_at,
            source_count = EXCLUDED.source_count, sources_json = EXCLUDED.sources_json, wave_n = EXCLUDED.wave_n, wave_started_at = EXCLUDED.wave_started_at,
            window_state = EXCLUDED.window_state, window_opens_at = EXCLUDED.window_opens_at, window_closing_at = EXCLUDED.window_closing_at, window_closes_at = EXCLUDED.window_closes_at,
            window_changed_at = EXCLUDED.window_changed_at, window_reason = EXCLUDED.window_reason, window_log_json = EXCLUDED.window_log_json, cluster_id = EXCLUDED.cluster_id,
            created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at`;
      },
      async setStatus(id: string, status: LabEventStatus, extra: { mergedInto?: string | null; dismissReason?: string | null; at?: string } = {}): Promise<boolean> {
        return (
          (await changes(cur`UPDATE lab_events SET status = ${status}, merged_into = COALESCE(${extra.mergedInto ?? null}, merged_into), dismiss_reason = COALESCE(${extra.dismissReason ?? null}, dismiss_reason), updated_at = ${extra.at ?? new Date().toISOString()} WHERE id = ${id}`)) > 0
        );
      },
    },

    eventPings: {
      async get(id: string): Promise<LabEventPing | null> {
        const r = await oneR(cur`SELECT * FROM lab_event_pings WHERE id = ${id}`);
        return r ? toPing(r) : null;
      },
      async upsert(p: LabEventPing): Promise<void> {
        const v = LabEventPingSchema.parse(p);
        await cur`
          INSERT INTO lab_event_pings (id, source, family, external_id, event_id, match_rule, name, name_key, title, url, author, vendor, source_time, first_seen_at, last_seen_at, prev_seen_at, metric_first, metric_prev, metric_last, rank, velocity_per_h, robust_z, is_launch, is_baseline, qualifies, qualify_reason, fake_star, fake_star_json, lexicon, dry)
          VALUES (${v.id}, ${v.source}, ${v.family}, ${v.externalId}, ${v.eventId}, ${v.matchRule}, ${v.name}, ${v.nameKey}, ${v.title}, ${v.url}, ${v.author}, ${v.vendor}, ${v.sourceTime}, ${v.firstSeenAt}, ${v.lastSeenAt}, ${v.prevSeenAt}, ${v.metricFirst}, ${v.metricPrev}, ${v.metricLast}, ${v.rank}, ${v.velocityPerH}, ${v.robustZ}, ${int(v.isLaunch)}, ${int(v.isBaseline)}, ${int(v.qualifies)}, ${v.qualifyReason}, ${nint(v.fakeStar)}, ${v.fakeStarInfo == null ? null : JSON.stringify(v.fakeStarInfo)}, ${int(v.lexicon)}, ${int(v.dry)})
          ON CONFLICT(id) DO UPDATE SET
            source = EXCLUDED.source, family = EXCLUDED.family, external_id = EXCLUDED.external_id, event_id = EXCLUDED.event_id, match_rule = EXCLUDED.match_rule, name = EXCLUDED.name,
            name_key = EXCLUDED.name_key, title = EXCLUDED.title, url = EXCLUDED.url, author = EXCLUDED.author, vendor = EXCLUDED.vendor, source_time = EXCLUDED.source_time,
            first_seen_at = EXCLUDED.first_seen_at, last_seen_at = EXCLUDED.last_seen_at, prev_seen_at = EXCLUDED.prev_seen_at, metric_first = EXCLUDED.metric_first,
            metric_prev = EXCLUDED.metric_prev, metric_last = EXCLUDED.metric_last, rank = EXCLUDED.rank, velocity_per_h = EXCLUDED.velocity_per_h, robust_z = EXCLUDED.robust_z,
            is_launch = EXCLUDED.is_launch, is_baseline = EXCLUDED.is_baseline, qualifies = EXCLUDED.qualifies, qualify_reason = EXCLUDED.qualify_reason, fake_star = EXCLUDED.fake_star,
            fake_star_json = EXCLUDED.fake_star_json, lexicon = EXCLUDED.lexicon, dry = EXCLUDED.dry`;
      },
      async forEvent(eventId: string): Promise<LabEventPing[]> {
        return (await rows(cur`SELECT * FROM lab_event_pings WHERE event_id = ${eventId} ORDER BY first_seen_at, id`)).map(toPing);
      },
      async forSource(source: LabRadarSource, since: string): Promise<LabEventPing[]> {
        return (await rows(cur`SELECT * FROM lab_event_pings WHERE source = ${source} AND first_seen_at >= ${since} ORDER BY first_seen_at, id`)).map(toPing);
      },
      async unattached(since: string): Promise<LabEventPing[]> {
        return (await rows(cur`SELECT * FROM lab_event_pings WHERE event_id IS NULL AND first_seen_at >= ${since} ORDER BY first_seen_at, id`)).map(toPing);
      },
      /** 05 5.6: unattached pings older than `before` are deleted; attached pings are kept. */
      async deleteOlderUnattached(before: string): Promise<number> {
        return changes(cur`DELETE FROM lab_event_pings WHERE event_id IS NULL AND last_seen_at < ${before}`);
      },
      async all(): Promise<LabEventPing[]> {
        return (await rows(cur`SELECT * FROM lab_event_pings ORDER BY first_seen_at, id`)).map(toPing);
      },
    },

    eventCoverage: {
      async upsert(c: LabEventCoverage): Promise<void> {
        const v = LabEventCoverageSchema.parse(c);
        await cur`
          INSERT INTO lab_event_coverage (event_id, post_id, source_id, platform, is_owned, posted_at, hours_since_t0, wave_n, wave_position, creator_rank, match_rule, confidence, confirmed, angle, angle_source, ratio, ratio_age_h, is_breakout, computed_at)
          VALUES (${v.eventId}, ${v.postId}, ${v.sourceId}, ${v.platform}, ${int(v.isOwned)}, ${v.postedAt}, ${v.hoursSinceT0}, ${v.waveN}, ${v.wavePosition}, ${v.creatorRank}, ${v.matchRule}, ${v.confidence}, ${nint(v.confirmed)}, ${v.angle}, ${v.angleSource}, ${v.ratio}, ${v.ratioAgeH}, ${int(v.isBreakout)}, ${v.computedAt})
          ON CONFLICT(event_id, post_id) DO UPDATE SET
            source_id = EXCLUDED.source_id, platform = EXCLUDED.platform, is_owned = EXCLUDED.is_owned, posted_at = EXCLUDED.posted_at, hours_since_t0 = EXCLUDED.hours_since_t0,
            wave_n = EXCLUDED.wave_n, wave_position = EXCLUDED.wave_position, creator_rank = EXCLUDED.creator_rank, match_rule = EXCLUDED.match_rule, confidence = EXCLUDED.confidence,
            confirmed = EXCLUDED.confirmed, angle = EXCLUDED.angle, angle_source = EXCLUDED.angle_source, ratio = EXCLUDED.ratio, ratio_age_h = EXCLUDED.ratio_age_h,
            is_breakout = EXCLUDED.is_breakout, computed_at = EXCLUDED.computed_at`;
      },
      async forEvent(eventId: string): Promise<LabEventCoverage[]> {
        return (await rows(cur`SELECT * FROM lab_event_coverage WHERE event_id = ${eventId} ORDER BY posted_at, post_id`)).map(toCoverage);
      },
      async forPost(postId: string): Promise<LabEventCoverage[]> {
        return (await rows(cur`SELECT * FROM lab_event_coverage WHERE post_id = ${postId} ORDER BY event_id`)).map(toCoverage);
      },
      async remove(eventId: string, postId: string): Promise<boolean> {
        return (await changes(cur`DELETE FROM lab_event_coverage WHERE event_id = ${eventId} AND post_id = ${postId}`)) > 0;
      },
      async all(): Promise<LabEventCoverage[]> {
        return (await rows(cur`SELECT * FROM lab_event_coverage ORDER BY event_id, posted_at, post_id`)).map(toCoverage);
      },
    },

    /** The lab_brief table (05 16). */
    morningBrief: {
      async get(day: string): Promise<LabMorningBrief | null> {
        const r = await oneR(cur`SELECT * FROM lab_brief WHERE day = ${day}`);
        return r ? toBrief(r) : null;
      },
      async latest(): Promise<LabMorningBrief | null> {
        const r = await oneR(cur`SELECT * FROM lab_brief ORDER BY day DESC LIMIT 1`);
        return r ? toBrief(r) : null;
      },
      async upsert(b: LabMorningBrief): Promise<void> {
        const v = LabMorningBriefSchema.parse(b);
        await cur`
          INSERT INTO lab_brief (id, day, composed_at, items_json, dedupe_keys_json, text, sent_at, sent_via, send_error, dry) VALUES (${v.id}, ${v.day}, ${v.composedAt}, ${JSON.stringify(v.items)}, ${JSON.stringify(v.dedupeKeys)}, ${v.text}, ${v.sentAt}, ${v.sentVia}, ${v.sendError}, ${int(v.dry)})
          ON CONFLICT(id) DO UPDATE SET
            day = EXCLUDED.day, composed_at = EXCLUDED.composed_at, items_json = EXCLUDED.items_json, dedupe_keys_json = EXCLUDED.dedupe_keys_json, text = EXCLUDED.text,
            sent_at = EXCLUDED.sent_at, sent_via = EXCLUDED.sent_via, send_error = EXCLUDED.send_error, dry = EXCLUDED.dry`;
      },
      /** Days on or after `day` (YYYY-MM-DD), newest first. */
      async since(day: string): Promise<LabMorningBrief[]> {
        return (await rows(cur`SELECT * FROM lab_brief WHERE day >= ${day} ORDER BY day DESC`)).map(toBrief);
      },
    },

    predictions: {
      async insert(p: LabPrediction): Promise<void> {
        const v = LabPredictionSchema.parse(p);
        await cur`
          INSERT INTO lab_predictions (id, origin, predictor, predictor_version, kind, script_id, script_version, post_id, source_id, platform, surface, ref_age_h, as_of, frozen_at, backtest_origin, band, score,
            ratio_point, ratio_lo, ratio_hi, views_point, views_lo, views_hi, p_breakout, interval_level, baseline_7d_views, baseline_n, inputs_json, note, payload_sha256, late, status, void_reason, voided_at,
            outcome_views_7d, outcome_ratio_7d, outcome_band, outcome_is_breakout, outcome_method, hit_band, in_interval, abs_log_err, test_id, pair_right, graded_at, dry)
          VALUES (${v.id}, ${v.origin}, ${v.predictor}, ${v.predictorVersion}, ${v.kind}, ${v.scriptId}, ${v.scriptVersion}, ${v.postId}, ${v.sourceId}, ${v.platform}, ${v.surface}, ${v.refAgeH}, ${v.asOf}, ${v.frozenAt}, ${v.backtestOrigin}, ${v.band}, ${v.score},
            ${v.ratioPoint}, ${v.ratioLo}, ${v.ratioHi}, ${v.viewsPoint}, ${v.viewsLo}, ${v.viewsHi}, ${v.pBreakout}, ${v.intervalLevel}, ${v.baseline7dViews}, ${v.baselineN}, ${JSON.stringify(v.inputs)}, ${v.note}, ${v.payloadSha256}, ${int(v.late)}, ${v.status}, ${v.voidReason}, ${v.voidedAt},
            ${v.outcomeViews7d}, ${v.outcomeRatio7d}, ${v.outcomeBand}, ${nint(v.outcomeIsBreakout)}, ${v.outcomeMethod}, ${nint(v.hitBand)}, ${nint(v.inInterval)}, ${v.absLogErr}, ${v.testId}, ${nint(v.pairRight)}, ${v.gradedAt}, ${int(v.dry)})`;
      },
      async get(id: string): Promise<LabPrediction | null> {
        const r = await oneR(cur`SELECT * FROM lab_predictions WHERE id = ${id}`);
        return r ? toPrediction(r) : null;
      },
      async forScript(scriptId: string): Promise<LabPrediction[]> {
        return (await rows(cur`SELECT * FROM lab_predictions WHERE script_id = ${scriptId} ORDER BY frozen_at, id`)).map(toPrediction);
      },
      async forPost(postId: string): Promise<LabPrediction[]> {
        return (await rows(cur`SELECT * FROM lab_predictions WHERE post_id = ${postId} ORDER BY frozen_at, id`)).map(toPrediction);
      },
      /** Newest first. Default limit 200. */
      async list(filter: { origin?: LabPrediction['origin']; status?: LabPrediction['status']; predictor?: string; kind?: LabPrediction['kind']; scriptId?: string; postId?: string; dry?: boolean; limit?: number } = {}): Promise<LabPrediction[]> {
        const where: string[] = [];
        const args: unknown[] = [];
        const eq = (col: string, v: unknown) => {
          where.push(`${col} = $${args.length + 1}`);
          args.push(v);
        };
        if (filter.origin) eq('origin', filter.origin);
        if (filter.status) eq('status', filter.status);
        if (filter.predictor) eq('predictor', filter.predictor);
        if (filter.kind) eq('kind', filter.kind);
        if (filter.scriptId) eq('script_id', filter.scriptId);
        if (filter.postId) eq('post_id', filter.postId);
        if (filter.dry !== undefined) eq('dry', int(filter.dry));
        return (await rows(cur.unsafe(`SELECT * FROM lab_predictions ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY frozen_at DESC, id LIMIT $${args.length + 1}`, [...args, filter.limit ?? 200] as never[]))).map(toPrediction);
      },
      /** 06 2.5: link a script's live, non-void pre-post rows to the published post, once. */
      async linkPost(scriptId: string, postId: string, late: boolean): Promise<number> {
        return changes(cur`UPDATE lab_predictions SET post_id = ${postId}, late = ${int(late)} WHERE script_id = ${scriptId} AND post_id IS NULL AND origin = 'live' AND kind = 'pre_post' AND status <> 'void'`);
      },
      /** 06 2.5 (lane L): link one row, with its own `late` (rows of one script can be frozen at different times). */
      async linkOne(id: string, postId: string, late: boolean): Promise<boolean> {
        return (await changes(cur`UPDATE lab_predictions SET post_id = ${postId}, late = ${int(late)} WHERE id = ${id} AND post_id IS NULL AND status <> 'void'`)) > 0;
      },
      async grade(id: string, g: LabPredictionGrade): Promise<boolean> {
        return (
          (await changes(cur`UPDATE lab_predictions SET outcome_views_7d = ${g.outcomeViews7d}, outcome_ratio_7d = ${g.outcomeRatio7d}, outcome_band = ${g.outcomeBand}, outcome_is_breakout = ${nint(g.outcomeIsBreakout)}, outcome_method = ${g.outcomeMethod}, hit_band = ${nint(g.hitBand)}, in_interval = ${nint(g.inInterval)}, abs_log_err = ${g.absLogErr}, status = ${g.status}, graded_at = ${g.gradedAt} WHERE id = ${id}`)) > 0
        );
      },
      /** 06 4.4. `note` is a frozen field on live rows (06 2.4), so it is not rewritten here; the reason lives in the test row. */
      async gradePairwise(id: string, g: { testId: string | null; pairRight: boolean | null; status: 'graded' | 'ungradable'; note?: string; gradedAt?: string }): Promise<boolean> {
        return (
          (await changes(cur`UPDATE lab_predictions SET test_id = ${g.testId}, pair_right = ${nint(g.pairRight)}, status = ${g.status}, graded_at = ${g.gradedAt ?? new Date().toISOString()} WHERE id = ${id}`)) > 0
        );
      },
      async void(id: string, reason: string, at: string): Promise<boolean> {
        return (await changes(cur`UPDATE lab_predictions SET status = 'void', void_reason = ${reason}, voided_at = ${at} WHERE id = ${id}`)) > 0;
      },
      /** 06 7.4: the nightly backtest replaces its own rows for one predictor version; live rows are never touched. */
      async replaceBacktest(predictor: string, version: string, list: LabPrediction[]): Promise<void> {
        await exclusive(async () => {
          await sql.begin(async (tx) => {
            const prev = cur;
            cur = tx as unknown as Sql;
            try {
              await cur`DELETE FROM lab_predictions WHERE origin = 'backtest' AND predictor = ${predictor} AND predictor_version = ${version}`;
              for (const r of list) await lab.predictions.insert({ ...r, origin: 'backtest' });
            } finally {
              cur = prev;
            }
          });
        });
      },
    },

    evals: {
      /** One row per (predictor, scope, population, platform, window, day, dry): a re-run the same day replaces it. */
      async upsert(e: LabEval): Promise<void> {
        const v = LabEvalSchema.parse(e);
        await cur`
          INSERT INTO lab_evals (predictor, predictor_version, scope, population, platform, window_weeks, computed_date, computed_at, harness_version, origins, n_posts, n_creators, abstained, n_pairs,
            pairwise, pairwise_lo, pairwise_hi, spearman, spearman_lo, spearman_hi, log_mae, log_mae_baseline, mae_delta_lo, mae_delta_hi, coverage, coverage_lo, coverage_hi, coverage_n,
            pr_auc, pr_auc_lo, pr_auc_hi, base_rate, positives, band_hits_json, verdict_forecast, verdict_ranking, verdict_classifier, dry)
          VALUES (${v.predictor}, ${v.predictorVersion}, ${v.scope}, ${v.population}, ${v.platform}, ${v.windowWeeks}, ${v.computedDate}, ${v.computedAt}, ${v.harnessVersion}, ${v.origins}, ${v.nPosts}, ${v.nCreators}, ${v.abstained}, ${v.nPairs},
            ${v.pairwise}, ${v.pairwiseLo}, ${v.pairwiseHi}, ${v.spearman}, ${v.spearmanLo}, ${v.spearmanHi}, ${v.logMae}, ${v.logMaeBaseline}, ${v.maeDeltaLo}, ${v.maeDeltaHi}, ${v.coverage}, ${v.coverageLo}, ${v.coverageHi}, ${v.coverageN},
            ${v.prAuc}, ${v.prAucLo}, ${v.prAucHi}, ${v.baseRate}, ${v.positives}, ${JSON.stringify(v.bandHits)}, ${v.verdictForecast}, ${v.verdictRanking}, ${v.verdictClassifier}, ${int(v.dry)})
          ON CONFLICT(id) DO UPDATE SET
            predictor = EXCLUDED.predictor, predictor_version = EXCLUDED.predictor_version, scope = EXCLUDED.scope, population = EXCLUDED.population, platform = EXCLUDED.platform,
            window_weeks = EXCLUDED.window_weeks, computed_date = EXCLUDED.computed_date, computed_at = EXCLUDED.computed_at, harness_version = EXCLUDED.harness_version,
            origins = EXCLUDED.origins, n_posts = EXCLUDED.n_posts, n_creators = EXCLUDED.n_creators, abstained = EXCLUDED.abstained, n_pairs = EXCLUDED.n_pairs,
            pairwise = EXCLUDED.pairwise, pairwise_lo = EXCLUDED.pairwise_lo, pairwise_hi = EXCLUDED.pairwise_hi, spearman = EXCLUDED.spearman, spearman_lo = EXCLUDED.spearman_lo,
            spearman_hi = EXCLUDED.spearman_hi, log_mae = EXCLUDED.log_mae, log_mae_baseline = EXCLUDED.log_mae_baseline, mae_delta_lo = EXCLUDED.mae_delta_lo,
            mae_delta_hi = EXCLUDED.mae_delta_hi, coverage = EXCLUDED.coverage, coverage_lo = EXCLUDED.coverage_lo, coverage_hi = EXCLUDED.coverage_hi, coverage_n = EXCLUDED.coverage_n,
            pr_auc = EXCLUDED.pr_auc, pr_auc_lo = EXCLUDED.pr_auc_lo, pr_auc_hi = EXCLUDED.pr_auc_hi, base_rate = EXCLUDED.base_rate, positives = EXCLUDED.positives,
            band_hits_json = EXCLUDED.band_hits_json, verdict_forecast = EXCLUDED.verdict_forecast, verdict_ranking = EXCLUDED.verdict_ranking,
            verdict_classifier = EXCLUDED.verdict_classifier, dry = EXCLUDED.dry`;
      },
      async latest(predictor: string, scope: LabEval['scope'], population: LabEval['population'], platform: LabEval['platform'], windowWeeks: number): Promise<LabEval | null> {
        const r = await oneR(cur`SELECT * FROM lab_evals WHERE predictor = ${predictor} AND scope = ${scope} AND population = ${population} AND platform = ${platform} AND window_weeks = ${windowWeeks} ORDER BY computed_date DESC, id DESC LIMIT 1`);
        return r ? toEval(r) : null;
      },
      /** Oldest first, the last `weeks` computed dates. */
      async history(predictor: string, platform: LabEval['platform'], weeks: number): Promise<LabEval[]> {
        return (await rows(cur`SELECT * FROM (SELECT * FROM lab_evals WHERE predictor = ${predictor} AND platform = ${platform} ORDER BY computed_date DESC, id DESC LIMIT ${weeks}) t ORDER BY computed_date, id`)).map(toEval);
      },
      async all(): Promise<LabEval[]> {
        return (await rows(cur`SELECT * FROM lab_evals ORDER BY computed_date, id`)).map(toEval);
      },
    },

    retention: {
      async add(r: LabRetention): Promise<void> {
        const v = LabRetentionSchema.parse(r);
        await cur`
          INSERT INTO lab_retention (post_id, platform, source, captured_at, age_h, partial, curve_json, views, avg_view_duration_s, avg_view_pct, reach, likes, comments, saved, shares, total_interactions, avg_watch_time_ms, total_watch_time_ms, skip_rate, raw_json, dry)
          VALUES (${v.postId}, ${v.platform}, ${v.source}, ${v.capturedAt}, ${v.ageH}, ${int(v.partial)}, ${v.curve ? JSON.stringify(v.curve) : null}, ${v.views}, ${v.avgViewDurationS}, ${v.avgViewPct}, ${v.reach}, ${v.likes}, ${v.comments}, ${v.saved}, ${v.shares}, ${v.totalInteractions}, ${v.avgWatchTimeMs}, ${v.totalWatchTimeMs}, ${v.skipRate}, ${JSON.stringify(v.raw)}, ${int(v.dry)})
          ON CONFLICT(post_id, captured_at) DO UPDATE SET
            platform = EXCLUDED.platform, source = EXCLUDED.source, age_h = EXCLUDED.age_h, partial = EXCLUDED.partial, curve_json = EXCLUDED.curve_json, views = EXCLUDED.views,
            avg_view_duration_s = EXCLUDED.avg_view_duration_s, avg_view_pct = EXCLUDED.avg_view_pct, reach = EXCLUDED.reach, likes = EXCLUDED.likes, comments = EXCLUDED.comments,
            saved = EXCLUDED.saved, shares = EXCLUDED.shares, total_interactions = EXCLUDED.total_interactions, avg_watch_time_ms = EXCLUDED.avg_watch_time_ms,
            total_watch_time_ms = EXCLUDED.total_watch_time_ms, skip_rate = EXCLUDED.skip_rate, raw_json = EXCLUDED.raw_json, dry = EXCLUDED.dry`;
      },
      async forPost(postId: string): Promise<LabRetention[]> {
        return (await rows(cur`SELECT * FROM lab_retention WHERE post_id = ${postId} ORDER BY age_h`)).map(toRetention);
      },
      /** The newest read whose age is within `tolH` of `ageH`, or null. */
      async newestAtAge(postId: string, ageH: number, tolH: number): Promise<LabRetention | null> {
        const r = await oneR(cur`SELECT * FROM lab_retention WHERE post_id = ${postId} AND age_h BETWEEN ${ageH - tolH} AND ${ageH + tolH} ORDER BY captured_at DESC LIMIT 1`);
        return r ? toRetention(r) : null;
      },
      async all(): Promise<LabRetention[]> {
        return (await rows(cur`SELECT * FROM lab_retention ORDER BY post_id, age_h`)).map(toRetention);
      },
    },

    tests: {
      async create(t: LabTest): Promise<void> {
        const v = LabTestSchema.parse(t);
        await cur`
          INSERT INTO lab_tests (id, kind, title, hypothesis, variable, feature_key, expected_sign, script_id, platform, status, arms_json, judge_age_h, primary_metric, result, winner_arm, observed_sign, confirms, judge_detail_json, notes, plan_week, started_at, judged_at, created_at, updated_at, dry)
          VALUES (${v.id}, ${v.kind}, ${v.title}, ${v.hypothesis}, ${v.variable}, ${v.featureKey}, ${v.expectedSign}, ${v.scriptId}, ${v.platform}, ${v.status}, ${JSON.stringify(v.arms)}, ${v.judgeAgeH}, ${v.primaryMetric}, ${v.result}, ${v.winnerArm}, ${v.observedSign}, ${nint(v.confirms)}, ${JSON.stringify(v.judgeDetail)}, ${v.notes}, ${v.planWeek ?? null}, ${v.startedAt}, ${v.judgedAt}, ${v.createdAt}, ${v.updatedAt}, ${int(v.dry)})`;
      },
      async get(id: string): Promise<LabTest | null> {
        const r = await oneR(cur`SELECT * FROM lab_tests WHERE id = ${id}`);
        return r ? toTest(r) : null;
      },
      async all(filter: LabTestFilter = {}): Promise<LabTest[]> {
        const where: string[] = [];
        const args: unknown[] = [];
        if (filter.kind) { where.push(`kind = $${args.length + 1}`); args.push(filter.kind); }
        if (filter.status) { where.push(`status = $${args.length + 1}`); args.push(filter.status); }
        if (filter.featureKey) { where.push(`feature_key = $${args.length + 1}`); args.push(filter.featureKey); }
        if (filter.scriptId) { where.push(`script_id = $${args.length + 1}`); args.push(filter.scriptId); }
        if (filter.dry !== undefined) { where.push(`dry = $${args.length + 1}`); args.push(int(filter.dry)); }
        return (await rows(cur.unsafe(`SELECT * FROM lab_tests ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC, id`, args as never[]))).map(toTest);
      },
      /** Merge a patch (validated as a whole row); `updatedAt` defaults to now. */
      async update(id: string, patch: Partial<Omit<LabTest, 'id'>>): Promise<LabTest | null> {
        const got = await lab.tests.get(id);
        if (!got) return null;
        const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
        const next = LabTestSchema.parse({ ...got, updatedAt: new Date().toISOString(), ...defined, id });
        await cur`
          UPDATE lab_tests SET kind = ${next.kind}, title = ${next.title}, hypothesis = ${next.hypothesis}, variable = ${next.variable}, feature_key = ${next.featureKey}, expected_sign = ${next.expectedSign}, script_id = ${next.scriptId}, platform = ${next.platform}, status = ${next.status}, arms_json = ${JSON.stringify(next.arms)}, judge_age_h = ${next.judgeAgeH}, primary_metric = ${next.primaryMetric}, result = ${next.result}, winner_arm = ${next.winnerArm}, observed_sign = ${next.observedSign}, confirms = ${nint(next.confirms)}, judge_detail_json = ${JSON.stringify(next.judgeDetail)}, notes = ${next.notes}, plan_week = ${next.planWeek ?? null}, started_at = ${next.startedAt}, judged_at = ${next.judgedAt}, created_at = ${next.createdAt}, updated_at = ${next.updatedAt}, dry = ${int(next.dry)} WHERE id = ${id}`;
        return next;
      },
      async forFeature(featureKey: string): Promise<LabTest[]> {
        return lab.tests.all({ featureKey });
      },
    },

    embeddings: {
      async upsert(e: LabEmbedding): Promise<void> {
        await cur`
          INSERT INTO lab_embeddings (subject_kind, subject_id, model, dim, text_hash, vec, created_at) VALUES (${e.subjectKind}, ${e.subjectId}, ${e.model}, ${e.dim}, ${e.textHash}, ${vecToBlob(e.vec)}, ${e.createdAt})
          ON CONFLICT(subject_kind, subject_id, model) DO UPDATE SET dim = EXCLUDED.dim, text_hash = EXCLUDED.text_hash, vec = EXCLUDED.vec, created_at = EXCLUDED.created_at`;
      },
      async get(subjectKind: LabEmbedSubject, subjectId: string, model: string): Promise<LabEmbedding | null> {
        const r = await oneR(cur`SELECT * FROM lab_embeddings WHERE subject_kind = ${subjectKind} AND subject_id = ${subjectId} AND model = ${model}`);
        return r ? toEmbedding(r) : null;
      },
      /** Every vector of one kind and one model (search compares within one model only, 07 7.11). */
      async forKind(subjectKind: LabEmbedSubject, model: string): Promise<LabEmbedding[]> {
        return (await rows(cur`SELECT * FROM lab_embeddings WHERE subject_kind = ${subjectKind} AND model = ${model} ORDER BY subject_id`)).map(toEmbedding);
      },
      async count(subjectKind?: LabEmbedSubject, model?: string): Promise<number> {
        const where: string[] = [];
        const args: unknown[] = [];
        if (subjectKind) { where.push(`subject_kind = $${args.length + 1}`); args.push(subjectKind); }
        if (model) { where.push(`model = $${args.length + 1}`); args.push(model); }
        return Number(((await oneR(cur.unsafe(`SELECT COUNT(*) AS n FROM lab_embeddings ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`, args as never[]))) as { n: number }).n);
      },
    },

    comments: {
      async upsert(c: LabComment): Promise<void> {
        const v = LabCommentSchema.parse(c);
        await cur`
          INSERT INTO lab_comments (id, post_id, platform, author_hash, text, likes, replies, is_reply, by_creator, creator_heart, posted_at, captured_at, intent, intent_rule, run_id) VALUES (${v.id}, ${v.postId}, ${v.platform}, ${v.authorHash}, ${v.text}, ${v.likes}, ${v.replies}, ${int(v.isReply)}, ${int(v.byCreator)}, ${nint(v.creatorHeart)}, ${v.postedAt}, ${v.capturedAt}, ${v.intent}, ${v.intentRule}, ${v.runId})
          ON CONFLICT(id) DO UPDATE SET
            post_id = EXCLUDED.post_id, platform = EXCLUDED.platform, author_hash = EXCLUDED.author_hash, text = EXCLUDED.text, likes = EXCLUDED.likes, replies = EXCLUDED.replies,
            is_reply = EXCLUDED.is_reply, by_creator = EXCLUDED.by_creator, creator_heart = EXCLUDED.creator_heart, posted_at = EXCLUDED.posted_at, captured_at = EXCLUDED.captured_at,
            intent = EXCLUDED.intent, intent_rule = EXCLUDED.intent_rule, run_id = EXCLUDED.run_id`;
      },
      /** Newest first. */
      async forPost(postId: string, limit = 500): Promise<LabComment[]> {
        return (await rows(cur`SELECT * FROM lab_comments WHERE post_id = ${postId} ORDER BY COALESCE(posted_at, captured_at) DESC, id LIMIT ${limit}`)).map(toComment);
      },
      async all(): Promise<LabComment[]> {
        return (await rows(cur`SELECT * FROM lab_comments ORDER BY post_id, captured_at, id`)).map(toComment);
      },
      async count(postId?: string): Promise<number> {
        return Number(((await oneR(postId ? cur`SELECT COUNT(*) AS n FROM lab_comments WHERE post_id = ${postId}` : cur`SELECT COUNT(*) AS n FROM lab_comments`)) as { n: number }).n);
      },
    },

    /** 09.6 lab_forecasts. Rows are immutable once graded or void (trigger lab_forecasts_lock). */
    forecasts: {
      async insert(f: LabForecast): Promise<void> {
        const v = LabForecastSchema.parse(f);
        await cur`
          INSERT INTO lab_forecasts (id, kind, subject, frozen_at, inputs_json, predicted, lo, hi, expected_items, actual, actual_items, status, graded_at, dry) VALUES (${v.id}, ${v.kind}, ${v.subject}, ${v.frozenAt}, ${JSON.stringify(v.inputs)}, ${v.predicted}, ${v.lo}, ${v.hi}, ${v.expectedItems}, ${v.actual}, ${v.actualItems}, ${v.status}, ${v.gradedAt}, ${int(v.dry)})`;
      },
      async get(id: string): Promise<LabForecast | null> {
        const r = await oneR(cur`SELECT * FROM lab_forecasts WHERE id = ${id}`);
        return r ? toForecast(r) : null;
      },
      async bySubject(subject: string): Promise<LabForecast[]> {
        return (await rows(cur`SELECT * FROM lab_forecasts WHERE subject = ${subject} ORDER BY frozen_at, id`)).map(toForecast);
      },
      /** Rows still waiting to be graded (`open`, and `late` ones that may be re-graded once). */
      async open(kind?: LabForecastKind): Promise<LabForecast[]> {
        return (await rows(kind ? cur`SELECT * FROM lab_forecasts WHERE status IN ('open','late') AND kind = ${kind} ORDER BY frozen_at, id` : cur`SELECT * FROM lab_forecasts WHERE status IN ('open','late') ORDER BY frozen_at, id`)).map(toForecast);
      },
      async grade(id: string, g: { actual: number | null; actualItems?: number | null; status: 'graded' | 'late' | 'void'; gradedAt: string }): Promise<boolean> {
        return (await changes(cur`UPDATE lab_forecasts SET actual = ${g.actual}, actual_items = ${g.actualItems ?? null}, status = ${g.status}, graded_at = ${g.gradedAt} WHERE id = ${id}`)) > 0;
      },
      async all(kind?: LabForecastKind): Promise<LabForecast[]> {
        return (await rows(kind ? cur`SELECT * FROM lab_forecasts WHERE kind = ${kind} ORDER BY frozen_at, id` : cur`SELECT * FROM lab_forecasts ORDER BY frozen_at, id`)).map(toForecast);
      },
    },

    /** Row counts per table (cheap; for states and the screen context). */
    async counts(): Promise<Record<LabTable, number>> {
      const out = {} as Record<LabTable, number>;
      for (const t of LAB_TABLES) out[t] = Number(((await oneR(cur.unsafe(`SELECT COUNT(*) AS n FROM ${t}`))) as { n: number }).n);
      return out;
    },
    /** Nothing added and nothing scraped: no sources and no posts. */
    async isEmpty(): Promise<boolean> {
      return Number(((await oneR(cur`SELECT (SELECT COUNT(*) FROM lab_sources) + (SELECT COUNT(*) FROM lab_posts) AS n`)) as { n: number }).n) === 0;
    },
    /** Delete every lab row. Only the fixture world and tests call this. Live predictions cannot be
     *  deleted (06 2.4 trigger), so the trigger is dropped and re-created inside the same transaction. */
    async clearAll(): Promise<void> {
      await exclusive(async () => {
        await sql.begin(async (tx) => {
          const prev = cur;
          cur = tx as unknown as Sql;
          try {
            await cur`DROP TRIGGER IF EXISTS lab_predictions_no_delete ON lab_predictions`;
            for (const t of LAB_TABLES) await cur.unsafe(`DELETE FROM ${t}`);
            for (const stmt of LAB_PG_TRIGGERS_DDL.split(';')) {
              const text = stmt.trim();
              if (text) await cur.unsafe(text);
            }
          } finally {
            cur = prev;
          }
        });
      });
    },
    /* ── lane S sub-block: the raw handle, for the fixture scenario transforms only (08.7.2) ── */
    /** The underlying database. Sample/fixture world only — the cloud store has no raw handle. */
    async rawDb(): Promise<InstanceType<typeof Database>> {
      throw new Error('lab.rawDb is the sample world\u2019s sqlite escape hatch; it does not exist on the cloud store');
    },
    /* ── end lane S sub-block ── */
    async transaction<T>(fn: () => T): Promise<T> {
      return exclusive(async () => {
        const result = await sql.begin(async (tx) => {
          const prev = cur;
          cur = tx as unknown as Sql;
          try {
            return await fn();
          } finally {
            cur = prev;
          }
        });
        return result as T;
      });
    },
  };
  return { lab };
}
