import type { Sql } from 'postgres';
import { DecisionExistsError } from '@/lib/db-ext/agent-ops';
import {
  CronRunSchema,
  DeliverableDecisionSchema,
  type CronRun,
  type CronRunInput,
  type DeliverableDecision,
} from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/agent-ops.ts — deliverable decisions
 * (one per run, second decision refused) and the cron runner's audit trail.
 * SQLite `rowid` tie-breakers become `ctid`.
 */

type Row = Record<string, unknown>;


export function agentOpsPgRepos(sql: Sql) {
  const rowToDecision = (r: Row): DeliverableDecision =>
    DeliverableDecisionSchema.parse({ runId: r.run_id, decision: r.decision, reason: r.reason, at: r.at });

  const deliverableDecisions = {
    /** Throws DecisionExistsError when the run was already decided. */
    async record(input: { runId: string; decision: DeliverableDecision['decision']; reason?: string; at?: string }): Promise<DeliverableDecision> {
      const d = DeliverableDecisionSchema.parse({ ...input, at: input.at ?? new Date().toISOString() });
      const result = await sql`
        INSERT INTO deliverable_decisions (run_id, decision, reason, at) VALUES (${d.runId}, ${d.decision}, ${d.reason}, ${d.at})
        ON CONFLICT (run_id) DO NOTHING
      `;
      if (result.count === 0) throw new DecisionExistsError(d.runId);
      return d;
    },
    async get(runId: string): Promise<DeliverableDecision | null> {
      const rows = (await sql`SELECT * FROM deliverable_decisions WHERE run_id = ${runId}`) as unknown as Row[];
      return rows[0] ? rowToDecision(rows[0]) : null;
    },
    async all(limit = 200): Promise<DeliverableDecision[]> {
      const rows = (await sql`SELECT * FROM deliverable_decisions ORDER BY at DESC LIMIT ${limit}`) as unknown as Row[];
      return rows.map(rowToDecision);
    },
    /** Run ids that have a decision, for "awaiting review" filtering. */
    async decidedRunIds(): Promise<Set<string>> {
      const rows = (await sql`SELECT run_id FROM deliverable_decisions`) as unknown as { run_id: string }[];
      return new Set(rows.map((r) => r.run_id));
    },
  };

  const rowToRun = (r: Row): CronRun =>
    CronRunSchema.parse({
      id: r.id, cronId: r.cron_id, agentId: r.agent_id, startedAt: r.started_at, finishedAt: r.finished_at,
      ok: Boolean(r.ok), summary: r.summary, trigger: r.trigger,
    });

  const cronRuns = {
    async insert(run: CronRunInput): Promise<CronRun> {
      const v = CronRunSchema.parse(run);
      await sql`
        INSERT INTO cron_runs (id, cron_id, agent_id, started_at, finished_at, ok, summary, trigger)
        VALUES (${v.id}, ${v.cronId}, ${v.agentId}, ${v.startedAt}, ${v.finishedAt}, ${v.ok ? 1 : 0}, ${v.summary}, ${v.trigger})
        ON CONFLICT (id) DO UPDATE SET
          cron_id = EXCLUDED.cron_id, agent_id = EXCLUDED.agent_id, started_at = EXCLUDED.started_at,
          finished_at = EXCLUDED.finished_at, ok = EXCLUDED.ok, summary = EXCLUDED.summary, trigger = EXCLUDED.trigger
      `;
      return v;
    },
    /** Most recent first. */
    async byCron(cronId: string, limit = 20): Promise<CronRun[]> {
      const rows = (await sql`SELECT * FROM cron_runs WHERE cron_id = ${cronId} ORDER BY started_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[];
      return rows.map(rowToRun);
    },
    async recent(limit = 50): Promise<CronRun[]> {
      const rows = (await sql`SELECT * FROM cron_runs ORDER BY started_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[];
      return rows.map(rowToRun);
    },
    /** Per cron: how many runs, how many ok, and the latest one. */
    async statsByCron(): Promise<Record<string, { runs: number; ok: number; lastRunAt: string | null; lastOk: boolean | null }>> {
      const rows = (await sql`
        SELECT r.cron_id, COUNT(*) AS runs, SUM(r.ok) AS ok_runs, MAX(r.started_at) AS last_at,
          (SELECT r2.ok FROM cron_runs r2 WHERE r2.cron_id = r.cron_id ORDER BY r2.started_at DESC, r2.ctid DESC LIMIT 1) AS last_ok
        FROM cron_runs r GROUP BY r.cron_id
      `) as unknown as { cron_id: string; runs: number; ok_runs: number | null; last_at: string | null; last_ok: number | null }[];
      const out: Record<string, { runs: number; ok: number; lastRunAt: string | null; lastOk: boolean | null }> = {};
      for (const r of rows) {
        out[r.cron_id] = { runs: r.runs, ok: r.ok_runs ?? 0, lastRunAt: r.last_at, lastOk: r.last_ok === null ? null : r.last_ok === 1 };
      }
      return out;
    },
  };

  return { deliverableDecisions, cronRuns };
}
