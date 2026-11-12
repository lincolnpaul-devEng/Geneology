import { afterEach, describe, expect, test } from 'vitest';
import { openDb } from '@/lib/db';
import { dataStore, type DataStore } from '@/lib/data-store';
import type { Workflow } from '@/lib/schemas';

let db: DataStore;

let raw: ReturnType<typeof openDb> | undefined;
afterEach(() => {
  raw?.close();
});

function workflow(id: string, overrides: Partial<Workflow> = {}): Workflow {
  return {
    id,
    name: 'Test workflow',
    subtitle: 'A workflow built for a round-trip test.',
    revenueUsd: 0,
    order: 0,
    steps: [
      {
        id: `${id}-s1`,
        title: 'First step',
        detail: 'The first thing that happens.',
        ownerKind: 'agent',
        owner: 'Bot',
        hoursPerWeek: 1,
        tools: ['gmail'],
        edgeLabel: null,
        leakUsd: null,
        automation: null,
        branch: null,
      },
    ],
    ...overrides,
  };
}

describe('db.workflows', () => {
  test('insert + all round-trips a workflow including branch metadata', async () => {
    raw = openDb(':memory:');
  db = dataStore(raw);
    const wf = workflow('wf-test', {
      steps: [
        { id: 'wf-test-s1', title: 'Start', detail: 'Kicks off.', ownerKind: 'agent', owner: 'Bot', hoursPerWeek: 0, tools: [], edgeLabel: null, leakUsd: null, automation: null, branch: null },
        {
          id: 'wf-test-s2',
          title: 'Approved path',
          detail: 'Runs when approved.',
          ownerKind: 'agent',
          owner: 'Bot',
          hoursPerWeek: 0,
          tools: [],
          edgeLabel: null,
          leakUsd: null,
          automation: null,
          branch: { from: 'wf-test-s1', condition: 'approved' },
        },
      ],
    });
    await db.workflows.insert(wf);
    expect(await db.workflows.all()).toEqual([wf]);
  });

  test('get returns a single workflow by id, or null when missing', async () => {
    raw = openDb(':memory:');
  db = dataStore(raw);
    const wf = workflow('wf-get');
    await db.workflows.insert(wf);
    expect(await db.workflows.get('wf-get')).toEqual(wf);
    expect(await db.workflows.get('wf-nope')).toBeNull();
  });

  test('insert with an existing id updates in place (create + update share one path)', async () => {
    raw = openDb(':memory:');
  db = dataStore(raw);
    const wf = workflow('wf-update');
    await db.workflows.insert(wf);
    const updated = workflow('wf-update', { name: 'Renamed workflow', order: 3 });
    await db.workflows.insert(updated);
    const all = await db.workflows.all();
    expect(all).toHaveLength(1);
    expect(all[0].name).toBe('Renamed workflow');
    expect(all[0].order).toBe(3);
  });

  test('remove deletes exactly the named workflow and leaves the rest', async () => {
    raw = openDb(':memory:');
  db = dataStore(raw);
    await db.workflows.insert(workflow('wf-keep'));
    await db.workflows.insert(workflow('wf-delete'));
    expect((await db.workflows.all()).map((w) => w.id).sort()).toEqual(['wf-delete', 'wf-keep']);

    await db.workflows.remove('wf-delete');

    expect((await db.workflows.all()).map((w) => w.id)).toEqual(['wf-keep']);
    expect(await db.workflows.get('wf-delete')).toBeNull();
  });

  test('remove on an id that does not exist is a harmless no-op', async () => {
    raw = openDb(':memory:');
  db = dataStore(raw);
    await db.workflows.insert(workflow('wf-only'));
    await db.workflows.remove('wf-missing');
    expect(await db.workflows.all()).toHaveLength(1);
  });
});
