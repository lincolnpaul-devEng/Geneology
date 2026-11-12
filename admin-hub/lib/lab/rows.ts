import {
  LabBeatSchema, LabCommentSchema, LabControlSchema, LabCreatorSnapshotSchema, LabDissectionSchema,
  LabEvalSchema, LabEventCoverageSchema, LabEventPingSchema, LabEventSchema, LabForecastSchema,
  LabFeatureLiftSchema, LabGateSchema, LabIdeaSchema, LabMeasureV2Schema, LabMeasureSchema, LabMorningBriefSchema,
  LabPostMetricsSchema, LabPostSchema, LabPredictionSchema, LabProfileSchema, LabRetentionSchema, LabRunSchema,
  LabScriptBodySchema, LabScriptSchema, LabSourceSchema, LabSpendSchema, LabTestSchema, LabTrendItemSchema,
  LabTrendSnapshotSchema, emptyGrounding,
  type LabCluster, type LabComment, type LabControl, type LabCreatorSnapshot, type LabDissection, type LabEmbedding,
  type LabEmbedSubject, type LabEval, type LabEvent, type LabEventCoverage, type LabEventPing, type LabExoReason,
  type LabForecast, type LabIdea, type LabMeasure, type LabMeasureV2, type LabMorningBrief, type LabPost,
  type LabPostMetrics, type LabPostTopic, type LabPrediction, type LabProfile, type LabRetention, type LabRun,
  type LabScript, type LabScriptVersion, type LabSource, type LabSpend, type LabSpendLine, type LabSpendProvider,
  type LabTest, type LabTranscript, type LabTrendItem, type LabTrendSnapshot,
} from '@/lib/schemas';
import { z } from 'zod';

type Row = Record<string, unknown>;

export const json = <T>(raw: unknown, fallback: T): T => {
  if (typeof raw !== 'string' || raw === '') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};
export const bool = (v: unknown) => v === 1 || v === true;
export const int = (b: boolean) => (b ? 1 : 0);

/** Every lab table, in dependency-free order (for clears and counts). */
export const LAB_TABLES = [
  'lab_sources', 'lab_creator_snapshots', 'lab_posts', 'lab_post_metrics', 'lab_transcripts', 'lab_dissections',
  'lab_post_topics', 'lab_measures', 'lab_clusters', 'lab_trend_snapshots', 'lab_trend_items', 'lab_profiles',
  'lab_ideas', 'lab_scripts', 'lab_script_versions', 'lab_outcomes', 'lab_priors', 'lab_runs', 'lab_spend',
  // v2 (S0; SPEC.md 3.4)
  'lab_controls', 'lab_events', 'lab_event_pings', 'lab_event_coverage', 'lab_brief',
  'lab_predictions', 'lab_evals', 'lab_retention', 'lab_tests', 'lab_embeddings', 'lab_comments', 'lab_forecasts',
] as const;
export type LabTable = (typeof LAB_TABLES)[number];

export const toSource = (r: Row): LabSource =>
  LabSourceSchema.parse({ id: r.id, kind: r.kind, platform: r.platform, handle: r.handle, url: r.url ?? null, displayName: r.display_name ?? '', status: r.status, addedAt: r.added_at, reason: r.reason ?? null, score: r.score ?? null });
export const toPost = (r: Row): LabPost =>
  LabPostSchema.parse({ id: r.id, sourceId: r.source_id, platform: r.platform, externalId: r.external_id, url: r.url, postedAt: r.posted_at ?? null, caption: r.caption ?? '', contentType: r.content_type ?? 'video', thumbnailUrl: r.thumbnail_url ?? null, mediaUrl: r.media_url ?? null, durationS: r.duration_s ?? null, isOwned: bool(r.is_owned), epoch: r.epoch ?? 'current', exoReason: r.exo_reason ?? null, exoNote: r.exo_note ?? null, exoAt: r.exo_at ?? null });
