/**
 * LLM connector — backs agent & Wizard chat through the Vercel AI Gateway.
 *
 * Mirrors the brain.ts provider shape: a real `gateway` provider (default) that
 * calls the AI SDK with a `"provider/model"` string, plus a `stub` provider
 * (LLM_PROVIDER=stub) that is deterministic and makes NO network call — so the
 * whole agent-chat stack is testable offline. Status stays honest: no
 * AI_GATEWAY_API_KEY ⇒ not_configured, never a fake "connected".
 */
import { z } from 'zod';
import { asSchema } from '@ai-sdk/provider-utils';
import { CRED_FILES, resolveCred, refreshSettingsCache } from '@/lib/creds';
import type { ConnectorStatus } from '@/lib/connectors/types';
import { resilientFetch } from '@/lib/net/resilient-fetch';
import { recordApiUsage } from '@/lib/net/usage-ledger';

export type LlmRole = 'system' | 'user' | 'assistant' | 'tool';
export type LlmMessage = { role: LlmRole; content: string };

export type LlmToolSpec = {
  name: string;
  description: string;
  parameters: z.ZodTypeAny;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
};

export type LlmToolCall = { name: string; args: unknown; result: unknown };

export type LlmChatRequest = {
  system?: string;
  messages: LlmMessage[];
  tools?: LlmToolSpec[];
  model?: string;
  /** Live progress: fires as each tool starts and finishes. Never throws into the loop. */
  onEvent?: (event: LlmStepEvent) => void;
};

export type LlmStepEvent =
  | { type: 'tool_start'; callId: string; name: string; args: unknown; at: number }
  | { type: 'tool_end'; callId: string; name: string; args: unknown; result: unknown; ok: boolean; ms: number; at: number };

export type LlmChatResult = { text: string; toolCalls: LlmToolCall[] };

export interface LlmProvider {
  name: string;
  chat(req: LlmChatRequest): Promise<LlmChatResult>;
}

const GATEWAY_KEY = 'AI_GATEWAY_API_KEY';
export const OPENROUTER_DEFAULT_FREE_MODEL = 'nvidia/nemotron-3.5-super-vl:free';
export const OPENROUTER_FREE_FALLBACK_MODELS = [
  'nvidia/nemotron-3.5-super-vl:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'openrouter/free',
] as const;

const DEFAULT_MODEL = process.env.OPENROUTER_MODEL ?? process.env.LLM_MODEL ?? OPENROUTER_DEFAULT_FREE_MODEL;
/** The gateway model an agent with no stored model id runs on (the failover select's default, F9). */
export const LLM_DEFAULT_MODEL = DEFAULT_MODEL;

/** process.env first (Next auto-loads .env.local), then the operator's cred files. */
export function resolveGatewayKey(): string | undefined {
  const k = resolveCred(GATEWAY_KEY, [CRED_FILES.agentsEnv, CRED_FILES.socialMedia]);
  if (!k || k.startsWith('#')) return undefined;
  return k;
}

export function resolveOpenRouterKey(): string | undefined {
  return (
    resolveCred('OPENROUTER_API_KEY', [CRED_FILES.agentsEnv, CRED_FILES.socialMedia]) ||
    resolveCred('OPENROUTER_KEY', [CRED_FILES.agentsEnv, CRED_FILES.socialMedia])
  );
}

/** Resolve the configured OpenRouter model from env, founderos.settings, or cred files. */
export function resolveOpenRouterModel(): string {
  const raw =
    resolveCred('OPENROUTER_MODEL', [CRED_FILES.agentsEnv, CRED_FILES.socialMedia]) ||
    resolveCred('LLM_MODEL', [CRED_FILES.agentsEnv, CRED_FILES.socialMedia]) ||
    OPENROUTER_DEFAULT_FREE_MODEL;
  if (raw.includes('claude-sonnet-5') || raw.includes('claude-3.5-sonnet')) {
    return OPENROUTER_DEFAULT_FREE_MODEL;
  }
  return raw;
}

