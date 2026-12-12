import { describe, expect, test, vi } from 'vitest';
import { diagnoseBrowserbaseFailure, healBrowserbase, launchSettings, type BbClient } from '@/lib/shopping/browser';

class ApiErr extends Error {
  constructor(public status: number, msg = 'boom') {
    super(msg);
  }
}

function fake(over: Partial<{ [K in keyof BbClient]: Partial<BbClient[K]> }> = {}): BbClient {
  return {
    projects: { list: async () => [{ id: 'p1', concurrency: 1 }], ...over.projects },
    sessions: {
      list: async () => [],
      update: async () => ({}),
      create: async () => ({ id: 'probe' }),
      ...over.sessions,
    },
    contexts: { retrieve: async () => ({}), create: async () => ({ id: 'ctx-new' }), ...over.contexts },
  } as BbClient;
}

describe('launchSettings', () => {
  test('full keeps the session open; conservative fits every plan', () => {
    expect(launchSettings('full')).toEqual({ keepAlive: true, api_timeout: 3600 });
    expect(launchSettings('conservative')).toEqual({ keepAlive: false, api_timeout: 900 });
  });
});

describe('healBrowserbase', () => {
  test('releases only our orphaned sessions', async () => {
    const update = vi.fn(async () => ({}));
    const bb = fake({
      sessions: {
        list: async () => [
          { id: 'ours', userMetadata: { runId: 'r1' } },
          { id: 'theirs', userMetadata: null },
        ],
        update,
      },
    });
    const out = await healBrowserbase(bb, { projectId: 'p1' });
    expect(out.released).toBe(1);
    expect(update).toHaveBeenCalledWith('ours', { status: 'REQUEST_RELEASE', projectId: 'p1' });
  });

  test('replaces a context Browserbase no longer has', async () => {
    const bb = fake({ contexts: { retrieve: async () => { throw new ApiErr(404); } } });
    expect((await healBrowserbase(bb, { contextId: 'gone' })).newContextId).toBe('ctx-new');
  });
});

describe('diagnoseBrowserbaseFailure', () => {
  test('wrong project id', async () => {
    const msg = await diagnoseBrowserbaseFailure(fake(), { projectId: 'zzzzzzzzzz' });
    expect(msg).toMatch(/does not recognise BROWSERBASE_PROJECT_ID/);
  });

  test('at the concurrency limit', async () => {
    const bb = fake({ sessions: { list: async () => [{ id: 'a' }] } });
    expect(await diagnoseBrowserbaseFailure(bb, { projectId: 'p1' })).toMatch(/session limit \(1 of 1/);
  });

  test('bad key', async () => {
    const bb = fake({ projects: { list: async () => { throw new ApiErr(401); } } });
    expect(await diagnoseBrowserbaseFailure(bb, {})).toMatch(/rejected the API key/);
  });

  test('reads the real error from a probe session (402 plan limit)', async () => {
    const bb = fake({ sessions: { create: async () => { throw new ApiErr(402, 'Free plan minutes used'); } } });
    const msg = await diagnoseBrowserbaseFailure(bb, { projectId: 'p1' });
    expect(msg).toMatch(/plan or credit limit/);
    expect(msg).toContain('Free plan minutes used');
  });

  test('probe that succeeds is released and reported as retryable', async () => {
    const update = vi.fn(async () => ({}));
    const bb = fake({ sessions: { update } });
    const msg = await diagnoseBrowserbaseFailure(bb, { projectId: 'p1', lastError: new Error('Failed to create a Browserbase session') });
    expect(msg).toMatch(/basic session/);
    expect(update).toHaveBeenCalled();
  });
});