export const toMetrics = (r: Row): LabPostMetrics =>
  LabPostMetricsSchema.parse({ postId: r.post_id, capturedAt: r.captured_at, views: r.views ?? null, likes: r.likes ?? null, comments: r.comments ?? null, shares: r.shares ?? null, saves: r.saves ?? null, ageH: r.age_h ?? null, targetAgeH: r.target_age_h ?? null, readKind: r.read_kind ?? 'cycle', quotes: r.quotes ?? null });
export const toTranscript = (r: Row): LabTranscript => ({ postId: String(r.post_id), text: String(r.text ?? ''), wordCount: Number(r.word_count ?? 0), wpm: (r.wpm as number | null) ?? null, provider: String(r.provider ?? ''), costUsd: Number(r.cost_usd ?? 0), status: (r.status as LabTranscript['status']) ?? 'none' });
export const toDissection = (r: Row): LabDissection =>
  LabDissectionSchema.parse({
    postId: r.post_id, format: r.format, hookForm: r.hook_form, emotionalTrigger: r.emotional_trigger, hookChannel: r.hook_channel,
    hookText: r.hook_text ?? '', firstFrameText: r.first_frame_text ?? '', structureType: r.structure_type,
    beats: json(r.beats_json, []), pacing: r.pacing, pillar: r.pillar, ctaType: r.cta_type, tension: json(r.tension_json, null),
    confidences: json(r.confidences_json, {}), qualityNotes: r.quality_notes ?? '', modelId: r.model_id, promptVersion: r.prompt_version, analysedAt: r.analysed_at,
    framesUsed: Number(r.frames_used ?? 0), onScreenTextDensity: r.on_screen_text_density ?? null, faceFirstFrame: r.face_first_frame == null ? null : bool(r.face_first_frame), sheetPath: r.sheet_path ?? null,
  });
export const toTopic = (r: Row): LabPostTopic => ({ postId: String(r.post_id), topic: String(r.topic), angle: String(r.angle ?? ''), isPrimary: bool(r.is_primary), clusterId: (r.cluster_id as string | null) ?? null });
/** v2: every read returns the v2 shape (a superset of v1 LabMeasure); v1 rows get the column defaults. */
export const toMeasure = (r: Row): LabMeasureV2 =>
  LabMeasureV2Schema.parse({
    postId: r.post_id, depth: r.depth ?? null, breakout: r.breakout ?? null, breakoutLo: r.breakout_lo ?? null, breakoutHi: r.breakout_hi ?? null, baselineN: r.baseline_n ?? 0, baselineConfidence: r.baseline_confidence ?? 'low', reach: r.reach ?? null, velocity: r.velocity ?? null, trajectory: r.trajectory ?? null, quadrant: r.quadrant ?? null, isBreakout: bool(r.is_breakout), computedAt: r.computed_at,
    measureVersion: r.measure_version ?? 'measure-v1', metricBasis: r.metric_basis ?? 'views', judgedAgeH: r.judged_age_h ?? null, basisAtAge: r.basis_at_age ?? null, baselineLog: r.baseline_log ?? null, baselineVar: r.baseline_var ?? null, priorLog: r.prior_log ?? null, shrinkB: r.shrink_b ?? null, baselineSource: r.baseline_source ?? null,
    robustZ: r.robust_z ?? null, volatility: r.volatility ?? null, volatilityClass: r.volatility_class ?? null, maxOverMedian: r.max_over_median ?? null, nicheRatio: r.niche_ratio ?? null, dualHigh: bool(r.dual_high), trajectoryClass: r.trajectory_class ?? null, peakDayShare: r.peak_day_share ?? null, exoAuto: bool(r.exo_auto),
    sharesPerView: r.shares_per_view ?? null, savesPerView: r.saves_per_view ?? null, xActionScore: r.x_action_score ?? null, followersAsOf: r.followers_as_of ?? null, ages: json(r.ages_json, {}),
  });
export const toSnapshot = (r: Row): LabTrendSnapshot =>
  LabTrendSnapshotSchema.parse({ clusterId: r.cluster_id, day: r.day, posts: r.posts, breakouts: r.breakouts, creators: r.creators, platforms: r.platforms, feedMentions: r.feed_mentions, sourceCount: r.source_count, momentum: r.momentum ?? null, timing: r.timing ?? null });