export function createOpenRouterProvider(apiKey: string): LlmProvider {
  return {
    name: 'openrouter',
    async chat(req) {
      let primaryModel = req.model ?? resolveOpenRouterModel();
      // Normalize legacy/unavailable model names that fail on OpenRouter
      if (primaryModel.includes('claude-sonnet-5') || primaryModel.includes('claude-3.5-sonnet')) {
        primaryModel = resolveOpenRouterModel();
      }
      const candidateModels = Array.from(new Set([primaryModel, ...OPENROUTER_FREE_FALLBACK_MODELS]));
      let activeModelIdx = 0;

      const formattedTools = req.tools?.length
        ? req.tools.map((t) => {
            let parameters: unknown = { type: 'object', properties: {} };
            try {
              parameters = asSchema(t.parameters).jsonSchema;
            } catch {
              // fallback
            }
            return {
              type: 'function',
              function: {
                name: t.name,
                description: t.description,
                parameters,
              },
            };
          })
        : undefined;

      const conversation: Array<Record<string, unknown>> = [];
      if (req.system) {
        conversation.push({ role: 'system', content: req.system });
      }

      for (const m of req.messages) {
        if (m.role !== 'tool') {
          conversation.push({ role: m.role, content: m.content });
        }
      }

      const toolCalls: LlmToolCall[] = [];
      let finalReply = '';

      for (let turn = 0; turn < 5; turn++) {
        let data:
          | {
              usage?: {
                prompt_tokens?: number;
                completion_tokens?: number;
                total_tokens?: number;
              };
              choices?: Array<{
                message?: {
                  role?: string;
                  content?: string | null;
                  tool_calls?: Array<{
                    id: string;
                    type: string;
                    function: { name: string; arguments: string };
                  }>;
                };
              }>;
            }
          | undefined;

        for (let idx = activeModelIdx; idx < candidateModels.length; idx++) {
          const activeModel = candidateModels[idx];
          const hasNextFallback = idx + 1 < candidateModels.length;
          const payload: Record<string, unknown> = {
            model: activeModel,
            max_tokens: 1000,
            messages: conversation,
          };
          if (formattedTools && formattedTools.length > 0) {
            payload.tools = formattedTools;
          }

          const startedAt = Date.now();
          const bodyStr = JSON.stringify(payload);
          let res: Response;
          try {
            res = await resilientFetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://tedoraltd.com',
                'X-Title': 'Tedora Admin Hub',
              },
              body: bodyStr,
            }, {
              provider: 'openrouter',
              operation: 'chat.completions',
              model: activeModel,
              // Immediately fail over between candidate models when another fallback exists
              retryOnPost: !hasNextFallback,
              maxRetries: hasNextFallback ? 0 : 1,
              baseTimeoutMs: 30_000,
              maxTimeoutMs: 60_000,
            });
          } catch (fetchErr) {
            throw fetchErr;
          }

          if (!res.ok) {
            const errText = await res.text();
            const isFallbackStatus =
              res.status === 402 ||
              res.status === 429 ||
              res.status === 404 ||
              res.status === 502 ||
              res.status === 503;
            if (isFallbackStatus && idx + 1 < candidateModels.length) {
              console.warn(
                `[llm] OpenRouter ${activeModel} returned ${res.status}; falling back to ${candidateModels[idx + 1]}`,
              );
              activeModelIdx = idx + 1;
              continue;
            }
            throw new Error(`OpenRouter chat error (${res.status}): ${errText}`);
          }

          activeModelIdx = idx;
          data = (await res.json()) as NonNullable<typeof data>;
          recordApiUsage({
            provider: 'openrouter',
            operation: 'chat.completions',
            model: activeModel,
            statusCode: res.status,
            ok: true,
            latencyMs: Date.now() - startedAt,
            bytesOut: Buffer.byteLength(bodyStr, 'utf8'),
            promptTokens: data.usage?.prompt_tokens ?? 0,
            completionTokens: data.usage?.completion_tokens ?? 0,
            totalTokens: data.usage?.total_tokens ?? 0,
          });
          break;
        }

        const message = data?.choices?.[0]?.message;
        if (!message) break;

        if (message.content) {
          finalReply = message.content;
        }

        const calls = message.tool_calls;
        if (!calls || calls.length === 0) {
          break;
        }

        // Assistant called tools — execute each tool call
        conversation.push(message as unknown as Record<string, unknown>);

        for (const tc of calls) {
          const toolSpec = req.tools?.find((t) => t.name === tc.function.name);
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments || '{}');
          } catch {
            parsedArgs = {};
          }

          let output: unknown = null;
          if (toolSpec) {
            try {
              output = await toolSpec.execute(parsedArgs);
            } catch (err) {
              output = { error: err instanceof Error ? err.message : String(err) };
            }
          } else {
            output = { error: `Tool ${tc.function.name} not found` };
          }

          toolCalls.push({ name: tc.function.name, args: parsedArgs, result: output });

          conversation.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: typeof output === 'string' ? output : JSON.stringify(output),
          });
        }
      }

      return { text: finalReply, toolCalls };
    },
  };
}

