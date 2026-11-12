import type { Sql } from 'postgres';
import {
  AgentSchema,
  AgentRunSchema,
  AgentMessageSchema,
  BroadcastSchema,
  BroadcastReplySchema,
  AgentTaskSchema,
  AgentTaskStatusSchema,
  AgentCronSchema,
  ContactTagSchema,
  type Agent,
  type AgentRun,
  type AgentMessage,
  type Broadcast,
  type BroadcastReply,
  type AgentTask,
  type AgentCron,
  type ContactTag,
} from '@/lib/schemas';
import type { AgentTaskInput } from '@/lib/schemas';
import { deleteNotIn } from './ops';
import { isValidCron } from '@/lib/cron';

/**
 * Async Postgres port of the agent repos (lib/db/repos/agents.ts) — identical
 * method shapes, ordering, and row mapping. The SQLite `rowid` tie-breakers in
 * ORDER BY become `ctid` (Postgres's physical row id), keeping "last write
 * wins" reads stable. Booleans are stored as 0/1 INTEGERs exactly like SQLite,
 * so `Boolean(r.ok)` mapping is unchanged.
 */

type Row = Record<string, unknown>;

type AgentRow = {
  id: string;
  department_id: string;
  name: string;
  role: string;
  status: string;
  tier: string;
  description: string;
  model: string;
  tools: string;
  parent_id: string | null;
  instance: string;
};

function rowToAgent(row: AgentRow): Agent {
  return AgentSchema.parse({
    id: row.id,
    departmentId: row.department_id,
    name: row.name,
    role: row.role,
    status: row.status,
    tier: row.tier,
    description: row.description,
    model: row.model,
    tools: JSON.parse(row.tools),
    parentId: row.parent_id,
    instance: row.instance,
  });
}

