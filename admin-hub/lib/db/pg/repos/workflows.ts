import type { Sql } from 'postgres';
import {
  WorkflowSchema, type Workflow,
  WorkflowVersionSchema, type WorkflowVersion,
  ConfigVersionSchema, type ConfigVersion,
} from '@/lib/schemas';
import { deleteNotIn } from './ops';

/**
 * Async Postgres port of lib/db/repos/workflows.ts — the workflow canvas and
 * the immutable version tables behind workflow + config edits. Faithful
 * method shapes; `INSERT OR REPLACE` becomes an upsert on the id.
 */

type Row = Record<string, unknown>;

export function workflowsPgRepos(sql: Sql) {
  const rowToWorkflow = (r: Row): Workflow =>
    WorkflowSchema.parse({
      id: r.id,
      name: r.name,
      subtitle: r.subtitle,
      revenueUsd: r.revenue_usd,
      order: r.ord,
      steps: JSON.parse(String(r.steps)),
      // only present when set, so rows written before the canvas read back
      // exactly as they were written
      ...(r.ratio_target != null ? { ratioTarget: r.ratio_target } : {}),
    });

  const rowToWorkflowVersion = (r: Row): WorkflowVersion =>
    WorkflowVersionSchema.parse({ id: r.id, workflowId: r.workflow_id, version: r.version, createdAt: r.created_at, note: r.note, snapshot: JSON.parse(String(r.snapshot)) });
  const workflowVersions = {
    async list(workflowId: string): Promise<WorkflowVersion[]> {
      const rows = (await sql`SELECT * FROM workflow_versions WHERE workflow_id = ${workflowId} ORDER BY version DESC`) as unknown as Row[];
      return rows.map(rowToWorkflowVersion);
    },
    async get(id: string): Promise<WorkflowVersion | null> {
      const rows = (await sql`SELECT * FROM workflow_versions WHERE id = ${id} LIMIT 1`) as unknown as Row[];
      return rows[0] ? rowToWorkflowVersion(rows[0]) : null;
    },
    async latest(workflowId: string): Promise<WorkflowVersion | null> {
      const rows = (await sql`SELECT * FROM workflow_versions WHERE workflow_id = ${workflowId} ORDER BY version DESC LIMIT 1`) as unknown as Row[];
      return rows[0] ? rowToWorkflowVersion(rows[0]) : null;
    },
    /** Appends a version unless the snapshot equals the latest one. */
    async record(w: Workflow, note = ''): Promise<WorkflowVersion | null> {
      const snapshot = JSON.stringify(w);
      const last = await workflowVersions.latest(w.id);
      if (last && JSON.stringify(last.snapshot) === snapshot) return null;
      const version = (last?.version ?? 0) + 1;
      const id = `${w.id}-v${version}`;
      const createdAt = new Date().toISOString();
      await sql`INSERT INTO workflow_versions (id, workflow_id, version, created_at, note, snapshot) VALUES (${id}, ${w.id}, ${version}, ${createdAt}, ${note}, ${snapshot})`;
      return { id, workflowId: w.id, version, createdAt, note, snapshot: JSON.parse(snapshot) };
    },
  };

  const rowToConfigVersion = (r: Row): ConfigVersion =>
    ConfigVersionSchema.parse({ id: r.id, target: r.target, version: r.version, createdAt: r.created_at, note: r.note, snapshot: JSON.parse(String(r.snapshot)) });
  const configVersions = {
    async list(target: string): Promise<ConfigVersion[]> {
      const rows = (await sql`SELECT * FROM config_versions WHERE target = ${target} ORDER BY version DESC`) as unknown as Row[];
      return rows.map(rowToConfigVersion);
    },
    async get(id: string): Promise<ConfigVersion | null> {
      const rows = (await sql`SELECT * FROM config_versions WHERE id = ${id} LIMIT 1`) as unknown as Row[];
      return rows[0] ? rowToConfigVersion(rows[0]) : null;
    },
    async latest(target: string): Promise<ConfigVersion | null> {
      const rows = (await sql`SELECT * FROM config_versions WHERE target = ${target} ORDER BY version DESC LIMIT 1`) as unknown as Row[];
      return rows[0] ? rowToConfigVersion(rows[0]) : null;
    },
    /** Appends a version unless identical to the latest. */
    async record(target: string, snapshotValue: unknown, note = ''): Promise<ConfigVersion> {
      const snapshot = JSON.stringify(snapshotValue);
      const last = await configVersions.latest(target);
      if (last && JSON.stringify(last.snapshot) === snapshot) return last;
      const version = (last?.version ?? 0) + 1;
      const id = `${target}-v${version}`;
      const createdAt = new Date().toISOString();
      await sql`INSERT INTO config_versions (id, target, version, created_at, note, snapshot) VALUES (${id}, ${target}, ${version}, ${createdAt}, ${note}, ${snapshot})`;
      return { id, target, version, createdAt, note, snapshot: JSON.parse(snapshot) };
    },
  };

  const workflows = {
    async all(): Promise<Workflow[]> {
      const rows = (await sql`SELECT * FROM workflows ORDER BY ord, name`) as unknown as Row[];
      return rows.map(rowToWorkflow);
    },
    /** Single workflow by id, or null when it doesn't exist — the builder's
     *  update/delete routes use this to tell "not found" from a real 500. */
    async get(id: string): Promise<Workflow | null> {
      const rows = (await sql`SELECT * FROM workflows WHERE id = ${id} LIMIT 1`) as unknown as Row[];
      return rows[0] ? rowToWorkflow(rows[0]) : null;
    },
    /** Create-or-replace, and the ONLY write path — so every save records a
     *  version (skipped when nothing changed, so re-running the seed does not
     *  pile up identical rows). `note` labels the version. */
    async insert(w: Workflow, note = ''): Promise<void> {
      WorkflowSchema.parse(w);
      await sql`
        INSERT INTO workflows (id, name, subtitle, revenue_usd, ord, steps, ratio_target) VALUES (${w.id}, ${w.name}, ${w.subtitle}, ${w.revenueUsd}, ${w.order}, ${JSON.stringify(w.steps)}, ${w.ratioTarget ?? null})
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, subtitle = EXCLUDED.subtitle, revenue_usd = EXCLUDED.revenue_usd, ord = EXCLUDED.ord, steps = EXCLUDED.steps, ratio_target = EXCLUDED.ratio_target
      `;
      await workflowVersions.record(w, note);
    },
    /** Deletes one workflow by id — the builder's delete affordance. Distinct
     *  from `deleteWhereIdNotIn`, which is the seed's bulk reconciliation. */
    async remove(id: string): Promise<void> {
      await sql`DELETE FROM workflows WHERE id = ${id}`;
    },
    async deleteWhereIdNotIn(ids: string[]): Promise<void> {
      await deleteNotIn(sql, 'workflows', ids);
    },
  };

  return { workflows, workflowVersions, configVersions };
}
