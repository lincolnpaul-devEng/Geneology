import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readChatStream } from '@/lib/chat-stream';
import { allDashboardTools } from '@/lib/agents/dashboard-tools';
import { mergeTools } from '@/lib/agents/chat';
import { realAgents } from '@/lib/agents/real';

const prev = process.env.LLM_PROVIDER;
beforeAll(() => {
  process.env.LLM_PROVIDER = 'stub';
  process.env.GLADOS_DB = path.join(mkdtempSync(path.join(tmpdir(), 'glados-wide-')), 'test.db');
});
afterAll(() => {
  if (prev === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = prev;
});

async function post(id: string, body: Record<string, unknown>, stream = false) {
  const { POST } = await import('@/app/api/agents/[id]/chat/route');
  return POST(
    new Request('http://x', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(stream ? { Accept: 'application/x-ndjson' } : {}) },
      body: JSON.stringify(body),
    }),
    { params: { id } },
  );
}

describe('mergeTools', () => {
  test('dedupes by name, keeps own first, gates deep search', () => {
    const all = allDashboardTools();
    const merged = mergeTools(all.slice(0, 2), all, false);
    expect(new Set(merged.map((t) => t.name)).size).toBe(merged.length);
    expect(merged.some((t) => t.name === 'deepSearchSocialAndWeb')).toBe(false);
    expect(mergeTools([], all, true).some((t) => t.name === 'deepSearchSocialAndWeb')).toBe(true);
  });

  test('dashboard tools cover every area and include the orientation tools', () => {
    const names = new Set(allDashboardTools().map((t) => t.name));
    for (const n of [
      'listProjects', 'listTasks', 'listProspects', 'listClients', 'getRecentEmails',
      'checkConnections', 'searchAdInspiration', 'listDashboardPages', 'listAgents', 'searchKnowledge',
    ]) expect(names.has(n), n).toBe(true);
  });
});

describe('end to end through the Wizard route', () => {
  test('an agent with no tools of its own can still act on any dashboard area', async () => {
    // deal-scanner has no chatTools; routed via the Wizard it gets the whole dashboard.
    expect(realAgents.find((a) => a.id === 'deal-scanner')!.chatTools).toBeUndefined();
    const res = await post('conductor', { message: '@deal-scanner use-tool:listDashboardPages' });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.routedTo).toBe('deal-scanner');
    expect(body.toolCalls[0].name).toBe('listDashboardPages');
    const pages = body.toolCalls[0].result as { path: string }[];
    expect(pages.length).toBeGreaterThan(10);
    expect(pages.some((p) => p.path === '/funnel')).toBe(true);
  });

  test('streams routing, tool start and tool end in order, then the final reply', async () => {
    const res = await post('conductor', { message: '@deal-scanner use-tool:listAgents', stream: true }, true);
    const types: string[] = [];
    const result = await readChatStream<{ reply: string; toolCalls: { name: string; result: unknown }[] }>(res, (e) =>
      types.push(e.type),
    );
    expect(types.indexOf('route')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('tool_start')).toBeGreaterThan(types.indexOf('route'));
    expect(types.indexOf('tool_end')).toBeGreaterThan(types.indexOf('tool_start'));
    expect(result.toolCalls[0].name).toBe('listAgents');
    expect((result.toolCalls[0].result as unknown[]).length).toBeGreaterThan(10);
  });

  test('a direct chat with any agent can use every dashboard tool', async () => {
    const res = await post('deal-scanner', { message: 'use-tool:listAgents' });
    const body = await res.json();
    expect(body.toolCalls[0].name).toBe('listAgents');
  });

  test('an unknown agent is a 404 and an empty message a 400', async () => {
    expect((await post('nope', { message: 'hi' })).status).toBe(404);
    expect((await post('conductor', { message: '  ' })).status).toBe(400);
  });
});

describe('tracing', () => {
  test('every chat run is recorded in agent_runs with status, passes, tools and timing', async () => {
    await (await post('conductor', { message: '@deal-scanner use-tool:listAgents' })).json();
    const { dataStore } = await import('@/lib/data-store');
    const latest = (await dataStore().agentRuns.recent(5)).find((r) => r.summary.startsWith('[chat]'));
    expect(latest).toBeTruthy();
    expect(latest!.summary).toMatch(/completed · 1 pass · 1 tool call · \d+\.\ds/);
    expect(latest!.ok).toBe(true);
  });
});