/** Stub trigger: a user message containing `use-tool:<name>` fires that tool. */
const STUB_TRIGGER = /use-tool:(\S+)/;

export const stubLlmProvider: LlmProvider = {
  name: 'stub',
  async chat(req) {
    const lastUser = [...req.messages].reverse().find((m) => m.role === 'user');
    const text = lastUser ? `stub-reply: ${lastUser.content}` : 'stub-reply';
    const toolCalls: LlmToolCall[] = [];
    const trigger = lastUser?.content.match(STUB_TRIGGER);
    if (trigger && req.tools) {
      const spec = req.tools.find((t) => t.name === trigger[1]);
      if (spec) {
        // `use-tool:name some text` passes the text as `query`, like a model filling a required arg.
        const rest = lastUser!.content.slice((trigger.index ?? 0) + trigger[0].length).trim();
        const args: Record<string, unknown> = rest ? { query: rest } : {};
        const result = await spec.execute(args);
        toolCalls.push({ name: spec.name, args, result });
      }
    }
    return { text, toolCalls };
  },
};

export function createGatewayProvider(model: string = DEFAULT_MODEL): LlmProvider {
  return {
    name: 'gateway',
    async chat(req) {
      // Fail fast with an honest message instead of letting the SDK hang —
      // and hydrate process.env from the operator's cred files so a key that
      // exists outside .env.local still works.
      const key = resolveGatewayKey();
      if (!key) {
        throw new Error('AI_GATEWAY_API_KEY is not set — add it to .env.local to enable agent chat.');
      }
      if (!process.env.AI_GATEWAY_API_KEY) process.env.AI_GATEWAY_API_KEY = key;
      const { generateText, tool, stepCountIs, gateway } = await import('ai');
      const tools = Object.fromEntries(
        (req.tools ?? []).map((t) => [
          t.name,
          tool({ description: t.description, inputSchema: t.parameters, execute: t.execute }),
        ]),
      );
      const messages = req.messages
        .filter((m) => m.role !== 'tool')
        .map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', content: m.content }));

      const startedAt = Date.now();
      const chosenModel = req.model ?? model;
      const result = await generateText({
        model: gateway(chosenModel),
        system: req.system,
        messages,
        tools: req.tools?.length ? tools : undefined,
        stopWhen: stepCountIs(6),
      });

      const gwUsage = result.usage as
        | { inputTokens?: number; outputTokens?: number; totalTokens?: number; promptTokens?: number; completionTokens?: number }
        | undefined;
      recordApiUsage({
        provider: 'ai_gateway',
        operation: 'generateText',
        model: chosenModel,
        statusCode: 200,
        ok: true,
        latencyMs: Date.now() - startedAt,
        promptTokens: gwUsage?.inputTokens ?? gwUsage?.promptTokens ?? 0,
        completionTokens: gwUsage?.outputTokens ?? gwUsage?.completionTokens ?? 0,
        totalTokens: gwUsage?.totalTokens ?? 0,
      });

      const toolCalls: LlmToolCall[] = [];
      for (const step of result.steps ?? []) {
        const calls = step.toolCalls ?? [];
        const results = step.toolResults ?? [];
        for (const c of calls) {
          // Match the result to its call by id — a failed/missing tool result
          // can leave `toolResults` shorter than `toolCalls`, so positional
          // alignment would attach the wrong output to every later call.
          const hit = results.find((r) => r.toolCallId === c.toolCallId);
          toolCalls.push({ name: c.toolName, args: c.input, result: hit?.output });
        }
      }
      return { text: result.text, toolCalls };
    },
  };
}

