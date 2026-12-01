import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import {
  chat,
  createOpenRouterProvider,
  llmStatus,
  OPENROUTER_DEFAULT_FREE_MODEL,
  resolveOpenRouterModel,
} from '@/lib/connectors/llm';

const KEY = 'AI_GATEWAY_API_KEY';
const prevKey = process.env[KEY];
const prevProvider = process.env.LLM_PROVIDER;
const prevOpenRouterKey = process.env.OPENROUTER_API_KEY;
const prevOpenRouterModel = process.env.OPENROUTER_MODEL;
const prevLlmModel = process.env.LLM_MODEL;

afterEach(() => {
  if (prevKey === undefined) delete process.env[KEY];
  else process.env[KEY] = prevKey;
  if (prevProvider === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = prevProvider;
  if (prevOpenRouterKey === undefined) delete process.env.OPENROUTER_API_KEY;
  else process.env.OPENROUTER_API_KEY = prevOpenRouterKey;
  if (prevOpenRouterModel === undefined) delete process.env.OPENROUTER_MODEL;
  else process.env.OPENROUTER_MODEL = prevOpenRouterModel;
  if (prevLlmModel === undefined) delete process.env.LLM_MODEL;
  else process.env.LLM_MODEL = prevLlmModel;
  vi.restoreAllMocks();
});

describe('llmStatus — honest connector state', () => {
  test('not_configured when no gateway key is present', async () => {
    delete process.env[KEY];
    const status = await llmStatus();
    expect(status.state).toBe('not_configured');
    expect(status.kind).toBe('orchestration');
    expect(status.id).toBe('llm');
  });

  test('connected when the gateway key is present', async () => {
    process.env[KEY] = 'test-gateway-key';
    const status = await llmStatus();
    expect(status.state).toBe('connected');
    expect(status.detail.length).toBeGreaterThan(0);
  });
});

describe('stub provider chat — deterministic, no network', () => {
  test('echoes the last user message and makes no network call', async () => {
    process.env.LLM_PROVIDER = 'stub';
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const res = await chat({ messages: [{ role: 'user', content: 'hello there' }] });
    expect(res.text).toContain('hello there');
    expect(res.toolCalls).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('executes a tool when the prompt carries the trigger token', async () => {
    process.env.LLM_PROVIDER = 'stub';
    let calledWith: unknown = 'NOT_CALLED';
    const res = await chat({
      messages: [{ role: 'user', content: 'use-tool:lookup find the thing' }],
      tools: [
        {
          name: 'lookup',
          description: 'look something up',
          parameters: z.object({}),
          execute: async (args) => {
            calledWith = args;
            return { ok: true, value: 42 };
          },
        },
      ],
    });
    expect(calledWith).not.toBe('NOT_CALLED');
    expect(res.toolCalls.map((c) => c.name)).toContain('lookup');
    expect(res.toolCalls[0].result).toEqual({ ok: true, value: 42 });
  });
});

describe('OpenRouter free model resolution and automatic fallback', () => {
  test('resolveOpenRouterModel defaults to verified free model and respects OPENROUTER_MODEL env', () => {
    delete process.env.OPENROUTER_MODEL;
    delete process.env.LLM_MODEL;
    expect(resolveOpenRouterModel()).toBe(OPENROUTER_DEFAULT_FREE_MODEL);

    process.env.OPENROUTER_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';
    expect(resolveOpenRouterModel()).toBe('nvidia/nemotron-3-ultra-550b-a55b:free');
  });

  test('falls back from 402 on openai/gpt-4o-mini to nvidia/nemotron-3.5-super-vl:free', async () => {
    const requestedModels: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model: string };
      requestedModels.push(body.model);
      if (body.model === 'openai/gpt-4o-mini') {
        return new Response(JSON.stringify({ error: { message: 'Insufficient credits' } }), { status: 402 });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Recovered on free tier.' } }] }),
        { status: 200 },
      );
    });

    const provider = createOpenRouterProvider('test-or-key');
    const res = await provider.chat({
      model: 'openai/gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(requestedModels).toEqual(['openai/gpt-4o-mini', 'nvidia/nemotron-3.5-super-vl:free']);
    expect(res.text).toBe('Recovered on free tier.');
  });

  test('falls back on 429 during tool turn and sticks with fallback model for turn 2', async () => {
    const requestedModels: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        model: string;
        messages: Array<{ role: string }>;
      };
      requestedModels.push(body.model);
      if (body.model === 'nvidia/nemotron-3.5-super-vl:free') {
        return new Response(JSON.stringify({ error: { message: 'Rate limited' } }), { status: 429 });
      }
      const hasToolReply = body.messages.some((m) => m.role === 'tool');
      if (!hasToolReply) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: 'assistant',
                  content: null,
                  tool_calls: [
                    {
                      id: 'tc-1',
                      type: 'function',
                      function: { name: 'lookup_client', arguments: '{"company":"Acme"}' },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Acme is Active.' } }] }),
        { status: 200 },
      );
    });

    process.env.OPENROUTER_MODEL = 'nvidia/nemotron-3.5-super-vl:free';
    const provider = createOpenRouterProvider('test-or-key');
    const res = await provider.chat({
      messages: [{ role: 'user', content: 'Look up Acme' }],
      tools: [
        {
          name: 'lookup_client',
          description: 'Lookup client',
          parameters: z.object({ company: z.string() }),
          execute: async () => ({ status: 'Active' }),
        },
      ],
    });

    expect(requestedModels).toEqual([
      'nvidia/nemotron-3.5-super-vl:free',
      'nvidia/nemotron-3-ultra-550b-a55b:free',
      'nvidia/nemotron-3-ultra-550b-a55b:free',
    ]);
    expect(res.toolCalls).toHaveLength(1);
    expect(res.toolCalls[0].name).toBe('lookup_client');
    expect(res.text).toBe('Acme is Active.');
  });
});
