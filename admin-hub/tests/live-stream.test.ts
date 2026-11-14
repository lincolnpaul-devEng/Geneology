import { beforeAll, beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import fs, { mkdtempSync, writeFileSync } from 'node:fs';
import os, { tmpdir } from 'node:os';
import path from 'node:path';
import { invalidateModeCache } from '@/lib/paths';
import { getDb } from '@/lib/data';
import { dataStore } from '@/lib/data-store';
import { GET } from '@/app/api/stream/route';

/**
 * GET /api/stream: topic validation (400 on a list of nothing known) and one
 * seeded frame end to end — an agent thread pushed as `chat:<id>`, exactly the
 * frame the /chats hook consumes.
 */

let dir = '';
let root = '';
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), 'glados-stream-'));
  process.env.GLADOS_DB = path.join(root, 'test.db');
  process.env.CLAUDE_PROJECTS_DIR = path.join(root, 'none');
  process.env.CODEX_SESSIONS_DIR = path.join(root, 'none');
});
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'glados-stream-env-'));
  vi.stubEnv('GLADOS_ENV_LOCAL', path.join(dir, '.env.local'));
  vi.stubEnv('GLADOS_MODE_FILE', path.join(dir, '.glados-mode'));
  vi.stubEnv('DEMO_MODE', '0');
  invalidateModeCache();
});
afterEach(() => {
  vi.unstubAllEnvs();
  invalidateModeCache();
});

const seedThread = () => {
  const db = dataStore(getDb());
  db.departments.insert({ id: 'dept', name: 'Dept', slug: 'dept', tagline: '', color: '#fff', order: 1 });
  db.agents.insert({
    id: 'stream-agent', departmentId: 'dept', name: 'Stream Agent', role: '', status: 'active', tier: 'lead',
    description: '', model: 'x', tools: [],
  });
  db.agentMessages.insert({ id: 'm1', agentId: 'stream-agent', role: 'user', content: 'hello stream', toolCalls: [], createdAt: new Date().toISOString() });
};

describe('stream route', () => {
  test('400 when no requested topic is known', async () => {
    const res = await GET(new Request('http://localhost/api/stream?topics=nope,also-nope'));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toContain('no known topic');
  });

  test('a chat topic streams the seeded thread as SSE frames', async () => {
    seedThread();
    const res = await GET(new Request('http://localhost/api/stream?topics=chat:stream-agent'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let out = '';
    const deadline = Date.now() + 5_000;
    // read until the seeded message shows up in a frame
    while (!out.includes('hello stream') && Date.now() < deadline) {
      const { done, value } = await reader.read();
      if (done) break;
      out += dec.decode(value);
    }
    await reader.cancel();
    expect(out).toContain('retry: 5000');
    expect(out).toContain('"topic":"chat:stream-agent"');
    expect(out).toContain('hello stream');
  }, 10_000);
});
