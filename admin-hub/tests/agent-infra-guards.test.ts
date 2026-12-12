import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import type { LlmChatRequest, LlmChatResult, LlmToolSpec } from '@/lib/connectors/llm';
import { capToolResult, classifyError, fitHistory, parseToolArgs, toolFailure } from '@/lib/agents/tool-errors';
import { runAgentLoop } from '@/lib/agents/run-engine';
import { DEFAULT_POLICY } from '@/lib/agents/policy';
import { explainHttpFailure } from '@/lib/chat-stream';

describe('classifyError (auth / permission / limits)', () => {
  test.each([
    [Object.assign(new Error('x'), { status: 401 }), 'auth'],
    ['Invalid API key provided', 'auth'],
    [Object.assign(new Error('x'), { status: 403 }), 'permission'],
    ['new row violates row-level security policy', 'permission'],
    [Object.assign(new Error('x'), { status: 429 }), 'rate_limit'],
    ['maximum context length is 128000 tokens', 'context_overflow'],
    ['request timed out', 'timeout'],
    ['No prospect with that id', 'not_found'],
    ['BROWSERBASE not configured', 'not_configured'],
    ['something odd', 'unknown'],
  ])('%s -> %s', (input, kind) => {
    expect(classifyError(input)).toBe(kind);
  });

  test('failures carry a hint and never leak keys', () => {
    const f = toolFailure(new Error('401 Unauthorized for Bearer sk-abc123secret'));
    expect(f.errorKind).toBe('auth');
    expect(f.retryable).toBe(false);
    expect(f.error).not.toMatch(/abc123secret/);
    expect(f.hint).toMatch(/Connections/);
  });
});

describe('parseToolArgs (schema validation)', () => {
  const schema = z.object({ limit: z.number().int().optional(), dryRun: z.boolean().optional(), ids: z.array(z.string()).optional(), q: z.string() });

  test('repairs common model mistakes', () => {
    const r = parseToolArgs(schema, { limit: '10', dryRun: 'true', ids: '["a","b"]', q: 'x', extra: null });
    expect(r).toMatchObject({ ok: true, repaired: true });
    expect((r as { data: unknown }).data).toEqual({ limit: 10, dryRun: true, ids: ['a', 'b'], q: 'x' });
  });

  test('null for an optional field is treated as omitted', () => {
    expect(parseToolArgs(schema, { q: 'x', limit: null })).toMatchObject({ ok: true });
  });

  test('a real error explains the expected shape', () => {
    const r = parseToolArgs(schema, { limit: 'many' });
    expect(r.ok).toBe(false);
    expect((r as { message: string }).message).toMatch(/Expected \{ .*q: string/);
  });
});

describe('capToolResult and fitHistory (context overload)', () => {
  test('a huge array keeps a prefix and reports the total', () => {
    const big = Array.from({ length: 5000 }, (_, i) => ({ id: i, text: 'x'.repeat(50) }));
    const out = capToolResult(big, 4000) as { items: unknown[]; truncated: boolean; totalItems: number };
    expect(out.truncated).toBe(true);
    expect(out.totalItems).toBe(5000);
    expect(JSON.stringify(out).length).toBeLessThan(5000);
  });

  test('small results pass through untouched', () => {
    const small = { ok: true };
    expect(capToolResult(small)).toBe(small);
  });

  test('history keeps the newest turns within budget and starts on a user turn', () => {
    const msgs = Array.from({ length: 200 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'y'.repeat(2000) }));
    const { messages, dropped } = fitHistory(msgs, 4000);
    expect(dropped).toBeGreaterThan(150);
    expect(messages[0].role).toBe('user');
    expect(messages.at(-1)).toBe(msgs.at(-1));
  });

  test('one giant message is clipped, not allowed to blow the window', () => {
    const { messages } = fitHistory([{ role: 'user', content: 'z'.repeat(100_000) }], 4000, 5000);
    expect(messages[0].content.length).toBeLessThan(5100);
  });
});

const tool = (name: string, run: () => unknown, params: z.ZodTypeAny = z.object({})): LlmToolSpec => ({ name, description: name, parameters: params, execute: async () => run() });
const base = { system: 's', messages: [{ role: 'user' as const, content: 'go' }], policy: DEFAULT_POLICY };

describe('run engine guards', () => {
  test('a throwing tool becomes a classified failure and the run continues', async () => {
    let seen: unknown;
    const llm = async (req: LlmChatRequest): Promise<LlmChatResult> => {
      const t = req.tools!.find((x) => x.name === 'boom')!;
      seen = await t.execute({});
      return { text: 'The credential was rejected; please re-enter it.', toolCalls: [{ name: 'boom', args: {}, result: seen }] };
    };
    const out = await runAgentLoop({ ...base, tools: [tool('boom', () => { throw Object.assign(new Error('Unauthorized'), { status: 401 }); })], llm });
    expect(seen).toMatchObject({ errorKind: 'auth', retryable: false });
    expect(out.run.status).toBe('completed');
  });

  test('a tool error result is annotated with kind and hint', async () => {
    let seen: unknown;
    const llm = async (req: LlmChatRequest): Promise<LlmChatResult> => {
      seen = await req.tools!.find((x) => x.name === 'rls')!.execute({});
      return { text: 'Blocked by permissions.', toolCalls: [] };
    };
    await runAgentLoop({ ...base, tools: [tool('rls', () => ({ error: 'row-level security violation' }))], llm });
    expect(seen).toMatchObject({ errorKind: 'permission' });
  });

  test('oversized tool output is capped before the model sees it', async () => {
    let seen: { truncated?: boolean } | undefined;
    const llm = async (req: LlmChatRequest): Promise<LlmChatResult> => {
      seen = (await req.tools!.find((x) => x.name === 'big')!.execute({})) as { truncated?: boolean };
      return { text: 'Summarised.', toolCalls: [] };
    };
    await runAgentLoop({ ...base, tools: [tool('big', () => Array.from({ length: 4000 }, (_, i) => ({ i, pad: 'p'.repeat(40) })))], llm });
    expect(seen?.truncated).toBe(true);
  });

  test('a context-overflow error retries once with the recent half of the history', async () => {
    const calls: number[] = [];
    const llm = async (req: LlmChatRequest): Promise<LlmChatResult> => {
      calls.push(req.messages.length);
      if (calls.length === 1) throw new Error("This model's maximum context length is 8192 tokens");
      return { text: 'Here you go.', toolCalls: [] };
    };
    const messages = Array.from({ length: 8 }, (_, i) => ({ role: i % 2 ? ('assistant' as const) : ('user' as const), content: `m${i}` }));
    messages.push({ role: 'user', content: 'now' });
    const out = await runAgentLoop({ ...base, messages, tools: [], llm });
    expect(calls[1]).toBeLessThan(calls[0]);
    expect(out.run.status).toBe('completed');
  });

  test('a non-overflow provider error still surfaces', async () => {
    await expect(runAgentLoop({ ...base, tools: [], llm: async () => { throw new Error('boom'); } })).rejects.toThrow('boom');
  });
});

describe('explainHttpFailure', () => {
  test('401 and 403 say what to do', async () => {
    expect(await explainHttpFailure(new Response('{}', { status: 401 }))).toMatch(/sign in again/);
    expect(await explainHttpFailure(new Response(JSON.stringify({ error: 'cross-origin request refused' }), { status: 403 }))).toMatch(/cross-origin/);
    expect(await explainHttpFailure(new Response('{}', { status: 500 }))).toMatch(/server/i);
  });
});
