import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { getSql, resetPg } from '@/lib/db/pg';

const prevUrl = process.env.DATABASE_URL;
beforeEach(() => {
  resetPg();
});
afterEach(() => {
  if (prevUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = prevUrl;
  resetPg();
});

describe('lib/db/pg (cloud store singleton)', () => {
  test('first touch without DATABASE_URL fails loudly, not at import', () => {
    delete process.env.DATABASE_URL;
    expect(() => getSql()).toThrow(/DATABASE_URL is not set/);
  });

  test('the handle is serverless-safe: no prepared statements, capped pool, founderos schema', () => {
    process.env.DATABASE_URL = 'postgres://u:p@localhost:6543/founderos-db';
    const sql = getSql();
    expect(sql).toBe(getSql()); // singleton
    expect(sql.options.prepare).toBe(false); // transaction pooler requirement
    expect(sql.options.max).toBe(10); // project connection quota
    expect((sql.options.connection as Record<string, string>).search_path).toBe('founderos,public');
    // the URL/host survive untouched
    expect(sql.options.host[0]).toBe('localhost');
    expect(sql.options.database).toBe('founderos-db');
  });

  test('a fresh DATABASE_URL after resetPg takes effect', () => {
    process.env.DATABASE_URL = 'postgres://u:p@localhost:6543/first';
    const first = getSql();
    process.env.DATABASE_URL = 'postgres://u:p@localhost:6543/second';
    resetPg();
    const second = getSql();
    expect(second).not.toBe(first);
    expect(second.options.database).toBe('second');
  });

  test('the generated schema is a well-formed migration: settings table + every app table', async () => {
    const { readFileSync } = await import('node:fs');
    const schema = readFileSync('supabase/founderos-schema.sql', 'utf8');
    // schema line comes before any table (the schema must exist first)
    expect(schema.indexOf('CREATE SCHEMA IF NOT EXISTS founderos;')).toBeGreaterThan(-1);
    expect(schema.indexOf('CREATE TABLE')).toBeGreaterThan(schema.indexOf('CREATE SCHEMA IF NOT EXISTS founderos;'));
    // the cloud credential store
    expect(schema).toMatch(/CREATE TABLE IF NOT EXISTS founderos\.settings \(/);
    // spot-check tables from each DDL source, all schema-qualified
    for (const table of ['founderos.departments', 'founderos.funnel_contacts', 'founderos.trading_limits', 'founderos.lab_posts', 'founderos.settings']) {
      expect(schema).toContain(`CREATE TABLE IF NOT EXISTS ${table} (`);
    }
    // no REAL types survive (REAL in Postgres is float4 — the port upgrades to double precision)
    expect(schema).not.toMatch(/^\s+\w+ REAL\b/m);
    // triggers were not silently dropped — they are hand-port TODOs
    expect(schema).toMatch(/TODO\(pg\) trigger needs a PL\/pgSQL port/);
  });
});