export function agentPgRepos(sql: Sql) {
  const agents = {
    async all(): Promise<Agent[]> {
      const rows = (await sql`SELECT * FROM agents ORDER BY tier, name`) as unknown as AgentRow[];
      return rows.map(rowToAgent);
    },
    async byDepartment(departmentId: string): Promise<Agent[]> {
      const rows = (await sql`SELECT * FROM agents WHERE department_id = ${departmentId} ORDER BY tier, name`) as unknown as AgentRow[];
      return rows.map(rowToAgent);
    },
    async get(id: string): Promise<Agent | null> {
      const rows = (await sql`SELECT * FROM agents WHERE id = ${id}`) as unknown as AgentRow[];
      return rows[0] ? rowToAgent(rows[0]) : null;
    },
    /** Failover (F9): move a stored agent onto another model. False when the id is unknown. */
    async setModel(id: string, model: string): Promise<boolean> {
      const result = await sql`UPDATE agents SET model = ${model} WHERE id = ${id}`;
      return result.count > 0;
    },
    async insert(a: Agent): Promise<void> {
      AgentSchema.parse(a);
      await sql`
        INSERT INTO agents (id, department_id, name, role, status, tier, description, model, tools, parent_id, instance)
        VALUES (${a.id}, ${a.departmentId}, ${a.name}, ${a.role}, ${a.status}, ${a.tier}, ${a.description}, ${a.model}, ${JSON.stringify(a.tools)}, ${a.parentId}, ${a.instance})
        ON CONFLICT (id) DO UPDATE SET
          department_id = EXCLUDED.department_id, name = EXCLUDED.name, role = EXCLUDED.role, status = EXCLUDED.status,
          tier = EXCLUDED.tier, description = EXCLUDED.description, model = EXCLUDED.model, tools = EXCLUDED.tools,
          parent_id = EXCLUDED.parent_id, instance = EXCLUDED.instance
      `;
    },
    async deleteWhereIdNotIn(ids: string[]): Promise<void> {
      await deleteNotIn(sql, 'agents', ids);
    },
  };

  const rowToRun = (r: Row): AgentRun =>
    AgentRunSchema.parse({
      id: r.id,
      agentId: r.agent_id,
      startedAt: r.started_at,
      finishedAt: r.finished_at,
      ok: Boolean(r.ok),
      summary: r.summary,
    });

  const agentRuns = {
    async byAgent(agentId: string): Promise<AgentRun[]> {
      const rows = (await sql`SELECT * FROM agent_runs WHERE agent_id = ${agentId} ORDER BY started_at DESC`) as unknown as Row[];
      return rows.map(rowToRun);
    },
    async get(id: string): Promise<AgentRun | null> {
      const rows = (await sql`SELECT * FROM agent_runs WHERE id = ${id}`) as unknown as Row[];
      return rows[0] ? rowToRun(rows[0]) : null;
    },
    async recent(limit: number): Promise<AgentRun[]> {
      const rows = (await sql`SELECT * FROM agent_runs ORDER BY started_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[];
      return rows.map(rowToRun);
    },
    /** Lifetime run count, uncapped (SPEC C20): not `recent(n).length`, which stops at n. */
    async count(): Promise<number> {
      const rows = (await sql`SELECT COUNT(*) AS n FROM agent_runs`) as unknown as { n: number }[];
      return rows[0].n;
    },
    /** The newest run (same order as `recent`), or null on an install with none. Feeds "last run N ago". */
    async latest(): Promise<AgentRun | null> {
      const rows = (await sql`SELECT * FROM agent_runs ORDER BY started_at DESC, ctid DESC LIMIT 1`) as unknown as Row[];
      return rows[0] ? rowToRun(rows[0]) : null;
    },
    async insert(run: AgentRun): Promise<void> {
      AgentRunSchema.parse(run);
      await sql`
        INSERT INTO agent_runs (id, agent_id, started_at, finished_at, ok, summary)
        VALUES (${run.id}, ${run.agentId}, ${run.startedAt}, ${run.finishedAt}, ${run.ok ? 1 : 0}, ${run.summary})
        ON CONFLICT (id) DO UPDATE SET
          agent_id = EXCLUDED.agent_id, started_at = EXCLUDED.started_at, finished_at = EXCLUDED.finished_at,
          ok = EXCLUDED.ok, summary = EXCLUDED.summary
      `;
    },
  };

  const rowToMessage = (r: Row): AgentMessage =>
    AgentMessageSchema.parse({
      id: r.id,
      agentId: r.agent_id,
      role: r.role,
      content: r.content,
      toolCalls: JSON.parse(String(r.tool_calls || '[]')),
      createdAt: r.created_at,
    });

  const agentMessages = {
    async insert(m: AgentMessage): Promise<void> {
      const parsed = AgentMessageSchema.parse(m);
      await sql`
        INSERT INTO agent_messages (id, agent_id, role, content, tool_calls, created_at)
        VALUES (${parsed.id}, ${parsed.agentId}, ${parsed.role}, ${parsed.content}, ${JSON.stringify(parsed.toolCalls)}, ${parsed.createdAt})
        ON CONFLICT (id) DO UPDATE SET
          agent_id = EXCLUDED.agent_id, role = EXCLUDED.role, content = EXCLUDED.content,
          tool_calls = EXCLUDED.tool_calls, created_at = EXCLUDED.created_at
      `;
    },
    /** Full conversation for one agent, oldest → newest (ready to replay). */
    async byAgent(agentId: string): Promise<AgentMessage[]> {
      const rows = (await sql`SELECT * FROM agent_messages WHERE agent_id = ${agentId} ORDER BY created_at ASC, ctid ASC`) as unknown as Row[];
      return rows.map(rowToMessage);
    },
    async recent(limit: number): Promise<AgentMessage[]> {
      const rows = (await sql`SELECT * FROM agent_messages ORDER BY created_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[];
      return rows.map(rowToMessage);
    },
  };

  const rowToReply = (r: Row): BroadcastReply =>
    BroadcastReplySchema.parse({
      id: r.id,
      broadcastId: r.broadcast_id,
      agentId: r.agent_id,
      ok: Boolean(r.ok),
      reply: r.reply,
      finishedAt: r.finished_at,
    });

  const broadcasts = {
    async insert(b: { id: string; message: string; createdAt: string }): Promise<void> {
      await sql`
        INSERT INTO broadcasts (id, message, created_at) VALUES (${b.id}, ${b.message}, ${b.createdAt})
        ON CONFLICT (id) DO UPDATE SET message = EXCLUDED.message, created_at = EXCLUDED.created_at
      `;
    },
    async insertReply(r: BroadcastReply): Promise<void> {
      BroadcastReplySchema.parse(r);
      await sql`
        INSERT INTO broadcast_replies (id, broadcast_id, agent_id, ok, reply, finished_at)
        VALUES (${r.id}, ${r.broadcastId}, ${r.agentId}, ${r.ok ? 1 : 0}, ${r.reply}, ${r.finishedAt})
        ON CONFLICT (id) DO UPDATE SET
          broadcast_id = EXCLUDED.broadcast_id, agent_id = EXCLUDED.agent_id, ok = EXCLUDED.ok,
          reply = EXCLUDED.reply, finished_at = EXCLUDED.finished_at
      `;
    },
    async recent(limit: number): Promise<Broadcast[]> {
      const rows = (await sql`SELECT * FROM broadcasts ORDER BY created_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[];
      const out: Broadcast[] = [];
      for (const b of rows) {
        const replies = (await sql`SELECT * FROM broadcast_replies WHERE broadcast_id = ${String(b.id)} ORDER BY agent_id`) as unknown as Row[];
        out.push(
          BroadcastSchema.parse({
            id: b.id,
            message: b.message,
            createdAt: b.created_at,
            replies: replies.map(rowToReply),
          }),
        );
      }
      return out;
    },
  };

  const rowToTask = (r: Row): AgentTask =>
    AgentTaskSchema.parse({
      id: r.id,
      // '' is the old NOT NULL schema's stand-in for "no agent" (see the migration)
      agentId: r.agent_id ? r.agent_id : null,
      title: r.title,
      status: r.status,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      detail: r.detail ?? '',
      dueAt: r.due_at ?? null,
      priority: r.priority ?? 'normal',
      ownerKind: r.owner_kind ?? 'agent',
      horizon: r.horizon ?? null,
      runId: r.run_id ?? null,
    });

  const agentTasks = {
    async insert(input: AgentTaskInput): Promise<void> {
      const t = AgentTaskSchema.parse(input);
      await sql`
        INSERT INTO agent_tasks
           (id, agent_id, title, status, created_at, updated_at, detail, due_at, priority, owner_kind, horizon, run_id)
         VALUES (${t.id}, ${t.agentId ?? ''}, ${t.title}, ${t.status}, ${t.createdAt}, ${t.updatedAt},
                 ${t.detail}, ${t.dueAt}, ${t.priority}, ${t.ownerKind}, ${t.horizon}, ${t.runId})
        ON CONFLICT (id) DO UPDATE SET
          agent_id = EXCLUDED.agent_id, title = EXCLUDED.title, status = EXCLUDED.status,
          created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at, detail = EXCLUDED.detail,
          due_at = EXCLUDED.due_at, priority = EXCLUDED.priority, owner_kind = EXCLUDED.owner_kind,
          horizon = EXCLUDED.horizon, run_id = EXCLUDED.run_id
      `;
    },
    async get(id: string): Promise<AgentTask | null> {
      const rows = (await sql`SELECT * FROM agent_tasks WHERE id = ${id}`) as unknown as Row[];
      return rows[0] ? rowToTask(rows[0]) : null;
    },
    async byAgent(agentId: string): Promise<AgentTask[]> {
      const rows = (await sql`SELECT * FROM agent_tasks WHERE agent_id = ${agentId} ORDER BY created_at DESC, ctid DESC`) as unknown as Row[];
      return rows.map(rowToTask);
    },
    async all(): Promise<AgentTask[]> {
      const rows = (await sql`SELECT * FROM agent_tasks ORDER BY created_at DESC, ctid DESC`) as unknown as Row[];
      return rows.map(rowToTask);
    },
    async setStatus(id: string, status: AgentTask['status'], updatedAt: string): Promise<void> {
      AgentTaskStatusSchema.parse(status);
      await sql`UPDATE agent_tasks SET status = ${status}, updated_at = ${updatedAt} WHERE id = ${id}`;
    },
    /** Partial edit of the fields the task drawer owns. Validates by round-
     *  tripping the whole task, so a bad patch can never reach the table. */
    async update(
      id: string,
      patch: Partial<Pick<AgentTask, 'title' | 'detail' | 'dueAt' | 'priority' | 'horizon' | 'agentId' | 'ownerKind' | 'runId'>>,
      updatedAt: string,
    ): Promise<void> {
      const current = await this.get(id);
      if (!current) return;
      const next = AgentTaskSchema.parse({ ...current, ...patch, updatedAt });
      await sql`
        UPDATE agent_tasks
            SET title = ${next.title}, detail = ${next.detail}, due_at = ${next.dueAt}, priority = ${next.priority},
                horizon = ${next.horizon}, agent_id = ${next.agentId ?? ''}, owner_kind = ${next.ownerKind},
                run_id = ${next.runId}, updated_at = ${next.updatedAt}
          WHERE id = ${id}
      `;
    },
    async remove(id: string): Promise<void> {
      await sql`DELETE FROM agent_tasks WHERE id = ${id}`;
    },
  };

  const rowToCron = (r: Row): AgentCron =>
    AgentCronSchema.parse({
      id: r.id,
      agentId: r.agent_id,
      schedule: r.schedule,
      description: r.description,
      enabled: Boolean(r.enabled),
      createdAt: r.created_at,
    });

  const agentCrons = {
    async insert(c: AgentCron): Promise<void> {
      AgentCronSchema.parse(c);
      if (!isValidCron(c.schedule)) throw new Error(`invalid cron schedule: ${c.schedule}`);
      await sql`
        INSERT INTO agent_crons (id, agent_id, schedule, description, enabled, created_at)
        VALUES (${c.id}, ${c.agentId}, ${c.schedule}, ${c.description}, ${c.enabled ? 1 : 0}, ${c.createdAt})
        ON CONFLICT (id) DO UPDATE SET
          agent_id = EXCLUDED.agent_id, schedule = EXCLUDED.schedule, description = EXCLUDED.description,
          enabled = EXCLUDED.enabled, created_at = EXCLUDED.created_at
      `;
    },
    async byAgent(agentId: string): Promise<AgentCron[]> {
      const rows = (await sql`SELECT * FROM agent_crons WHERE agent_id = ${agentId} ORDER BY created_at DESC, ctid DESC`) as unknown as Row[];
      return rows.map(rowToCron);
    },
    async all(): Promise<AgentCron[]> {
      const rows = (await sql`SELECT * FROM agent_crons ORDER BY created_at DESC, ctid DESC`) as unknown as Row[];
      return rows.map(rowToCron);
    },
    async setEnabled(id: string, enabled: boolean): Promise<void> {
      await sql`UPDATE agent_crons SET enabled = ${enabled ? 1 : 0} WHERE id = ${id}`;
    },
    async remove(id: string): Promise<void> {
      await sql`DELETE FROM agent_crons WHERE id = ${id}`;
    },
  };

  const contactTags = {
    async upsert(t: ContactTag): Promise<void> {
      ContactTagSchema.parse(t);
      await sql`
        INSERT INTO contact_tags (person, channel, tag, tier) VALUES (${t.person}, ${t.channel}, ${t.tag}, ${t.tier})
        ON CONFLICT (person, channel) DO UPDATE SET tag = excluded.tag, tier = excluded.tier
      `;
    },
    async all(): Promise<ContactTag[]> {
      const rows = (await sql`SELECT * FROM contact_tags ORDER BY tier, person`) as unknown as ContactTag[];
      return rows.map((r) => ContactTagSchema.parse(r));
    },
    async byTier(tier: number): Promise<ContactTag[]> {
      const rows = (await sql`SELECT * FROM contact_tags WHERE tier = ${tier} ORDER BY person`) as unknown as ContactTag[];
      return rows.map((r) => ContactTagSchema.parse(r));
    },
    async remove(person: string, channel: string): Promise<void> {
      await sql`DELETE FROM contact_tags WHERE person = ${person} AND channel = ${channel}`;
    },
  };

  return { agents, agentRuns, agentMessages, broadcasts, agentTasks, agentCrons, contactTags };
}
