import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { funnelPgRepos } from '@/lib/db/pg/repos/funnel';
import { funnelStore } from '@/lib/funnel-store';
import type { FunnelContact, FunnelJourney, FunnelTouch } from '@/lib/schemas';

// Hermetic env: no DATABASE_URL anywhere, and a throwaway .env.local + SQLite db.
const prevUrl = process.env.DATABASE_URL;
const prevEnvLocal = process.env.GLADOS_ENV_LOCAL;
const prevDb = process.env.LEGACYAI_DB;
let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'funnel-store-'));
  process.env.GLADOS_ENV_LOCAL = path.join(tmp, '.env.local');
  process.env.LEGACYAI_DB = path.join(tmp, 'funnel.db');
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

const contact = (over: Partial<FunnelContact> = {}): FunnelContact =>
  ({
    id: 'c1',
    name: 'Reese Calder',
    venture: 'default',
    status: 'first_touch',
    product: 'AI intake',
    amountUsd: null,
    relationship: 'cold',
    likelihood: 25,
    email: 'reese@example.com',
    phone: null,
    person: null,
    company: null,
    role: null,
    linkedin: null,
    createdAt: '2026-11-01T09:00:00.000Z',
    ...over,
  }) as FunnelContact;

const touch = (over: Partial<FunnelTouch> = {}): FunnelTouch =>
  ({
    id: 't1',
    contactId: 'c1',
    seq: 1,
    stage: 'first_touch',
    channel: 'organic',
    label: 'intake form via site',
    source: 'manual',
    at: '2026-11-01',
    ...over,
  }) as FunnelTouch;

/** A thenable tagged-template stub that stands in for postgres.js `Sql`.
 *  Routes match the query text; the matched handler receives the params. */
function stubSql(routes: Array<[RegExp, (params: unknown[]) => Record<string, unknown>[]]>) {
  const queries: string[] = [];
  const sql = ((strings: TemplateStringsArray, ...params: unknown[]) => {
    const query = strings.join('?');
    queries.push(query);
    const route = routes.find(([re]) => re.test(query));
    const rows = route ? route[1](params) : [];
    return {
      then(onFulfilled: (rows: unknown) => unknown) {
        return Promise.resolve(rows).then(onFulfilled);
      },
    };
  }) as unknown as import('postgres').Sql & { queries: string[] };
  Object.defineProperty(sql, 'queries', { value: queries });
  return sql;
}

describe('funnelStore (the phase-2 seam)', () => {
  test('no DATABASE_URL → local SQLite store, same data in and out', async () => {
    const store = funnelStore();
    await store.insertContact(contact({ likelihood: 40 }));
    await store.insertContact(contact({ id: 'c2', name: 'B', createdAt: '2026-11-02T09:00:00.000Z' }));
    await store.insertTouch(touch());
    const journeys = await store.journeys();
    expect(journeys).toHaveLength(2);
    expect(journeys[0].id).toBe('c2'); // newest contact first
    const scoped = await store.journeys('default');
    expect(scoped).toHaveLength(2);
    expect(journeys[1].touches).toHaveLength(1);
    expect(journeys[1].touches[0].label).toBe('intake form via site');
    // a filter for a venture that has no rows comes back empty, not thrown
    expect(await store.journeys('filming' as FunnelJourney['venture'])).toHaveLength(0);
  });

  test('DATABASE_URL in .env.local flips the seam to the PG repos', async () => {
    fs.writeFileSync(process.env.GLADOS_ENV_LOCAL!, 'DATABASE_URL=postgres://u:p@localhost:6543/x\n');
    const store = funnelStore();
    // No live DB here: the PG repos must be the ones answering (a call that
    // reaches them fails on connection, not on the local file store).
    await expect(store.journeys()).rejects.toThrow(); // the local store would not throw — reaching PG is the point
  });
});

describe('funnelPgRepos (mapping + SQL shape, stubbed sql)', () => {
  test('journeys maps snake_case rows through the zod schemas, newest first', async () => {
    const sql = stubSql([
      [/SELECT \* FROM funnel_contacts ORDER BY created_at DESC, id/, () => [
        { id: 'c2', name: 'Bee', venture: 'default', status: 'engaged', product: 'p', amount_usd: null, relationship: 'warm', likelihood: 50, email: 'b@x.co', phone: null, person: null, company: 'B Co', role: null, linkedin: null, created_at: '2026-11-02T09:00:00.000Z' },
        { id: 'c1', name: 'Reese Calder', venture: 'default', status: 'first_touch', product: 'p', amount_usd: null, relationship: 'cold', likelihood: 25, email: 'r@x.co', phone: null, person: null, company: null, role: null, linkedin: null, created_at: '2026-11-01T09:00:00.000Z' },
      ]],
      [/SELECT \* FROM funnel_touches WHERE contact_id = \? ORDER BY seq/, (params) =>
        params[0] === 'c2'
          ? [
              { id: 't2', contact_id: 'c2', seq: 1, stage: 'first_touch', channel: 'organic', label: 'form', source: 'manual', at: '2026-11-02' },
              { id: 't3', contact_id: 'c2', seq: 2, stage: 'engaged', channel: 'call', label: 'discovery call', source: 'manual', at: '2026-11-03' },
            ]
          : [],
      ],
    ]);
    const journeys = await funnelPgRepos(sql).funnel.journeys();
    expect(journeys).toHaveLength(2);
    expect(journeys[0].name).toBe('Bee');
    expect(journeys[0].touches.map((t) => t.seq)).toEqual([1, 2]); // journey order
    expect(journeys[1].touches).toHaveLength(0);
    expect(sql.queries[0]).toContain('ORDER BY created_at DESC, id');
    // the upsert is a real upsert in the cloud dialect
    const { insertContact } = funnelPgRepos(sql).funnel;
    await insertContact(contact());
    expect(sql.queries.at(-1)).toContain('ON CONFLICT (id) DO UPDATE');
    expect(sql.queries.at(-1)).not.toContain('INSERT OR REPLACE');
  });

  test('journeys(venture) scopes the query', async () => {
    const sql = stubSql([[/WHERE venture = \?/, () => []]]);
    await funnelPgRepos(sql).funnel.journeys('filming' as FunnelJourney['venture']);
    expect(sql.queries[0]).toContain('WHERE venture = ?');
  });
});
