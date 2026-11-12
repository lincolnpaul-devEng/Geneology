import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dataStore } from '@/lib/data-store';
import type { Agent, Department, Metric, RoadmapItem, Tool } from '@/lib/schemas';

// Hermetic env: no DATABASE_URL, a throwaway .env.local + SQLite db.
const prevUrl = process.env.DATABASE_URL;
const prevEnvLocal = process.env.GLADOS_ENV_LOCAL;
const prevDb = process.env.LEGACYAI_DB;
let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'data-store-'));
  process.env.GLADOS_ENV_LOCAL = path.join(tmp, '.env.local');
  process.env.LEGACYAI_DB = path.join(tmp, 'store.db');
  delete process.env.DATABASE_URL;
});
afterAll(() => {
  if (prevUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = prevUrl;
  if (prevEnvLocal === undefined) delete process.env.GLADOS_ENV_LOCAL;
  else process.env.GLADOS_ENV_LOCAL = prevEnvLocal;
  if (prevDb === undefined) delete process.env.LEGACYAI_DB;
  else process.env.LEGACYAI_DB = prevDb;
});

const department = (over: Partial<Department> = {}): Department =>
  ({ id: 'd1', name: 'Revenue', slug: 'revenue', tagline: '', color: '#fff', order: 1, ...over }) as Department;
const tool = (over: Partial<Tool> = {}): Tool =>
  ({ id: 't1', name: 'Supabase', category: 'infra', status: 'connected', color: '#0f0', description: 'the store', ...over }) as Tool;
const metric = (over: Partial<Metric> = {}): Metric =>
  ({ id: 'm1', key: 'mrr', label: 'MRR', value: 1000, unit: 'usd', delta: 5, period: 'nov', ...over }) as Metric;
const roadmapItem = (over: Partial<RoadmapItem> = {}): RoadmapItem =>
  ({ id: 'r1', title: 'Cloud migration', quarter: '2026-Q4', status: 'now', departmentId: null, description: '', ...over }) as RoadmapItem;
const agent = (over: Partial<Agent> = {}): Agent =>
  ({
    id: 'a1',
    departmentId: 'd1',
    name: 'Scout',
    role: 'research',
    status: 'idle',
    tier: 'worker',
    description: '',
    model: '',
    tools: [],
    parentId: null,
    instance: 'local',
    ...over,
  }) as Agent;

describe('dataStore (the phase-2 seam, local backend)', () => {
  test('core stores round-trip through the async surface', async () => {
    const store = dataStore();
    await store.departments.insert(department());
    await store.departments.insert(department({ id: 'd2', slug: 'ops', order: 0 }));
    const departments = await store.departments.all();
    // ORDER BY "order" — d2 (order 0) sorts ahead of d1 (order 1)
    expect(departments.filter((d) => ['d1', 'd2'].includes(d.id)).map((d) => d.id)).toEqual(['d2', 'd1']);
    await store.tools.insert(tool());
    expect((await store.tools.all()).find((t) => t.id === 't1')?.name).toBe('Supabase');
    await store.metrics.insert(metric());
    await store.roadmap.insert(roadmapItem());
    expect((await store.metrics.all()).find((m) => m.id === 'm1')?.key).toBe('mrr');
    expect((await store.roadmap.all()).find((r) => r.id === 'r1')?.title).toBe('Cloud migration');
  });

  test('setupChecks set/unset/all', async () => {
    const store = dataStore();
    await store.setupChecks.set('step-1', '2026-11-10T00:00:00.000Z');
    expect((await store.setupChecks.all()).map((s) => s.id)).toEqual(['step-1']);
    await store.setupChecks.unset('step-1');
    expect(await store.setupChecks.all()).toHaveLength(0);
  });

  test('deleteWhereIdNotIn keeps the listed rows and drops the rest (skills is a leaf table)', async () => {
    const store = dataStore();
    await store.skills.insert({
      id: 's1', name: 'SQL', category: 'data', description: '', ownerAgentId: null,
      status: 'live', tools: [], markdown: '', order: 1,
    } as never);
    await store.skills.insert({
      id: 's2', name: 'TS', category: 'code', description: '', ownerAgentId: null,
      status: 'live', tools: [], markdown: '', order: 2,
    } as never);
    await store.skills.deleteWhereIdNotIn(['s2']);
    const ids = (await store.skills.all()).map((s) => s.id);
    expect(ids).toContain('s2');
    expect(ids).not.toContain('s1');
  });

  test('agent stores round-trip, runs keep newest-first with count() uncapped', async () => {
    const store = dataStore();
    await store.departments.insert(department());
    await store.agents.insert(agent());
    expect((await store.agents.all()).find((a) => a.id === 'a1')?.name).toBe('Scout');
    expect(await store.agents.get('a1')).not.toBeNull();
    expect(await store.agents.get('nope')).toBeNull();
    expect(await store.agents.setModel('a1', 'gpt-x')).toBe(true);
    expect(await store.agents.setModel('nope', 'gpt-x')).toBe(false);
    for (let i = 0; i < 3; i += 1) {
      await store.agentRuns.insert({
        id: `run-${i}`,
        agentId: 'a1',
        startedAt: `2026-11-0${i + 1}T00:00:00.000Z`,
        finishedAt: `2026-11-0${i + 1}T00:05:00.000Z`,
        ok: true,
        summary: `run ${i}`,
      });
    }
    // Seeded runs (random dates) share these tables — assert order within OUR runs only.
    const mine = (await store.agentRuns.byAgent('a1')).map((r) => r.id);
    expect(mine).toEqual(['run-2', 'run-1', 'run-0']); // newest first (rowid/ctid tie-break)
    const recentMine = (await store.agentRuns.recent(50)).map((r) => r.id).filter((id) => mine.includes(id));
    expect(recentMine).toEqual(['run-2', 'run-1', 'run-0']); // relative order survives the global sort
    expect(await store.agentRuns.count()).toBeGreaterThanOrEqual(3); // lifetime, not recent().length
    expect(await store.agentRuns.latest()).not.toBeNull();
  });

  test('agentTasks insert/get/setStatus/update/remove', async () => {
    const store = dataStore();
    await store.departments.insert(department());
    await store.agents.insert(agent());
    await store.agentTasks.insert({
      id: 'task-1',
      agentId: 'a1',
      title: 'Follow up',
      status: 'open',
      createdAt: '2026-11-10T00:00:00.000Z',
      updatedAt: '2026-11-10T00:00:00.000Z',
    });
    expect((await store.agentTasks.byAgent('a1')).find((t) => t.id === 'task-1')?.title).toBe('Follow up');
    await store.agentTasks.setStatus('task-1', 'done', '2026-11-11T00:00:00.000Z');
    expect((await store.agentTasks.get('task-1'))?.status).toBe('done');
    await store.agentTasks.update('task-1', { title: 'Follow up TODAY' }, '2026-11-11T01:00:00.000Z');
    expect((await store.agentTasks.get('task-1'))?.title).toBe('Follow up TODAY');
    await store.agentTasks.remove('task-1');
    expect(await store.agentTasks.get('task-1')).toBeNull();
  });
});
