# PROJECTS

Live board of what is being built here. Read at the start of every session
(after CLAUDE.md/AGENTS.md); update before the session ends. Absolute dates
only. The `## Checklist` section below is rendered under the terminal input:
keep it in sync with the tables above it.

## Shipped

### Rename: FounderOS → LegacyAI + repo hygiene (2026-10-31)
What changed, one line each:

| Area | Change | Where |
| --- | --- | --- |
| Product name | User-visible text is **LegacyAI** everywhere (brand mark `public/brand/legacyai-mark.png`, 503 page, setup/error copy). GladOS stays the private build under `LEGACYAI_BRAND=glados`. | `lib/brand.ts`, `middleware.ts`, copy spots in `lib/` + `app/` |
| Env naming | `LEGACYAI_*` is canonical; every site also reads the old `GLADOS_*` spelling. One helper, `lib/env.ts::envOf`. `FOUNDER_OS_DB` removed | `lib/env.ts` + 36 read sites, `.env.example`, `scripts/` |
| Database naming | Default file `data/legacyai.db`; pre-rename `glados.db` opens in place. `founder-os.db` support dropped | `lib/paths.ts` (`resolveDbPath`) |
| Auth/gates | Password/secret keys are `LEGACYAI_PASSWORD_HASH` / `LEGACYAI_SESSION_SECRET` (legacy keys read, written keys removed on edit); gates renamed `LEGACYAI_WRITES` / `LEGACYAI_CRON` with legacy pickup | `lib/auth.ts`, `lib/gates.ts` |
| Creds de-hardcoding | Machine-path `~/Projects/...` fallbacks replaced by `~/.config/legacyai/…` defaults + `LEGACYAI_AGENTS_ENV_FILE` / `SOCIAL_ENV_FILE` / `ARCADS_ENV_FILE` / `MCP_CONFIG_FILE` overrides; `arcadsReference` group removed | `lib/creds.ts`, connectors using it |
| db.ts split | The 2,318-line module is now `lib/db/` (`index.ts`, `ddl.ts`, `founderos.ts`, `lab.ts`, `migrate.ts`, `retire.ts`, `ops.ts`, `repos/{core,agents,social,workflows,funnel}.ts`) with a shared `deleteNotIn` helper. Import surface `@/lib/db` unchanged | `lib/db/` |
| package | `name: legacyai`; `@types/d3-force` moved to devDependencies; lockfile synced | `package.json` |
| Docs | README/LICENSE/AGENTS.md renamed; `.env.example` renamed with legacy-alias note + credential-file overrides; this file created | docs |

Verification run 2026-10-31: `npm run typecheck` green. Full suite executed in
26 alphabetical chunks (357 files). Every failure caused by the rename was
fixed (demo store naming, source-inspection paths, `.env.example` doc-sync
tests, lab setup brand ids). What still fails are ~15 tests of one family —
route-import tests timing out at the 5-second default on this slow machine —
and `tests/activity.test.ts`'s route timeout was reproduced on pristine HEAD,
so they are pre-existing, not rename fallout.

## Active

### Outreach grounded in the business problem (2026-12-07)
Cold emails were written about ad pixels because `problem_statement` held only site-scan output. Now:

| Area | Change | Where |
| --- | --- | --- |
| Business context | Per-lead model step after the site audit: what the business does, who it serves, up to 2 problems each citing observed evidence; none returned when evidence is thin | `lib/lead-context.ts`, `lib/lead-finder/engine.ts` |
| Signals separated | Ad/tech/booking/pain signals saved to new `public.lead_context.signals`; `problem_statement` now holds the business problem (or descriptive facts only) | `supabase/migrations/20261207090000_lead_context.sql` (**must be applied**), `engine.ts::persistDiscoveredLeads` |
| Draft prompt | First sentence must state the business problem; ad signals supporting only, never the opener (one retry, then skip); model may return `skip` | `lib/email-draft.ts` |
| No generic fallback | No evidence, model failure or refusal returns null: enrolment reports `skipped`, due sequences pause with `needs_review` | `lib/email-autonomy.ts` |
| Tests | `tests/lead-context.test.ts`, `tests/email-draft.test.ts`; typecheck green; full suite shows the same 44 failures in 28 unrelated files with and without this change | tests |

