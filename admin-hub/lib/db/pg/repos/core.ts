import type { Sql } from 'postgres';
import {
  DepartmentSchema,
  ToolSchema,
  RoadmapItemSchema,
  MetricSchema,
  PhaseSchema,
  SetupCheckSchema,
  BrandDealOverrideSchema,
  PersonSchema,
  SopTaskSchema,
  SkillSchema,
  type Department,
  type Tool,
  type RoadmapItem,
  type Metric,
  type Phase,
  type SetupCheck,
  type BrandDealOverride,
  type Person,
  type SopTask,
  type Skill,
} from '@/lib/schemas';
import { deleteNotIn } from './ops';

/**
 * Async Postgres port of the core repos (lib/db/repos/core.ts) — identical
 * method shapes, ordering, and row mapping. INSERT OR REPLACE becomes
 * ON CONFLICT (id) DO UPDATE; JSON-in-TEXT columns round-trip the same way.
 */
export function corePgRepos(sql: Sql) {
  const departments = {
    async all(): Promise<Department[]> {
      const rows = (await sql`SELECT * FROM departments ORDER BY "order"`) as unknown as Record<string, unknown>[];
      return rows.map((r) => DepartmentSchema.parse(r));
    },
    async insert(d: Department): Promise<void> {
      DepartmentSchema.parse(d);
      await sql`
        INSERT INTO departments (id, name, slug, tagline, color, "order")
        VALUES (${d.id}, ${d.name}, ${d.slug}, ${d.tagline}, ${d.color}, ${d.order})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name, slug = EXCLUDED.slug, tagline = EXCLUDED.tagline, color = EXCLUDED.color, "order" = EXCLUDED."order"
      `;
    },
    async deleteWhereIdNotIn(ids: string[]): Promise<void> {
      await deleteNotIn(sql, 'departments', ids);
    },
  };

  const tools = {
    async all(): Promise<Tool[]> {
      const rows = (await sql`SELECT * FROM tools ORDER BY category, name`) as unknown as Record<string, unknown>[];
      return rows.map((r) => ToolSchema.parse(r));
    },
    async insert(t: Tool): Promise<void> {
      ToolSchema.parse(t);
      await sql`
        INSERT INTO tools (id, name, category, status, color, description)
        VALUES (${t.id}, ${t.name}, ${t.category}, ${t.status}, ${t.color}, ${t.description})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name, category = EXCLUDED.category, status = EXCLUDED.status,
          color = EXCLUDED.color, description = EXCLUDED.description
      `;
    },
  };

  const roadmap = {
    async all(): Promise<RoadmapItem[]> {
      const rows = (await sql`SELECT * FROM roadmap_items ORDER BY quarter, title`) as unknown as Record<string, unknown>[];
      return rows.map((r) =>
        RoadmapItemSchema.parse({
          id: r.id,
          title: r.title,
          quarter: r.quarter,
          status: r.status,
          departmentId: r.department_id,
          description: r.description,
        }),
      );
    },
    async insert(item: RoadmapItem): Promise<void> {
      RoadmapItemSchema.parse(item);
      await sql`
        INSERT INTO roadmap_items (id, title, quarter, status, department_id, description)
        VALUES (${item.id}, ${item.title}, ${item.quarter}, ${item.status}, ${item.departmentId}, ${item.description})
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title, quarter = EXCLUDED.quarter, status = EXCLUDED.status,
          department_id = EXCLUDED.department_id, description = EXCLUDED.description
      `;
    },
  };

  const metrics = {
    async all(): Promise<Metric[]> {
      const rows = (await sql`SELECT * FROM metrics ORDER BY label`) as unknown as Record<string, unknown>[];
      return rows.map((r) => MetricSchema.parse(r));
    },
    async insert(m: Metric): Promise<void> {
      MetricSchema.parse(m);
      await sql`
        INSERT INTO metrics (id, key, label, value, unit, delta, period)
        VALUES (${m.id}, ${m.key}, ${m.label}, ${m.value}, ${m.unit}, ${m.delta}, ${m.period})
        ON CONFLICT (id) DO UPDATE SET
          key = EXCLUDED.key, label = EXCLUDED.label, value = EXCLUDED.value,
          unit = EXCLUDED.unit, delta = EXCLUDED.delta, period = EXCLUDED.period
      `;
    },
  };

  const phases = {
    async all(): Promise<Phase[]> {
      const rows = (await sql`SELECT * FROM phases ORDER BY number`) as unknown as Record<string, unknown>[];
      return rows.map((r) => PhaseSchema.parse({ ...r, items: JSON.parse(String(r.items)) }));
    },
    async insert(p: Phase): Promise<void> {
      PhaseSchema.parse(p);
      await sql`
        INSERT INTO phases (id, number, title, items)
        VALUES (${p.id}, ${p.number}, ${p.title}, ${JSON.stringify(p.items)})
        ON CONFLICT (id) DO UPDATE SET
          number = EXCLUDED.number, title = EXCLUDED.title, items = EXCLUDED.items
      `;
    },
  };

  const setupChecks = {
    async set(id: string, doneAt: string): Promise<void> {
      SetupCheckSchema.parse({ id, doneAt });
      await sql`
        INSERT INTO setup_checks (id, done_at) VALUES (${id}, ${doneAt})
        ON CONFLICT (id) DO UPDATE SET done_at = EXCLUDED.done_at
      `;
    },
    async unset(id: string): Promise<void> {
      await sql`DELETE FROM setup_checks WHERE id = ${id}`;
    },
    async all(): Promise<SetupCheck[]> {
      const rows = (await sql`SELECT * FROM setup_checks`) as unknown as Record<string, unknown>[];
      return rows.map((r) => SetupCheckSchema.parse({ id: r.id, doneAt: r.done_at }));
    },
  };

  const rowToBrandDealOverride = (r: Record<string, unknown>): BrandDealOverride =>
    BrandDealOverrideSchema.parse({
      dealId: r.deal_id,
      outcome: r.outcome,
      amountUsd: r.amount_usd ?? null,
      updatedAt: r.updated_at,
    });

  const brandDeals = {
    async upsert(o: BrandDealOverride): Promise<void> {
      BrandDealOverrideSchema.parse(o);
      await sql`
        INSERT INTO brand_deal_overrides (deal_id, outcome, amount_usd, updated_at)
        VALUES (${o.dealId}, ${o.outcome}, ${o.amountUsd}, ${o.updatedAt})
        ON CONFLICT (deal_id) DO UPDATE SET
          outcome = EXCLUDED.outcome, amount_usd = EXCLUDED.amount_usd, updated_at = EXCLUDED.updated_at
      `;
    },
    async get(dealId: string): Promise<BrandDealOverride | null> {
      const rows = (await sql`SELECT * FROM brand_deal_overrides WHERE deal_id = ${dealId}`) as unknown as Record<
        string,
        unknown
      >[];
      return rows[0] ? rowToBrandDealOverride(rows[0]) : null;
    },
    async all(): Promise<BrandDealOverride[]> {
      const rows = (await sql`SELECT * FROM brand_deal_overrides`) as unknown as Record<string, unknown>[];
      return rows.map(rowToBrandDealOverride);
    },
  };

  const people = {
    async all(): Promise<Person[]> {
      const rows = (await sql`SELECT * FROM people ORDER BY department_id, name`) as unknown as Record<
        string,
        unknown
      >[];
      return rows.map((r) =>
        PersonSchema.parse({
          id: r.id,
          departmentId: r.department_id,
          name: r.name,
          role: r.role,
          tools: JSON.parse(String(r.tools)),
        }),
      );
    },
    async insert(p: Person): Promise<void> {
      PersonSchema.parse(p);
      await sql`
        INSERT INTO people (id, department_id, name, role, tools)
        VALUES (${p.id}, ${p.departmentId}, ${p.name}, ${p.role}, ${JSON.stringify(p.tools)})
        ON CONFLICT (id) DO UPDATE SET
          department_id = EXCLUDED.department_id, name = EXCLUDED.name, role = EXCLUDED.role, tools = EXCLUDED.tools
      `;
    },
    async deleteWhereIdNotIn(ids: string[]): Promise<void> {
      await deleteNotIn(sql, 'people', ids);
    },
  };

  const sopTasks = {
    async all(): Promise<SopTask[]> {
      const rows = (await sql`SELECT * FROM sop_tasks ORDER BY department_id, title`) as unknown as Record<
        string,
        unknown
      >[];
      return rows.map((r) =>
        SopTaskSchema.parse({
          id: r.id,
          departmentId: r.department_id,
          title: r.title,
          summary: r.summary,
          steps: JSON.parse(String(r.steps)),
          assigneeKind: r.assignee_kind,
          assigneeId: r.assignee_id,
        }),
      );
    },
    async insert(t: SopTask): Promise<void> {
      SopTaskSchema.parse(t);
      await sql`
        INSERT INTO sop_tasks (id, department_id, title, summary, steps, assignee_kind, assignee_id)
        VALUES (${t.id}, ${t.departmentId}, ${t.title}, ${t.summary}, ${JSON.stringify(t.steps)}, ${t.assigneeKind}, ${t.assigneeId})
        ON CONFLICT (id) DO UPDATE SET
          department_id = EXCLUDED.department_id, title = EXCLUDED.title, summary = EXCLUDED.summary,
          steps = EXCLUDED.steps, assignee_kind = EXCLUDED.assignee_kind, assignee_id = EXCLUDED.assignee_id
      `;
    },
    async deleteWhereIdNotIn(ids: string[]): Promise<void> {
      await deleteNotIn(sql, 'sop_tasks', ids);
    },
  };

  const skills = {
    async all(): Promise<Skill[]> {
      const rows = (await sql`SELECT * FROM skills ORDER BY ord, name`) as unknown as Record<string, unknown>[];
      return rows.map((r) =>
        SkillSchema.parse({
          id: r.id,
          name: r.name,
          category: r.category,
          description: r.description,
          ownerAgentId: r.owner_agent_id,
          status: r.status,
          tools: JSON.parse(String(r.tools)),
          markdown: r.markdown,
          order: r.ord,
        }),
      );
    },
    async insert(s: Skill): Promise<void> {
      SkillSchema.parse(s);
      await sql`
        INSERT INTO skills (id, name, category, description, owner_agent_id, status, tools, markdown, ord)
        VALUES (${s.id}, ${s.name}, ${s.category}, ${s.description}, ${s.ownerAgentId}, ${s.status}, ${JSON.stringify(s.tools)}, ${s.markdown}, ${s.order})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
          owner_agent_id = EXCLUDED.owner_agent_id, status = EXCLUDED.status, tools = EXCLUDED.tools,
          markdown = EXCLUDED.markdown, ord = EXCLUDED.ord
      `;
    },
    async deleteWhereIdNotIn(ids: string[]): Promise<void> {
      await deleteNotIn(sql, 'skills', ids);
    },
  };

  return { departments, tools, roadmap, metrics, phases, setupChecks, brandDeals, people, sopTasks, skills };
}
