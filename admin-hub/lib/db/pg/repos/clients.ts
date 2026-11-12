import type { Sql } from 'postgres';
import {
  ClientConfirmationSchema,
  ClientWorkSchema,
  ClientWorkStatusSchema,
  type ClientConfirmation,
  type ClientConfirmationInput,
  type ClientWork,
  type ClientWorkInput,
  type ClientWorkStatus,
} from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/clients.ts — the local confirmation flag
 * that turns an Attio deal (or a hand-added name) into a client, and the work
 * requests drafted for them. Nothing is seeded; a draft makes no outbound call.
 */

type Row = Record<string, unknown>;

export function clientsPgRepos(sql: Sql) {
  const toConfirmation = (r: Row): ClientConfirmation =>
    ClientConfirmationSchema.parse({
      clientId: r.client_id, name: r.name, company: r.company, source: r.source, retainer: r.retainer === 1,
      slackChannel: r.slack_channel, supersetProject: r.superset_project, confirmedAt: r.confirmed_at,
    });

  const toWork = (r: Row): ClientWork =>
    ClientWorkSchema.parse({
      id: r.id, clientId: r.client_id, brief: r.brief, status: r.status, supersetWorkspace: r.superset_workspace,
      createdAt: r.created_at, finishedAt: r.finished_at, detail: r.detail,
    });

  const clientConfirmations = {
    /** Add or edit a confirmation (idempotent on clientId). */
    async upsert(input: ClientConfirmationInput): Promise<ClientConfirmation> {
      const c = ClientConfirmationSchema.parse(input);
      await sql`
        INSERT INTO client_confirmations (client_id, name, company, source, retainer, slack_channel, superset_project, confirmed_at)
        VALUES (${c.clientId}, ${c.name}, ${c.company}, ${c.source}, ${c.retainer ? 1 : 0}, ${c.slackChannel}, ${c.supersetProject}, ${c.confirmedAt})
        ON CONFLICT (client_id) DO UPDATE SET
          name = EXCLUDED.name, company = EXCLUDED.company, source = EXCLUDED.source,
          retainer = EXCLUDED.retainer, slack_channel = EXCLUDED.slack_channel,
          superset_project = EXCLUDED.superset_project
      `;
      return (await this.get(c.clientId))!;
    },
    async get(clientId: string): Promise<ClientConfirmation | null> {
      const rows = (await sql`SELECT * FROM client_confirmations WHERE client_id = ${clientId} LIMIT 1`) as unknown as Row[];
      return rows[0] ? toConfirmation(rows[0]) : null;
    },
    async all(): Promise<ClientConfirmation[]> {
      const rows = (await sql`SELECT client_id, name, company, source, retainer, slack_channel, superset_project, confirmed_at FROM client_confirmations ORDER BY confirmed_at DESC, ctid DESC`) as unknown as Row[];
      return rows.map(toConfirmation);
    },
    /** Unconfirm: the client leaves the roster; their work rows stay. */
    async remove(clientId: string): Promise<void> {
      await sql`DELETE FROM client_confirmations WHERE client_id = ${clientId}`;
    },
  };

  const clientWork = {
    async insert(input: ClientWorkInput): Promise<ClientWork> {
      const w = ClientWorkSchema.parse(input);
      await sql`
        INSERT INTO client_work (id, client_id, brief, status, superset_workspace, created_at, finished_at, detail)
        VALUES (${w.id}, ${w.clientId}, ${w.brief}, ${w.status}, ${w.supersetWorkspace}, ${w.createdAt}, ${w.finishedAt}, ${w.detail})
      `;
      return w;
    },
    async get(id: string): Promise<ClientWork | null> {
      const rows = (await sql`SELECT * FROM client_work WHERE id = ${id} LIMIT 1`) as unknown as Row[];
      return rows[0] ? toWork(rows[0]) : null;
    },
    /** Newest first; optionally one client's. */
    async all(clientId?: string): Promise<ClientWork[]> {
      const rows = clientId
        ? ((await sql`SELECT id, client_id, brief, status, superset_workspace, created_at, finished_at, detail FROM client_work WHERE client_id = ${clientId} ORDER BY created_at DESC, ctid DESC`) as unknown as Row[])
        : ((await sql`SELECT id, client_id, brief, status, superset_workspace, created_at, finished_at, detail FROM client_work ORDER BY created_at DESC, ctid DESC`) as unknown as Row[]);
      return rows.map(toWork);
    },
    /** Status change. done and failed stamp finishedAt; any other status clears it. */
    async setStatus(id: string, status: ClientWorkStatus, opts: { at?: string; detail?: string; supersetWorkspace?: string | null } = {}): Promise<ClientWork | null> {
      ClientWorkStatusSchema.parse(status);
      const current = await this.get(id);
      if (!current) return null;
      const finished = status === 'done' || status === 'failed' ? (opts.at ?? new Date().toISOString()) : null;
      const next = ClientWorkSchema.parse({
        ...current,
        status,
        finishedAt: finished,
        detail: opts.detail ?? current.detail,
        supersetWorkspace: opts.supersetWorkspace !== undefined ? opts.supersetWorkspace : current.supersetWorkspace,
      });
      await sql`UPDATE client_work SET status = ${next.status}, finished_at = ${next.finishedAt}, detail = ${next.detail}, superset_workspace = ${next.supersetWorkspace} WHERE id = ${id}`;
      return next;
    },
  };

  return { clientConfirmations, clientWork };
}
