import { describe, expect, test, beforeEach, afterEach } from 'vitest';
import { isServerless, dataDir } from '@/lib/paths';
import { getDb } from '@/lib/data';
import { breakoutsFor } from '@/lib/agents/content-lab';
import { sampleStore } from '@/lib/lab/context';

describe('serverless paths and filesystem resilience', () => {
  const origVercel = process.env.VERCEL;
  const origLambda = process.env.AWS_LAMBDA_FUNCTION_NAME;

  afterEach(() => {
    if (origVercel !== undefined) process.env.VERCEL = origVercel;
    else delete process.env.VERCEL;
    if (origLambda !== undefined) process.env.AWS_LAMBDA_FUNCTION_NAME = origLambda;
    else delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  });

  test('isServerless detects VERCEL and AWS_LAMBDA environment', () => {
    delete process.env.VERCEL;
    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
    expect(isServerless()).toBe(false);

    process.env.VERCEL = '1';
    expect(isServerless()).toBe(true);
    delete process.env.VERCEL;

    process.env.AWS_LAMBDA_FUNCTION_NAME = 'my-function';
    expect(isServerless()).toBe(true);
  });

  test('dataDir routes to /tmp when running in serverless environment', () => {
    process.env.VERCEL = '1';
    const dir = dataDir();
    expect(dir.startsWith('/tmp')).toBe(true);
  });

  test('getDb returns an active database without throwing when called', () => {
    const db = getDb();
    expect(db).toBeDefined();
    expect(typeof db.departments.all).toBe('function');
  });

  test('breakoutsFor executes cleanly with arbitrary format and windowDays', async () => {
    const store = sampleStore(new Date(), 'full');
    const result = await breakoutsFor(
      async () => ({ store, configured: true, setupHref: '/integrations' }),
      'tech',
      30,
    );
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });
});