### Live agent steps in chat (2026-12-07)
Agent chats used to block on one JSON response, so tool work was invisible. Now `POST /api/agents/:id/chat` with `stream: true` (or `Accept: application/x-ndjson`) streams NDJSON step events (status, route, tool_start, tool_end) then `done`. Hook: `onEvent` on `llmChat`/`chatWithAgent`/`routeConductorMessage` (`instrumentTools` in `lib/connectors/llm.ts` wraps every provider's tools). UI: `components/LiveSteps.tsx` + `lib/chat-stream.ts`, wired into the Wizard dock, `AgentChat`, `SheetChat`; the log collapses to "Worked for Ns · N steps" when the answer lands. Not wired: `founderos/components/ConductorChat.tsx` (async board, polls), broadcast. Tests: `tests/chat-live-steps.test.ts`. JSON callers unchanged.

Follow-ups (2026-12-07): CRM Pulse had no tools and printed a fake `<tool_call>`; now has read-only `listProspects`/`listClients`/`checkConnections`, the tool prompt only appears when real tools exist, and tool-call markup is stripped from replies. Wizard-routed chats now get every dashboard tool (`widenTools`, `mergeTools`) plus `listDashboardPages`, `listAgents`, `searchKnowledge`, so no agent dead-ends on its own remit; direct agent chats keep their own tools. Tests: `tests/dashboard-wide-agent.test.ts`. Verified over real HTTP on a dev server (stub LLM): NDJSON steps arrive per line and `/`, `/wizard`, `/agents`, `/funnel`, `/inbox` return 200. Smoke tests that list uncovered routes/pages fail the same way as before this work.

Week still empty after reconnecting (2026-12-12): the Composio lookup was filtered to one user id, so a connection the /integrations board showed as connected was invisible to the Week. Calendly now resolves its account through `composioConnectedSlugs()` (the board's own source), Google Calendar connected through Composio is read too (`composioGoogleUpcoming`), and lookup failures surface as an error detail instead of "not configured". Tests: `tests/calendar-composio.test.ts`.
Week calendar ignored Calendly (2026-12-12): the Week and the calendar status read only Google CalDAV (INBOX_* Gmail app passwords), so a connected Calendly still showed "No calendar is connected". New `lib/connectors/calendly.ts` reads booked events through `CALENDLY_API_KEY` or the Calendly account connected on /integrations (Composio), and `calendarStatus`/`upcomingEvents` merge it with Google. Tests: `tests/calendly-calendar.test.ts`. The Composio path is tested only with the token route; verify with your real connection.

Agent audit against the 7 agent-engineering skills (2026-12-12): (1) system design: run loop + policy already in place. (2) tool contracts: `lib/agents/contracts.ts` (`leadIdArg`, `emailArg`, bounded subject/body) now guard every email/lead tool, so "John" is rejected before a tool runs. (4) reliability: per-tool timeout (45s), one backoff retry for read tools on timeout/429, never for writes, per-tool circuit breaker (3 failures), model call timeout + one retry on 429/5xx, route `maxDuration` 300. (5) security: outside text (web, email, forms, prospect notes) is fenced `untrustedContent`, instruction-like text flags the run and switches off external/destructive tools for it, secrets are redacted from tool output, approval requests show recipient/subject/ids. (6) observability: each chat run writes an `agent_runs` row (`[chat] status · passes · tools · blocked · seconds`) so success rate and latency are measurable on the existing metrics. (7) product: prompt requires stating what was verified vs inferred and asking one question when ambiguous. Not done: (3) retrieval (`searchKnowledge` is a raw top-5, no chunking/rerank/relevance floor); evaluation pipeline with golden cases beyond unit tests; per-step trace storage (only run-level). Tests: `tests/agent-hardening.test.ts`.

Pipeline coverage + web tools (2026-12-12): the agent said "1 prospect" (Essenza) because it read only `tedora_leads`, while the dashboard also shows sprint applications and Attio deals. New `getPipelineOverview` (leads, sprintApplications, attio, confirmedClients, each with count/by-status or an honest error), `listSprintApplications`, `listAttioDeals`; general `webSearch` (Serper) and `readWebsite` (site audit) tools so no agent says it cannot search or read a site. Every agent now gets every dashboard tool by default (direct chats too; policy still gates what runs); CRM Pulse is the pipeline owner and no longer read-only. `finishTask` "completed" with no work done is refused (it was called three times with nothing run). Tests extended in prospect-tools / agent-run-engine / dashboard-wide-agent.

Agent infra guards (2026-12-12): `lib/agents/tool-errors.ts` + `policy.ts` + `run-engine.ts`. Auth/permission: every tool failure is classified (auth, permission, rate_limit, timeout, not_configured, not_found, context_overflow, schema) with a retryable flag and a hint, secrets redacted; a throwing tool no longer kills the run; the client explains 401/403/413/429/5xx (`explainHttpFailure`); the prospect update says when only an anon/read-only Supabase key is present. Schema: tool args are repaired (numeric/boolean strings, JSON-in-string arrays, nulls) before validation, and a real failure states the expected shape. Context: tool results are capped (arrays keep a prefix and report the total), conversation history is fitted to a token budget (newest kept, older dropped and announced), and a provider context-overflow error retries once with the recent half. Approve button now also in AgentChat and SheetChat. Tests: `tests/agent-infra-guards.test.ts`.

Prospect tool failures (2026-12-12): the agent could not count or act on prospects because (1) `fetchTedoraLeads` swallowed DB/REST errors and returned [] (unreachable looked like zero prospects), (2) `listProspects` dumped every row with no total, (3) `updateTedoraLead` reported success when no row matched, (4) web research only had a social-trends tool. Now: `fetchTedoraLeadsChecked` reports why; tools `getProspectStats`, paged compact `listProspects`, verified/normalised `updateProspectStatus`, bulk `updateProspectStatuses` and `sendProspectEmails` (max 25, needs approval), and `researchProspect` (site audit + Serper web results + business context, saved to lead_context). CRM Pulse stays read-only (stats/list/research). Tests: `tests/prospect-tools.test.ts`. 

Shopping agent Browserbase failure (2026-12-08): Stagehand's `browserbase.launch` swallows the API error and throws only "Failed to create a Browserbase session". `lib/shopping/browser.ts` now retries with plan-safe settings (no keepAlive, 15 min) after the full-length attempt, releases our own orphaned running sessions and replaces a dead context before retrying, and on final failure asks Browserbase directly (key, project id, concurrency, a probe session) so the run error names the real cause. Tests: `tests/shopping-browserbase-recovery.test.ts`. Not verified against the live API (no key here).

Run engine + policy (2026-12-08): a chat run was one model call, so an agent could say "let me check..." and stop with nothing done and no feedback. `lib/agents/run-engine.ts` now loops: completion contract (`finishTask` with completed/blocked/needs_input + summary), a check after every pass that re-prompts announce-and-stop or empty replies (max passes), a guaranteed non-empty final reply, and a `run` report (status, passes, tool calls, blocked actions) returned from the chat API and shown in the step header. `lib/agents/policy.ts` enforces in code: tool classes (read/write/external/destructive), per-agent allow lists (CRM Pulse read-only), tool-call and time caps, zod validation of every tool call's arguments, and operator approval for external/destructive tools (Approve and run button re-sends with `approve: true`). Tests: `tests/agent-run-engine.test.ts`. Gaps left: runs are not durable across a server restart or resumable from another device, and approvals are per-message, not stored.

Follow-up (2026-12-07): WhatsApp drafting and false-lead protections.

| Area | Change | Where |
| --- | --- | --- |
| WhatsApp drafting | Scan output no longer reaches the prompt; stored research is added and framed as cold outreach (never "you contacted us"); scan-only leads, or a model failure on research-based outreach, return a skip the UI shows as an error instead of a generic message | `lib/whatsapp-prospect-agent.ts`, `app/api/whatsapp/draft-prospect/route.ts`, `lib/agents/dashboard-tools.ts` |
| Placeholder signals | "Website unreachable" / "No website URL listed" no longer count as pain signals or add score | `lib/lead-finder/audit.ts` (`realPainSignals`), `engine.ts` |
| Wrong recipient | A scraped email must be on the business's own domain or a free mailbox it published; otherwise Hunter is tried | `audit.ts` (`emailBelongsToBusiness`) |
| Hunter | Skips invalid/disposable addresses and confidence under 50 | `providers.ts` (`pickHunterEmail`) |
| Closed businesses | Google Places `businessStatus` requested; CLOSED_* dropped | `providers.ts` |
| Non-business pages | Context step returns `isBusiness`; web-search sources (`serper_search`, `exa`, `firecrawl`) must be confirmed or are rejected as `not_verified_business` | `lead-context.ts`, `autopilot.ts` |
| Cost | No context model call for prospects with no email and no phone | `engine.ts` |

Known gaps: heuristic scoring (used when the model is unavailable) ignores ICP fit; "verified_mx" only proves the domain accepts mail, not that the mailbox exists.

Waiting on the operator: apply the migration. Leads created before this change have no stored context, so they send only when their `problem_statement` has prospect-written text; scan-only leads are skipped until re-discovered.

### Stated welcome: the legacy login + post-login splash (2026-11-01)
Ported the hand-authored `Stated Welcome Screen.html` into the OS as auth.

| Piece | What | Where |
| --- | --- | --- |
| Engine | Keyframe sampler + canvas mark renderer (noise trails), palette read from tokens | `components/staged/logoc.ts` |
| Login (legacy tree of /login) | Intro timeline (title wipe 4.0 · field 4.75 · Enter 4.95 · remember 5.35), empty submit shakes, busy/loader during the real fetch, wrong password rewinds with an error line, no demo auto-fill, Replay re-runs the intro, reduced-motion fast-forwards, `window.__stated` freeze hooks kept | `components/staged/StagedAuth.tsx` |
| Post-login take | Mark forms over the dashboard once per sign-in (sessionStorage flag from the login), then dissolves; reduced motion skips it | `components/staged/StagedSplash.tsx`, mounted in `app/layout.tsx` |
| Remain toggle | Real now: checked → 30-day cookie (as before), unchecked → browser-session cookie; other trees default to the old behaviour | `app/api/auth/login/route.ts`, `lib/auth.ts::sessionCookieOptions(stay)` |
| Styles | Authored palette tokenised under `.staged`/`.staged-splash` | `app/globals.css` tail |
| Tests | New `tests/staged-auth.test.ts` (engine + API + source pins + page assembly); `tests/legacy-only.test.ts` L-1 rewritten for the new truth. 13 + 151 green, smoke 57 green, typecheck green | tests |
| **One login (2026-11-02)** | The Stated welcome is the only login for every style and brand: the classic card (`components/LoginForm.tsx`) and the GladOS tree (`components/login/LoginG.tsx`) are deleted; `/login` renders StagedAuth/NoPasswordL outright — no `treeFor` fork. A brand fork will happen inside the Stated welcome (white-label), never around it. `/login` left G_READY | `app/login/page.tsx`, `lib/g-ready.ts`, `tests/legacy-only.test.ts` L-1 |
| **Splash handover fix (2026-11-02)** | The splash flag is consumed per route, not per mount (the root layout never remounts on the in-app handover, so the mount-only check missed it): `StagedSplash` re-checks on `usePathname`, plays once over the signed-in console, and a stale flag can never ambush a later load or play over the welcome itself; splash background stays the low-opacity `--staged-scrim` (dashboard shows through), no solid panel | `components/staged/StagedSplash.tsx`, `tests/staged-auth.test.ts` |
| **Handover + rail foot polish (2026-11-02)** | Dropped the `router.refresh()` doubling the RSC work right after `router.replace` (the replace already fetches a fresh tree; headless CDP probe shows the single-fetch handover landing clean); pinned the one-handover contract in tests. Rail sidebar foot: the icon-only sign-out is now a real bordered 30×28 button with hover affordance, verified by screenshot | `components/staged/StagedAuth.tsx`, `tests/staged-auth.test.ts`, `app/globals.css` rail rules |
| **G + Classic foot (2026-11-02)** | Neither the GladOS-style nor the Classic sidebar had a foot — no sign-out anywhere on those trees (the user-visible "footer disappeared"). Sidebar foot status + sign-out move to one shared hook (`components/SideFootStatus.ts`); the G sidebar wears its own foot (`components/g/SidebarFoot.tsx`, glass `--g-*` look, verified on /roadmap) and the Classic tree wears `components/ClassicSideFoot.tsx` (base-token muted rows, verified on /roadmap). Each foot drops its words in the rail and keeps the dot + bordered sign-out chip | `components/SideFootStatus.ts`, `components/g/SidebarFoot.tsx`, `components/ClassicSideFoot.tsx`, `components/Sidebar.tsx`, `app/globals.css`, `tests/staged-auth.test.ts` |

Deliberately not ported from the html: the typed "Admin/pass" attract demo
(playing with fake credentials would be a lie on a real login), the name
field (the OS has one operator password), and the Google Fonts links (console
fonts are local).

## Debt carried

| Item | Origin | Note |
| --- | --- | --- |
| `next.config.mjs` `instrumentationHook` | Next 14 experimental flag | Move to auto-detection on the next deliberate Next.js upgrade |
| `lib/compute/miosa.ts` `tenant: 'founderos'` | Compute provider tenant slug | External identifier; renamed only if the provider account moves |
| Route-import tests time out at 5 s on this machine | vitest default `testTimeout`, slow transform | Pre-existing; visible on pristine HEAD; raise `testTimeout` or split route imports if it annoys |

## Checklist

- [x] Run `npm run typecheck` end-to-end and resolve any stragglers (2026-10-31)
- [x] Run `npm test` (full suite, chunked) and resolve rename fallout (2026-10-31)
- [x] Review `.env.local` compatibility path: `GLADOS_*` legacy aliases keep it loading
- [x] One-login: Stated welcome is the only login; splash handover fixed; `.next` corruption from dev/build clash cleared and production build green (2026-11-02)
- [x] Handover verified headless (splash = 0.35 scrim over the committed dashboard, dissolves to a clear console; single RSC fetch) and rail sign-out made a visible bordered button (2026-11-02)
- [x] G sidebar foot shipped (see the G-foot board row) — the sign-out exists on G-ready pages too (2026-11-02)
- [x] Classic sidebar foot shipped — every tree now mounts the same status/host/sign-out foot in its own look (2026-11-02)
- [ ] Full `npm test` re-run for 2026-11-02 (twice aborted on the slow box so far; targeted 260+ tests, typecheck and `next build` green)
- [ ] Operator decides when to share/announce the rename
- [ ] !Apply `20261207090000_lead_context.sql` to Supabase (outreach drafts read `lead_context`)
