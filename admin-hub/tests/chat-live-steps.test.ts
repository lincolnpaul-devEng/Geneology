import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { instrumentTools, type LlmStepEvent } from '@/lib/connectors/llm';
import { applyStepEvent, readChatStream, type LiveStep } from '@/lib/chat-stream';

const prev = process.env.LLM_PROVIDER;
beforeAll(() => {
  process.env.LLM_PROVIDER = 'stub';
  process.env.GLADOS_DB = path.join(mkdtempSync(path.join(tmpdir(), 'glados-live-')), 'test.db');
});
afterAll(() => {
  if (prev === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = prev;
});

describe('instrumentTools', () => {
  test('emits start then end around each tool, flags failures', async () => {
    const events: LlmStepEvent[] = [];
    const req = instrumentTools({
      messages: [],
      onEvent: (e) => events.push(e),
      tools: [
        { name: 'ok', description: '', parameters: z.object({}), execute: async () => ({ n: 1 }) },
        { name: 'bad', description: '', parameters: z.object({}), execute: async () => ({ error: 'nope' }) },
      ],
    });
    await req.tools![0].execute({});
    await req.tools![1].execute({});
    expect(events.map((e) => `${e.type}:${e.name}`)).toEqual(['tool_start:ok', 'tool_end:ok', 'tool_start:bad', 'tool_end:bad']);
    expect((events[3] as Extract<LlmStepEvent, { type: 'tool_end' }>).ok).toBe(false);
  });
});

describe('applyStepEvent', () => {
  test('tracks a tool from running to done and settles statuses', () => {
    let s: LiveStep[] = [];
    s = applyStepEvent(s, { type: 'status', label: 'Thinking', at: 1 });
    s = applyStepEvent(s, { type: 'tool_start', callId: 'c1', name: 'getLeads', args: { a: 1 }, at: 2 });
    expect(s[0].state).toBe('done');
    expect(s[1]).toMatchObject({ state: 'running', label: 'Running getLeads' });
    s = applyStepEvent(s, { type: 'tool_end', callId: 'c1', name: 'getLeads', result: [1], ok: true, ms: 40 });
    expect(s[1]).toMatchObject({ state: 'done', label: 'Ran getLeads', ms: 40 });
  });
});

describe('POST /api/agents/[id]/chat streaming', () => {
  test('streams step events then the final result as NDJSON', async () => {
    const { POST } = await import('@/app/api/agents/[id]/chat/route');
    const res = await POST(
      new Request('http://x/api/agents/conductor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
        body: JSON.stringify({ message: 'hello there', stream: true }),
      }),
      { params: { id: 'conductor' } },
    );
    expect(res.headers.get('content-type')).toContain('application/x-ndjson');
    const types: string[] = [];
    const result = await readChatStream<{ reply: string; routedTo: string }>(res, (ev) => types.push(ev.type));
    expect(types).toContain('route');
    expect(types).toContain('status');
    expect(result.reply).toContain('hello there');
  });

  test('without the stream flag it still returns plain JSON', async () => {
    const { POST } = await import('@/app/api/agents/[id]/chat/route');
    const res = await POST(
      new Request('http://x', { method: 'POST', body: JSON.stringify({ message: 'hi' }) }),
      { params: { id: 'data-agent' } },
    );
    const body = await res.json();
    expect(body.reply).toContain('hi');
  });
});

describe('fake tool calls in replies', () => {
  test('strips tool-call markup the model wrote as text', async () => {
    const { stripPseudoToolCalls } = await import('@/lib/agents/chat');
    const r = stripPseudoToolCalls(
      'Let me check.\n<tool_call>\n<tool name="checkConnections"></tool_call>\n</tool_call>',
    );
    expect(r.stripped).toBe(true);
    expect(r.text).toBe('Let me check.');
    expect(stripPseudoToolCalls('All good.').stripped).toBe(false);
  });

  test('crm-pulse owns the pipeline and web research tools', async () => {
    const { realAgents } = await import('@/lib/agents/real');
    const names = realAgents.find((a) => a.id === 'crm-pulse')!.chatTools!().map((t) => t.name);
    for (const n of ['getPipelineOverview', 'listProspects', 'updateProspectStatus', 'researchProspect', 'webSearch', 'readWebsite']) expect(names).toContain(n);
  });
});