export const toTrendItem = (r: Row): LabTrendItem =>
  LabTrendItemSchema.parse({ id: r.id, feed: r.feed, url: r.url, title: r.title, score: r.score ?? null, comments: r.comments ?? null, sources: json(r.sources_json, []), sourceCount: r.source_count, clusterId: r.cluster_id ?? null, seenAt: r.seen_at, actedOnAt: r.acted_on_at ?? null });
export const toProfile = (r: Row): LabProfile =>
  LabProfileSchema.parse({ id: r.id, formatFamily: r.format_family, label: r.label ?? '', version: r.version, windowDays: r.window_days, postsN: r.posts_n, breakoutsN: r.breakouts_n, features: z.array(LabFeatureLiftSchema).parse(json(r.features_json, [])), strand: z.array(LabBeatSchema).parse(json(r.strand_json, [])), stats: { wpm: null, durationS: null, ...json(r.stats_json, {}) }, createdAt: r.created_at, method: r.method ?? 'lift_wilson_v1', controlsN: Number(r.controls_n ?? 0), fdrQ: r.fdr_q ?? null });
export const toIdea = (r: Row): LabIdea =>
  LabIdeaSchema.parse({ id: r.id, title: r.title, clusterId: r.cluster_id ?? null, angle: r.angle ?? '', tension: json(r.tension_json, null), formatFamily: r.format_family, strand: json(r.strand_json, []), hookRecs: json(r.hook_recs_json, []), evidence: json(r.evidence_json, []), timing: r.timing ?? null, fit: r.fit, thin: bool(r.thin), status: r.status, dismissReason: r.dismiss_reason ?? null, createdAt: r.created_at, actedOnAt: r.acted_on_at ?? null,
    eventId: r.event_id ?? null, launchAngle: r.launch_angle ?? null, source: r.source ?? 'sync', batchId: r.batch_id ?? null, seedId: r.seed_id ?? null, notes: r.notes ?? null, hookForm: r.hook_form ?? null, hookTrigger: r.hook_trigger ?? null, vsProbability: r.vs_probability ?? null, mmrRank: r.mmr_rank ?? null,
    grounding: (() => { const g = json<Record<string, unknown>>(r.grounding_json, {}); return Object.keys(g).length ? g : emptyGrounding; })(), promptVersion: r.prompt_version ?? null });
export const toScript = (r: Row): LabScript =>
  LabScriptSchema.parse({ id: r.id, ideaId: r.idea_id ?? null, title: r.title, status: r.status, publishedPostId: r.published_post_id ?? null, createdAt: r.created_at });
export const toVersion = (r: Row): LabScriptVersion => ({
  scriptId: String(r.script_id),
  version: Number(r.version),
  body: LabScriptBodySchema.parse(json(r.body_json, {})),
  gate: LabGateSchema.parse({ passed: false, checks: [], scores: null, ...json(r.gate_json, {}) }),
  createdAt: String(r.created_at),
  editDiff: (r.edit_diff as string | null) ?? null,
});
export const toRun = (r: Row): LabRun =>
  LabRunSchema.parse({ id: r.id, kind: r.kind, apifyRunId: r.apify_run_id ?? null, datasetId: r.dataset_id ?? null, actor: r.actor ?? null, input: json(r.input_json, {}), status: r.status, items: r.items ?? null, costUsd: r.cost_usd ?? null, dry: bool(r.dry), startedAt: r.started_at, finishedAt: r.finished_at ?? null, error: r.error ?? null, line: r.line ?? null, job: r.job ?? null, scheduled: bool(r.scheduled), batchId: r.batch_id ?? null, progress: json(r.progress_json, null) });
export const toSpend = (r: Row): LabSpend =>
  LabSpendSchema.parse({ id: r.id, runId: r.run_id ?? null, provider: r.provider, units: r.units, estUsd: r.est_usd ?? null, actualUsd: r.actual_usd ?? null, dry: bool(r.dry), at: r.at, line: r.line ?? defaultLine(r.provider as LabSpendProvider), reservedUsd: r.reserved_usd ?? null, actualSource: r.actual_source ?? null, events: json(r.events_json, null), settledAt: r.settled_at ?? null });
