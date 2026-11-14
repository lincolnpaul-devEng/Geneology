import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  clearSettingsCacheForTests,
  resolveCred,
  runtimeEnv,
  setSettingsCacheForTests,
} from '@/lib/creds';

/** The cloud settings overlay (founderos.settings) must slot into credential
 *  resolution BELOW .env.local and process.env (those outrank the table by
 *  design) and never serve bootstrap secrets. The overlay is seeded via the
 *  test hook — no test touches the real cloud store. */
describe('cloud settings overlay in credential resolution', () => {
  let tmp: string;
  const prevOverride = process.env.GLADOS_ENV_LOCAL;

  beforeEach(() => {
    tmp = path.join(os.tmpdir(), `glados-credoverlay-${process.pid}-${Math.random().toString(36).slice(2)}`);
    process.env.GLADOS_ENV_LOCAL = tmp;
    clearSettingsCacheForTests();
  });
  afterEach(() => {
    if (prevOverride === undefined) delete process.env.GLADOS_ENV_LOCAL;
    else process.env.GLADOS_ENV_LOCAL = prevOverride;
    try { fs.unlinkSync(tmp); } catch {}
    clearSettingsCacheForTests();
  });

  test('a key that only exists in the cloud overlay resolves', () => {
    setSettingsCacheForTests({ NOTION_API_KEY: 'ntn_from_db' });
    expect(resolveCred('NOTION_API_KEY', [])).toBe('ntn_from_db');
  });

  test('.env.local outranks the overlay; a blank .env.local entry is a deliberate unset', () => {
    fs.writeFileSync(tmp, 'NOTION_API_KEY=ntn_from_file\n', { mode: 0o600 });
    setSettingsCacheForTests({ NOTION_API_KEY: 'ntn_from_db' });
    expect(resolveCred('NOTION_API_KEY', [])).toBe('ntn_from_file');
    fs.writeFileSync(tmp, 'NOTION_API_KEY=\n', { mode: 0o600 });
    expect(resolveCred('NOTION_API_KEY', [])).toBeUndefined();
  });

  test('process.env outranks the overlay; a blank process.env entry is a deliberate unset', () => {
    setSettingsCacheForTests({ SLACK_BOT_TOKEN: 'xoxb_from_db' });
    process.env.SLACK_BOT_TOKEN = 'xoxb_from_env';
    expect(resolveCred('SLACK_BOT_TOKEN', [])).toBe('xoxb_from_env');
    process.env.SLACK_BOT_TOKEN = '';
    expect(resolveCred('SLACK_BOT_TOKEN', [])).toBeUndefined();
    delete process.env.SLACK_BOT_TOKEN;
    expect(resolveCred('SLACK_BOT_TOKEN', [])).toBe('xoxb_from_db');
  });

  test('bootstrap secrets are never served from the overlay', () => {
    setSettingsCacheForTests({
      DATABASE_URL: 'postgres://attacker',
      SUPABASE_SERVICE_ROLE_KEY: 'leak',
      SUPABASE_URL: 'https://leak',
      LEGACYAI_SESSION_SECRET: 'leak',
      ATTIO_API_KEY: 'attio_from_db',
    });
    expect(resolveCred('DATABASE_URL', [])).toBeUndefined();
    expect(resolveCred('SUPABASE_SERVICE_ROLE_KEY', [])).toBeUndefined();
    expect(resolveCred('SUPABASE_URL', [])).toBeUndefined();
    expect(resolveCred('LEGACYAI_SESSION_SECRET', [])).toBeUndefined();
    expect(resolveCred('ATTIO_API_KEY', [])).toBe('attio_from_db');
  });

  test('blank values in the overlay are ignored', () => {
    setSettingsCacheForTests({ GHL_API_KEY: '  ' });
    expect(resolveCred('GHL_API_KEY', [])).toBeUndefined();
  });

  test('runtimeEnv merges the overlay under .env.local and above boot env', () => {
    fs.writeFileSync(tmp, 'STRIPE_SECRET_KEY=sk_from_file\n', { mode: 0o600 });
    setSettingsCacheForTests({ STRIPE_SECRET_KEY: 'sk_from_db', NOTION_API_KEY: 'ntn_from_db' });
    process.env.STRIPE_SECRET_KEY = 'sk_from_boot';
    delete process.env.NOTION_API_KEY;
    const env = runtimeEnv();
    expect(env.STRIPE_SECRET_KEY).toBe('sk_from_file');
    expect(env.NOTION_API_KEY).toBe('ntn_from_db');
    delete process.env.STRIPE_SECRET_KEY;
  });
});