export function getLlmProvider(): LlmProvider {
  const name = process.env.LLM_PROVIDER;
  if (name === 'stub') return stubLlmProvider;
  if (name === 'gateway') {
    const gatewayKey = resolveGatewayKey();
    if (gatewayKey) return createGatewayProvider();
  }
  if (name === 'openrouter') {
    const openRouterKey = resolveOpenRouterKey();
    if (openRouterKey) return createOpenRouterProvider(openRouterKey);
  }

  // Prioritize OpenRouter when OPENROUTER_API_KEY is configured
  const openRouterKey = resolveOpenRouterKey();
  if (openRouterKey) return createOpenRouterProvider(openRouterKey);

  // Fallback to Vercel AI Gateway if configured
  const gatewayKey = resolveGatewayKey();
  if (gatewayKey) return createGatewayProvider();

  // If neither key is configured, return gateway provider which reports error
  return createGatewayProvider();
}

export async function chat(req: LlmChatRequest): Promise<LlmChatResult> {
  if (process.env.LLM_PROVIDER !== 'stub') {
    await refreshSettingsCache().catch(() => {});
  }
  return getLlmProvider().chat(instrumentTools(req));
}

/** Wrap each tool so every provider (loop, stub, gateway) reports start/end live. */
export function instrumentTools(req: LlmChatRequest): LlmChatRequest {
  const emit = req.onEvent;
  if (!emit || !req.tools?.length) return req;
  let n = 0;
  const safe = (e: LlmStepEvent) => {
    try {
      emit(e);
    } catch {
      /* a broken listener must not break the agent */
    }
  };
  return {
    ...req,
    tools: req.tools.map((t) => ({
      ...t,
      execute: async (args: Record<string, unknown>) => {
        const callId = `call-${++n}`;
        const started = Date.now();
        safe({ type: 'tool_start', callId, name: t.name, args, at: started });
        try {
          const result = await t.execute(args);
          const failed = !!result && typeof result === 'object' && 'error' in (result as object);
          safe({ type: 'tool_end', callId, name: t.name, args, result, ok: !failed, ms: Date.now() - started, at: Date.now() });
          return result;
        } catch (err) {
          const result = { error: err instanceof Error ? err.message : String(err) };
          safe({ type: 'tool_end', callId, name: t.name, args, result, ok: false, ms: Date.now() - started, at: Date.now() });
          throw err;
        }
      },
    })),
  };
}

export async function llmStatus(): Promise<ConnectorStatus> {
  const base = { id: 'llm', name: 'LLM Engine', kind: 'orchestration' } as const;
  if (process.env.LLM_PROVIDER === 'stub') {
    return { ...base, state: 'connected', detail: 'stub provider active (tests)' };
  }
  await refreshSettingsCache().catch(() => {});
  const openRouterKey = resolveOpenRouterKey();
  if (openRouterKey) {
    return { ...base, state: 'connected', detail: `OpenRouter connected · ${resolveOpenRouterModel()}` };
  }
  const gatewayKey = resolveGatewayKey();
  if (gatewayKey) {
    return { ...base, state: 'connected', detail: `Vercel AI Gateway · default model ${DEFAULT_MODEL}` };
  }
  return {
    ...base,
    state: 'not_configured',
    detail: 'Set OPENROUTER_API_KEY or AI_GATEWAY_API_KEY to enable agent chat.',
  };
}