/** v1 writers name only a provider: Apify work was all sync, every other provider is its own general line (08.6.4). */
export const defaultLine = (p: LabSpendProvider): LabSpendLine => (p === 'apify' ? 'apify.sync' : p);

/* ── v2 row mappers (S0). Column names are lib/db.ts LAB_V2_DDL's; shapes are lib/schemas.ts's. ── */
const nb = (v: unknown): boolean | null => (v === null || v === undefined ? null : bool(v));
export const toControl = (r: Row): LabControl =>
  LabControlSchema.parse({ postId: r.post_id, role: r.role, stratum: r.stratum, samplingProb: r.sampling_prob, eligibleN: r.eligible_n, drawnN: r.drawn_n, seed: r.seed, verdictAgeH: r.verdict_age_h, verdictRatio: r.verdict_ratio ?? null, drawnAt: r.drawn_at, status: r.status, measureVersion: r.measure_version });
export const toEvent = (r: Row): LabEvent =>
  LabEventSchema.parse({
    id: r.id, key: r.key, name: r.name, vendor: r.vendor ?? null, aliases: json(r.aliases_json, []), status: r.status, mergedInto: r.merged_into ?? null, dismissReason: r.dismiss_reason ?? null,
    novelty: r.novelty ?? null, noveltySource: r.novelty_source ?? null, class: r.class ?? 'unknown', classBasis: r.class_basis ?? null,
    classInfo: { peak: null, preMedian: null, baselineShare: null, day7Share: null, decidedAt: null, week5Share: null, classCorrect: null, ...json<Record<string, unknown>>(r.class_json, {}) },
    wikiArticle: r.wiki_article ?? null, attention: json(r.attention_json, []), t0: r.t0 ?? null, t0Rule: r.t0_rule ?? null, t0PingId: r.t0_ping_id ?? null, t0RevisedAt: r.t0_revised_at ?? null,
    confirmedAt: r.confirmed_at ?? null, firstSeenAt: r.first_seen_at, sourceCount: r.source_count ?? 0, sources: json(r.sources_json, []), waveN: r.wave_n ?? 1, waveStartedAt: r.wave_started_at ?? null,
    windowState: r.window_state ?? null, windowOpensAt: r.window_opens_at ?? null, windowClosingAt: r.window_closing_at ?? null, windowClosesAt: r.window_closes_at ?? null, windowChangedAt: r.window_changed_at ?? null, windowReason: r.window_reason ?? null,
    windowLog: json(r.window_log_json, []), clusterId: r.cluster_id ?? null, createdAt: r.created_at, updatedAt: r.updated_at,
  });
export const toPing = (r: Row): LabEventPing =>
  LabEventPingSchema.parse({
    id: r.id, source: r.source, family: r.family, externalId: r.external_id, eventId: r.event_id ?? null, matchRule: r.match_rule ?? null, name: r.name ?? null, nameKey: r.name_key ?? null,
    title: r.title ?? '', url: r.url ?? '', author: r.author ?? null, vendor: r.vendor ?? null, sourceTime: r.source_time ?? null, firstSeenAt: r.first_seen_at, lastSeenAt: r.last_seen_at, prevSeenAt: r.prev_seen_at ?? null,
    metricFirst: r.metric_first ?? null, metricPrev: r.metric_prev ?? null, metricLast: r.metric_last ?? null, rank: r.rank ?? null, velocityPerH: r.velocity_per_h ?? null, robustZ: r.robust_z ?? null,
    isLaunch: bool(r.is_launch), isBaseline: bool(r.is_baseline), qualifies: bool(r.qualifies), qualifyReason: r.qualify_reason ?? null, fakeStar: nb(r.fake_star), fakeStarInfo: json(r.fake_star_json, null), lexicon: bool(r.lexicon), dry: bool(r.dry),
  });
