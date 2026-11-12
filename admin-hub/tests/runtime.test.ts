import { afterEach, describe, expect, test } from 'vitest';
import { openDb } from '@/lib/db';
import { dataStore, type DataStore } from '@/lib/data-store';
import { createRuntime, type RuntimeAgent } from '@/lib/agents/runtime';

let raw: ReturnType<typeof openDb>;
let db: DataStore;

afterEach(() => {
  raw?.close();
});

const okAgent: RuntimeAgent = {
  id: 'test-ok',
  name: 'OK Agent',
  description: 'Always succeeds',
  departmentId: 'dept-tech',
  async run() {
    return { ok: true, summary: 'did the thing', data: { count: 3 } };
  },
};

const failAgent: RuntimeAgent = {
  id: 'test-fail',
  name: 'Fail Agent',
  description: 'Always throws',
  departmentId: 'dept-tech',
  async run(): Promise<never> {
    throw new Error('connector exploded');
  },
};

describe('agent runtime', () => {
  test('lists registered agents', () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const runtime = createRuntime(db, [okAgent, failAgent]);
    expect(runtime.list().map((a) => a.id)).toEqual(['test-ok', 'test-fail']);
  });

  test('runs an agent and persists the run with its summary', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const runtime = createRuntime(db, [okAgent]);
    const run = await runtime.run('test-ok');
    expect(run.ok).toBe(true);
    expect(run.summary).toBe('did the thing');
    const stored = await db.agentRuns.byAgent('test-ok');
    expect(stored).toHaveLength(1);
    expect(stored[0].ok).toBe(true);
    expect(stored[0].finishedAt >= stored[0].startedAt).toBe(true);
  });

  test('captures a throwing agent as a failed run instead of crashing', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const runtime = createRuntime(db, [failAgent]);
    const run = await runtime.run('test-fail');
    expect(run.ok).toBe(false);
    expect(run.summary).toContain('connector exploded');
    expect(await db.agentRuns.byAgent('test-fail')).toHaveLength(1);
  });

  test('throws on an unknown agent id', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const runtime = createRuntime(db, [okAgent]);
    await expect(runtime.run('nope')).rejects.toThrow(/unknown agent/i);
  });

  test('agentRuns.recent returns newest first across agents', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const runtime = createRuntime(db, [okAgent, failAgent]);
    await runtime.run('test-ok');
    await runtime.run('test-fail');
    const recent = await db.agentRuns.recent(10);
    expect(recent).toHaveLength(2);
    expect(recent[0].agentId).toBe('test-fail');
  });

  test('agentRuns.count is uncapped and latest is the newest run (SPEC C20)', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    expect(await db.agentRuns.count()).toBe(0);
    expect(await db.agentRuns.latest()).toBeNull();
    for (let i = 0; i < 12; i++) {
      const ts = new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString();
      await db.agentRuns.insert({ id: `r${i}`, agentId: i % 2 ? 'a' : 'b', startedAt: ts, finishedAt: ts, ok: true, summary: `run ${i}` });
    }
    expect(await db.agentRuns.recent(5)).toHaveLength(5);
    expect(await db.agentRuns.count()).toBe(12);
    expect((await db.agentRuns.latest())?.id).toBe('r11');
    expect(await db.agentRuns.latest()).toEqual((await db.agentRuns.recent(1))[0]);
  });
});
