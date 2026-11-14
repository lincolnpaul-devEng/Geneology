# FounderOS → Supabase Postgres (full cloud migration)

Goal: every piece of dashboard data lives in the Tedora Supabase project, so
FounderOS deploys serverless (Vercel) with no local disk state. The operator
signs in with the existing Tedora magic link; data is managed in the same
project, namespaced away from the public-site tables.

## Decisions (defaults chosen; cheap to revisit before phase 2)

| Decision | Choice | Why |
|---|---|---|
| Target DB | Tedora Supabase project, dedicated **`founderos` schema** | one project to manage; `founderos.*` namespaces 74 tables away from `tedora_*` |
| Driver | `postgres` (postgres.js), `prepare: false` | Supabase's recommended serverless path over the transaction pooler (port 6543, no prepared statements) |
| Connection | `DATABASE_URL` env var (pooler URI), service-role DB user | server components/API routes only; no anon access, RLS stays locked down |
| Access pattern | faithful async port of the repo layer (same query shapes, `?`→`$n`) | smallest semantic diff across ~74 tables; no new ORM to learn |
| `.env.local` store | becomes `founderos.settings` (key/value); **env vars win** for bootstrap secrets (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LEGACYAI_SESSION_SECRET`) | the connect-flow and Setup→Security need a writable store on Vercel; secrets the DB itself depends on can't live in the DB |
| Local file state (appearance JSON, content-media, gbrain/launchd) | **out of scope for phase 1** — stays local, pages degrade gracefully | "data stored and managed in the DB" = the relational store; file-backed automation is a machine-bound feature |

## Inventory (audited 2026-11-10)

- 74 tables: `lib/db/ddl.ts` (30 core), `lib/db/founderos.ts` (15 FO merge), `lib/db/lab.ts` (29 Content Lab)
- 116 `getDb()` call sites across ~70 files; all synchronous better-sqlite3 repos
- SQLite-isms to port: 2× `INTEGER PRIMARY KEY AUTOINCREMENT` → `GENERATED ALWAYS AS IDENTITY`;
  `julianday()` math in lab triggers → epoch arithmetic; `PRAGMA table_info` migrations →
  `information_schema.columns`; `PRAGMA data_version` stamp → watermark table; 42
  `INSERT OR REPLACE/IGNORE` → `ON CONFLICT`; `db.transaction()` → `sql.begin()`;
  ledger/forecast triggers → PL/pgSQL

## Phases

1. **Foundation (this change)** — `lib/db/pg.ts` singleton;
   `supabase/founderos-schema.sql` (generated, all 74 tables, TODO-flagged
   trigger ports); `founderos.settings` table + `lib/creds.ts` PG fallback with
   env precedence and read-only-FS guard; `CLOUD_MIGRATION.md` (this file).
   **Connections cloud store (2026-11-14, shipped)**: pasted connector keys
   persist in `founderos.settings` — `lib/settings-store.ts` rewritten onto
   the pg seam (an earlier REST-based version relied on a nonexistent
   `exec_sql` RPC and silently no-op'd), `supabase/migrations/
   20261114_connections_cloud_store.sql` adds the table's RLS policy +
   prefix index (applied), and `lib/creds.ts` resolves credentials as
   `.env.local` → `process.env` → `founderos.settings` (30s overlay cache,
   refreshed on connect/disconnect and by connector status checks; bootstrap
   secrets are never served from the table). Disconnect also clears the
   in-process memory env record now, so unconnecting takes effect at once.
2. **Repo conversion, domain by domain** — funnel ✅ (slice 1: `lib/funnel-store.ts`
   seam + `lib/db/pg/repos/funnel.ts`; consumers `/api/funnel`, `/funnel`,
   brain roster, screen-context converted; **`lib/knowledge-index.ts` deferred** —
   its sync fs-state-keyed cache needs an async redesign, tracked as its own
   slice). Core/agents ✅ (slice 2: `lib/db/pg/repos/core.ts` + `agents.ts` +
   `ops.ts` (`deleteNotIn`), unified seam **`lib/data-store.ts`** — `Promisify`
   mapped type over the local store so `tsc` enforces PG/SQLite method parity;
   consumers converted: root `layout.tsx` (now an async layout, `buildCommands`
   awaits tools+agents), `/roadmap` page + `/api/roadmap`, `/api/tools`,
   `/api/metrics`, `/api/setup/check`). Slice 3 ✅ (direct-repo call sites on the
   seam: `/api/departments`, `/api/agents`, `/api/agents/work` (GET/POST/PATCH/
   DELETE), `/api/tasks/export`, `/api/brand-deals/override`, `/api/contacts/
   tags`, `/brain`, `/skills`, `/inbox`; seam gained `engineLabel()` — sqlite
   "WAL" badge locally, "postgres" in the cloud). Agent-ops ✅ (slice 4:
   `lib/db/pg/repos/agent-ops.ts` (cronRuns, deliverableDecisions) folded into
   `dataStore()`; `dataStore(localDb?)` override lets tests wrap
   `openDb(':memory:')`; helpers now async on the seam: `lib/agent-directory.ts`,
   `lib/agent-review.ts` (reviewView), `lib/agents/{activity,runtime,chat,
   conductor}.ts`, `lib/wizard/crew.ts`, `lib/chats-view.ts`, `lib/cron-runner.ts`,
   `lib/system-setup.ts`; consumers converted: all `/api/agents/*` routes incl.
   `[id]/run`, `[id]/chat`, `[id]/failover`, `activity`, `broadcast`,
   `deliverables/decision`, `/api/cron/{tick,run}`, `/api/chats*`,
   `/api/wizard/{crew,send}`, `/chats`, `/setup`, `/tasks`, `/org`, `/wizard`;
   `buildAgentDirectory` awaits per-agent runs+messages; `DecisionExistsError`
   now lives once in `lib/db-ext/agent-ops.ts` and the PG repo imports it, so
   the route's `instanceof` works in both engines). Social ✅ (slice 5:
   `lib/db/pg/repos/social.ts` (social accounts/snapshots/dms/dm messages,
   emailList, socialPosts incl. `removeQueued` guarded delete) folded into
   `dataStore()`; helpers now async on the seam: `lib/social.ts` (buildSocial-
   Dashboard, audienceSeries, audienceGrowth, dmGrowth, dmSeries, dmThreads,
   platformDetail, totalDms, audienceTotal, syncSocialSnapshots,
   syncFromZernioConfig, monthlyAudienceGrowthPct), `lib/email-list.ts`
   (buildEmailList, syncBeehiivEmail), `lib/social-live.ts`; consumers
   converted: `/social` page, `/social/[platform]`, `/api/social/{route,
   [platform],posts,series,sync,dm/reply}`, `/api/webhooks/manychat`,
   `/analytics`, `Home6Console` (agents/runs/tasks/roadmap/engineLabel awaits);
   tests migrated to the seam: social, social-live, email-live, social-extras,
   social-range, dm-inbox, dm-reply-route, series, home-system). Workflows ✅
   (slice 6: `lib/db/pg/repos/workflows.ts` (workflows + workflow_versions +
   config_versions, version-record dedupe preserved) folded into `dataStore()`;
   consumers converted: `/workflows` page (async, awaits agents/people/runs),
   `/api/workflows` (GET/POST), `/api/workflows/[id]` (PUT/DELETE),
   `[id]/versions` (GET), `[id]/versions/restore` (POST), `/api/brand-deals/
   rules` (GET/PUT) + `rules/restore` (POST), `lib/brand-deal-rules.ts`
   (writeRules/patchRules now async on DataStore); tests migrated to the seam:
   workflows-db, workflow-versions, seed, brand-deal-rules,
   founderos-screens). Clients/comms ✅ (slice 7: `lib/db/pg/repos/clients.ts`
   (clientConfirmations, clientWork) + `comms-digest.ts` (commsDigests with
   nested reads subrepo) + `recordings.ts` (callRecordings) folded into
   `dataStore()`; seam `wrap` now recurses into nested repo objects (reads) —
   `PromisifyValue` mapped type; consumers converted: `lib/clients-data.ts`
   (clientsPayload, clientsBlank now async), `/clients` page, `/api/clients`,
   `/api/clients/confirm`, `/api/clients/work` (+ `[id]`, `[id]/launch`),
   `/api/calls/archive`, `/api/comms/digest` + `digest/read`,
   `lib/comms-digest-run.ts` (backlog now async), `lib/comms-extras-server.ts`.
   `tests/fo-data-db.test.ts` stays on the local repos (it tests sqlite
   migration + raw repo shapes for both engines' reference). Trading +
   lead-magnets + usage ✅ (slice 8: `lib/db/pg/repos/{trading,lead-magnets,
   usage}.ts` folded into `dataStore()`; consumers converted: `lib/
   trading-payload.ts` (history via Promise.all), `lib/trading-page.ts`,
   `/api/trading` (+ snapshot, limits), `lib/connectors/{robinhood,plaud}.ts`,
   `/lead-magnets` page, `/api/lead-magnets` (+ `[id]`), `lib/usage-payload.ts`,
   `/api/usage/push`, `lib/brand-deals.ts` overlay read, `/api/plaud/ingest`,
   `/api/interject`; the three board routes' dead `getDb` imports removed —
   they only read `@/founderos/lib/decisions`). Blueprint + screens ✅ (slice 9: `compileBlueprint` now takes the
   seam (`DataStore`) with awaited reads; `/blueprint` page,
   `/api/blueprint`, `/api/blueprint/ask`, `/agents/setup/[id]` page,
   `/agents` dead import removed, `screen-context` agents/departments/tools/
   roadmap reads on the seam, `lib/chats-view.ts` dead type import removed).
   Remaining: lab (`lib/lab/store` — 1170 lines, its own raw handle,
   triggers, fixtures; own slice) and the apify connector (lab-only read). Every
   slice: repos go async, call sites `await`, tests green
   before the next slice. Pattern per slice: PG repos in
   `lib/db/pg/repos/<domain>.ts` + seam in `lib/<domain>-store.ts` branching on
   `pgConfigured()` (or folded into `dataStore()`); demo/seed writers stay
   local.

### Lab — sub-slice 1 ✅ (store ported; consumers stay sync until switched)

- Row mappers/helpers extracted verbatim to `lib/lab/rows.ts` (35 `to*`
  mappers + `json/bool/int/nint/vecToBlob/blobToVec/defaultLine`);
  `lib/lab/store.ts` imports them from `./rows` (lab suites re-verified).
- `lib/db/pg/repos/lab.ts` — full async port of the lab store
  (`labPgRepos(sql)` → `{ lab }`): all 31 sub-repos, `LAB_TABLES` +
  `LAB_PG_TRIGGERS_DDL` constants, dynamic WHERE via `cur.unsafe(text, args)`,
  `julianday` → `EXTRACT(EPOCH FROM …::timestamptz)`, `INSERT OR REPLACE` →
  `ON CONFLICT … DO UPDATE`, `.changes` → `result.count`,
  `.lastInsertRowid` → `RETURNING id`, table names in `counts`/`clearAll` via
  `cur.unsafe` (names come from the fixed `LAB_TABLES` const, not user input).
- `transaction(fn)`: exclusive promise-chain mutex + swap of the store handle
  `cur` onto the `sql.begin` tx, so nested method calls stay transactional
  (transaction pooler forbids interactive transactions spanning awaits
  outside `sql.begin`). `rawDb()` throws — the sample/fixture world stays
  local SQLite by design.
- Ledger guards ported to PL/pgSQL in `supabase/founderos-schema.sql`:
  `founderos.lab_raise(msg)` + the six `CREATE TRIGGER IF NOT EXISTS`
  statements (frozen cols, post once, grade once, status flow, no delete,
  forecasts lock) — each carrying its WHEN clause verbatim from the sqlite
  version. `clearAll` drops `lab_predictions_no_delete`, clears, and
  re-creates the triggers via `CREATE OR REPLACE`.
- Seam wired: `MigratedKeys` += `'lab'`; local `lab: wrap(db.lab)`, cloud
  `...labPgRepos(sql)`. Typecheck clean; lab suites green
  (~330 tests / 33 files).
- Date-rot test fixed along the way: the Content Lab agent tools ran the view
  on wall-clock `new Date()` while the fixture world is frozen at 2026-10-10 —
  34 days later every post fell outside the 30-day breakouts window. `World`
  now carries an optional `now` threaded into `buildLabView` /
  `buildSpecimen` / `generateScript`; the test's world supplies the fixture
  `NOW` (deterministic forever; production unchanged).

### Lab — where sub-slice 2 actually landed (the read adapter)

- **Sub-slice 2 shipped as a read adapter instead of view-first
  asyncification.** `lib/lab/readonly-store.ts` exports `prefetchLab(lab)`
  (one `Promise.all` bulk read of ~27 tables) and `readonlyLabStore(p)`
  (serves view reads from Maps; every write throws via `readonly(what)`).
  `lib/lab/context.ts` `resolveLab()` is now async for every caller: the real
  path returns the adapter over the seam (`dataStore().lab` or
  `dataStoreLocal(localDb).lab` for filming), the sample path returns the
  sample store unchanged. `lib/screen-context.ts` `describeLabContext` reads
  through the seam; ~42 route/page callers gained `await resolveLab(...)`.
- **Known landmine until the engine goes async**: lab WRITE routes (sources,
  ideas, ledger/run, keys DELETE priors, `runLedgerCycle`, `generateScript`,
  `judgeTest`, `runNetworkChecks`, `advanceRuns`) call `ctx.store.*` writes,
  and the adapter's writes throw — those routes 500 at runtime until the
  engine split below is done. Read-only lab surfaces (views, sheet, radar,
  specimen, morning brief) work on both local SQLite and Supabase PG.
- **Sub-slice 3 (engine closure → `AsyncLabStore`, pending)**: ~43 write
  sites across `lib/lab/setup/{pricing,health,forecasts,oauth-instagram}.ts`,
  `lib/lab/ledger/{outcome,forecast,backtest,evals,planner,retention/due,
  tests,freeze,job}.ts`, `lib/lab/sync.ts`, `lib/lab/scripts.ts`,
  `lib/lab/schedule.ts`. `currentGates`, `healthResults`,
  `loadPriceBook`/`resolveTier`, `pausedBy`/`automationDirs` stay sync (view
  frozen). After that: routes read via `ctx.lab` (async seam) and render
  views via `await ctx.view()`; `scripts/lab-agent.ts` and
  `scripts/lab-sync.ts` follow.
- **Sub-slice 4 — routes/pages/components + tests**: the ~68 remaining call
  sites in `app/` + `components/`, then the ~30 `tests/lab-*.test.ts` files
  that build worlds with `labStore(openDb(':memory:'))` — those keep working
  against the local store and migrate only where they assert the seam.
- Apify connector (`lib/connectors/apify.ts`, lab-only read) folds into
  sub-slice 2.
3. **Data migration** — `scripts/migrate-sqlite-to-pg.ts`: read `legacyai.db`,
   insert into `founderos.*` (idempotent upserts), verification counts.
4. **Vercel deploy** — env vars in the dashboard, `deploy/README.md` gains the
   Vercel variant; local-first paths (media/automation) hidden behind the
   appearance/gate flags.
5. **Cleanup** — `better-sqlite3` dependency removed once no caller remains.

## Risks / honest notes

- **Sync→async is the bulk of the work.** ~70 files gain `await`; server
  components and route handlers absorb it naturally, but tests that call repos
  directly must async/await too.
- **Transaction-mode pooler forbids interactive transactions spanning
  awaits outside `sql.begin`** — the repo ports must use `sql.begin` wrappers,
  not ad-hoc multi-statement sequences.
- **Supabase connection limits**: serverless scales horizontally; the pooler +
  `max` connection cap per instance keeps us inside the project quota.
- **The lab triggers/`data_version` stamp are the only non-mechanical ports** —
  flagged with `-- TODO(pg)` in the generated SQL until hand-ported and tested.
- **Lab media (audio/screenshots) stay on disk** until we opt them into
  Supabase Storage — separate follow-up, not a blocker for the relational data.

## Realtime — instant live updates (SSE hub)

Admin surfaces subscribe to server-pushed updates so messages, funnel leads,
the agents board, and Conductor chat land without reload.

- **Architecture**: a single SSE endpoint, `GET /api/stream?topics=…`
  (`app/api/stream/route.ts`), served by the persistent Node server — chosen
  over WebSockets/Supabase Realtime because it rides the app's own auth
  (middleware already 401s unauth'd `/api/*`), needs no client DB keys, and
  reads through the `dataStore()` seam (works local SQLite and Supabase PG
  alike). Frames: `data: {topic, kind, data}\n\n`, `retry: 5000`, `: ka`
  heartbeat every 15s, clean teardown on abort.
- **Bus** (`lib/realtime/bus.ts`): per-topic pollers diff a cheap snapshot
  signature and broadcast on change; first subscriber syncs immediately; the
  timer stops when the last subscriber leaves; re-subscribe re-syncs.
  Snapshot failures log `[live:<topic>] snapshot failed:` instead of failing
  silently. Topics registered in `lib/realtime/topics.ts` via `liveHub()`:
  `chat:<agentId>` (2s, `buildThread`), `rail` (5s, `railRows`),
  `funnel` (30s, `funnelResponseBody`), `board` (4s,
  `buildBoardLivePayload`), `conductor` (4s, `paperclipCockpitThread(50)`).
- **Client** (`components/live/useLive.ts`): EventSource hook with
  auto-reconnect; `connected` flag lets components fall back to their old
  polling while the wire is down. Sample/filming previews pass
  `enabled: false` — a preview never opens a wire.
- **Wired surfaces**: chats (`useChats`: `chat:<selected>` + `rail`, merge
  keeps paged-back history), funnel (`FunnelDashboard`/`FunnelDashboardG`:
  live rows + attention queue recompute + "N new lead(s) in the funnel"
  toast), agents board (`BoardLive`: SSE primary, 4s poll fallback),
  Conductor (`ConductorChat`: SSE primary, poll fallback).
- **Tests**: `tests/live-bus.test.ts` (bus contract, one-poller-many
  subscribers, SSE frames/heartbeat/abort) and `tests/live-stream.test.ts`
  (route 400s on unknown topics; a seeded agent's first frame). The route is
  exempt from the `tests/smoke-api.test.ts` JSON net — an event stream never
  answers `res.json()`.