export const toCoverage = (r: Row): LabEventCoverage =>
  LabEventCoverageSchema.parse({
    eventId: r.event_id, postId: r.post_id, sourceId: r.source_id, platform: r.platform, isOwned: bool(r.is_owned), postedAt: r.posted_at, hoursSinceT0: r.hours_since_t0, waveN: r.wave_n, wavePosition: r.wave_position, creatorRank: r.creator_rank ?? null,
    matchRule: r.match_rule, confidence: r.confidence, confirmed: nb(r.confirmed), angle: r.angle, angleSource: r.angle_source, ratio: r.ratio ?? null, ratioAgeH: r.ratio_age_h ?? null, isBreakout: bool(r.is_breakout), computedAt: r.computed_at,
  });
export const toBrief = (r: Row): LabMorningBrief =>
  LabMorningBriefSchema.parse({ id: r.id, day: r.day, composedAt: r.composed_at, items: json(r.items_json, []), dedupeKeys: json(r.dedupe_keys_json, []), text: r.text ?? '', sentAt: r.sent_at ?? null, sentVia: r.sent_via ?? null, sendError: r.send_error ?? null, dry: bool(r.dry) });
export const toPrediction = (r: Row): LabPrediction =>
  LabPredictionSchema.parse({
    id: r.id, origin: r.origin, predictor: r.predictor, predictorVersion: r.predictor_version, kind: r.kind, scriptId: r.script_id ?? null, scriptVersion: r.script_version ?? null, postId: r.post_id ?? null, sourceId: r.source_id ?? null,
    platform: r.platform ?? null, surface: r.surface ?? null, refAgeH: r.ref_age_h ?? null, asOf: r.as_of, frozenAt: r.frozen_at, backtestOrigin: r.backtest_origin ?? null, band: r.band ?? null, score: r.score ?? null,
    ratioPoint: r.ratio_point ?? null, ratioLo: r.ratio_lo ?? null, ratioHi: r.ratio_hi ?? null, viewsPoint: r.views_point ?? null, viewsLo: r.views_lo ?? null, viewsHi: r.views_hi ?? null,
    pBreakout: r.p_breakout ?? null, intervalLevel: r.interval_level ?? null, baseline7dViews: r.baseline_7d_views ?? null, baselineN: r.baseline_n ?? null, inputs: json(r.inputs_json, {}), note: r.note ?? '',
    payloadSha256: r.payload_sha256, late: bool(r.late), status: r.status, voidReason: r.void_reason ?? null, voidedAt: r.voided_at ?? null,
    outcomeViews7d: r.outcome_views_7d ?? null, outcomeRatio7d: r.outcome_ratio_7d ?? null, outcomeBand: r.outcome_band ?? null, outcomeIsBreakout: nb(r.outcome_is_breakout), outcomeMethod: r.outcome_method ?? null,
    hitBand: nb(r.hit_band), inInterval: nb(r.in_interval), absLogErr: r.abs_log_err ?? null, testId: r.test_id ?? null, pairRight: nb(r.pair_right), gradedAt: r.graded_at ?? null, dry: bool(r.dry),
  });
export const toEval = (r: Row): LabEval =>
  LabEvalSchema.parse({
    id: r.id, predictor: r.predictor, predictorVersion: r.predictor_version, scope: r.scope, population: r.population, platform: r.platform, windowWeeks: r.window_weeks, computedDate: r.computed_date, computedAt: r.computed_at, harnessVersion: r.harness_version,
    origins: r.origins, nPosts: r.n_posts, nCreators: r.n_creators, abstained: r.abstained, nPairs: r.n_pairs,
    pairwise: r.pairwise ?? null, pairwiseLo: r.pairwise_lo ?? null, pairwiseHi: r.pairwise_hi ?? null, spearman: r.spearman ?? null, spearmanLo: r.spearman_lo ?? null, spearmanHi: r.spearman_hi ?? null,
    logMae: r.log_mae ?? null, logMaeBaseline: r.log_mae_baseline ?? null, maeDeltaLo: r.mae_delta_lo ?? null, maeDeltaHi: r.mae_delta_hi ?? null,
    coverage: r.coverage ?? null, coverageLo: r.coverage_lo ?? null, coverageHi: r.coverage_hi ?? null, coverageN: r.coverage_n ?? 0,
    prAuc: r.pr_auc ?? null, prAucLo: r.pr_auc_lo ?? null, prAucHi: r.pr_auc_hi ?? null, baseRate: r.base_rate ?? null, positives: r.positives ?? 0, bandHits: json(r.band_hits_json, {}),
    verdictForecast: r.verdict_forecast ?? null, verdictRanking: r.verdict_ranking ?? null, verdictClassifier: r.verdict_classifier ?? null, dry: bool(r.dry),
  });
export const toRetention = (r: Row): LabRetention =>
  LabRetentionSchema.parse({
    postId: r.post_id, platform: r.platform, source: r.source, capturedAt: r.captured_at, ageH: r.age_h, partial: bool(r.partial), curve: json(r.curve_json, null), views: r.views ?? null, avgViewDurationS: r.avg_view_duration_s ?? null, avgViewPct: r.avg_view_pct ?? null,
    reach: r.reach ?? null, likes: r.likes ?? null, comments: r.comments ?? null, saved: r.saved ?? null, shares: r.shares ?? null, totalInteractions: r.total_interactions ?? null, avgWatchTimeMs: r.avg_watch_time_ms ?? null, totalWatchTimeMs: r.total_watch_time_ms ?? null,
    skipRate: r.skip_rate ?? null, raw: json(r.raw_json, {}), dry: bool(r.dry),
  });
export const toTest = (r: Row): LabTest =>
  LabTestSchema.parse({
    id: r.id, kind: r.kind, title: r.title, hypothesis: r.hypothesis ?? '', variable: r.variable, featureKey: r.feature_key ?? null, expectedSign: r.expected_sign ?? null, scriptId: r.script_id ?? null, platform: r.platform, status: r.status,
    arms: json(r.arms_json, []), judgeAgeH: r.judge_age_h ?? null, primaryMetric: r.primary_metric, result: r.result ?? null, winnerArm: r.winner_arm ?? null, observedSign: r.observed_sign ?? null, confirms: nb(r.confirms),
    judgeDetail: json(r.judge_detail_json, {}), notes: r.notes ?? '', planWeek: r.plan_week ?? null, startedAt: r.started_at ?? null, judgedAt: r.judged_at ?? null, createdAt: r.created_at, updatedAt: r.updated_at, dry: bool(r.dry),
  });
export const blobToVec = (b: unknown) => {
  const buf = b as Buffer;
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
};
export const vecToBlob = (v: Float32Array) => Buffer.from(v.buffer, v.byteOffset, v.byteLength);
export const toEmbedding = (r: Row): LabEmbedding => ({ subjectKind: r.subject_kind as LabEmbedSubject, subjectId: String(r.subject_id), model: String(r.model), dim: Number(r.dim), textHash: String(r.text_hash), vec: blobToVec(r.vec), createdAt: String(r.created_at) });
export const toComment = (r: Row): LabComment =>
  LabCommentSchema.parse({
    id: r.id, postId: r.post_id, platform: r.platform, authorHash: r.author_hash, text: r.text, likes: r.likes ?? null, replies: r.replies ?? null, isReply: bool(r.is_reply), byCreator: bool(r.by_creator), creatorHeart: nb(r.creator_heart),
    postedAt: r.posted_at ?? null, capturedAt: r.captured_at, intent: r.intent, intentRule: r.intent_rule ?? null, runId: r.run_id ?? null,
  });
export const toForecast = (r: Row): LabForecast =>
  LabForecastSchema.parse({ id: r.id, kind: r.kind, subject: r.subject, frozenAt: r.frozen_at, inputs: json(r.inputs_json, {}), predicted: r.predicted, lo: r.lo ?? null, hi: r.hi ?? null, expectedItems: r.expected_items ?? null, actual: r.actual ?? null, actualItems: r.actual_items ?? null, status: r.status, gradedAt: r.graded_at ?? null, dry: bool(r.dry) });
export const nint = (v: boolean | null | undefined) => (v === null || v === undefined ? null : int(v));
