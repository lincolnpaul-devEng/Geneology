/**
 * Per-agent chat orchestration. Loads the agent's rolling conversation, calls
 * the LLM connector with the agent's system prompt + its read-only tools, and
 * persists the user turn, any tool calls, and the assistant turn. Returns the
 * reply plus the full conversation. The LLM_PROVIDER=stub path keeps this
 * deterministic and offline for tests.
 */
import { randomUUID } from 'node:crypto';
import { BRAND } from '@/lib/brand';
import { chat as llmChat, type LlmMessage } from '@/lib/connectors/llm';
import type { DataStore } from '@/lib/data-store';
import type { RuntimeAgent } from '@/lib/agents/runtime';
import type { AgentMessage } from '@/lib/schemas';
import { chatModelFor } from '@/lib/agent-review';

export type ChatResult = { reply: string; messages: AgentMessage[]; toolCalls?: unknown[] };

const SCREEN_CONTEXT_CAP = 4000;

export function systemPromptFor(agent: RuntimeAgent, screenContext?: string): string {
  const hasTools = Boolean(agent.chatTools?.()?.length);
  const lines = [
    `You are ${agent.name}, an operator agent inside ${BRAND.name}.`,
    agent.description,
    'Answer concisely and use your tools to read live data and perform actions when asked.',
    hasTools
      ? 'When the operator asks to check status or send/perform an action, ALWAYS invoke the appropriate tool to execute it. Never claim you cannot perform actions or send emails when you have tools available.'
      : 'You are currently read-only: never claim to have sent, created, scheduled, or published anything without tool execution — you can only look things up and report.',
  ];
  if (screenContext) {
    lines.push(
      `The operator is currently looking at this screen — use it as grounding when they say "this", "here", or ask about what they see:\n${screenContext.slice(0, SCREEN_CONTEXT_CAP)}`,
    );
  }
  return lines.join('\n');
}

export async function chatWithAgent(
  db: DataStore,
  agents: RuntimeAgent[],
  agentId: string,
  message: string,
  opts: { screenContext?: string; sessionHistory?: { role: 'user' | 'assistant'; content: string }[] } = {},
): Promise<ChatResult> {
  const agent = agents.find((a) => a.id === agentId);
  if (!agent) throw new Error(`unknown agent: ${agentId}`);

  const now = () => new Date().toISOString();

  await db.agentMessages.insert({ id: randomUUID(), agentId, role: 'user', content: message, toolCalls: [], createdAt: now() });
  if (agentId !== 'conductor') {
    await db.agentMessages.insert({ id: randomUUID(), agentId: 'conductor', role: 'user', content: message, toolCalls: [], createdAt: now() });
  }

  // Multi-turn context window: if sessionHistory is supplied from the client/conductor dock,
  // use it as the conversation context; otherwise fall back to the agent's stored messages.
  let llmMessages: LlmMessage[];
  if (opts.sessionHistory && opts.sessionHistory.length > 0) {
    const sessionTurns: LlmMessage[] = opts.sessionHistory.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));
    // Ensure the current user message is at the end of the context
    if (sessionTurns[sessionTurns.length - 1]?.content !== message || sessionTurns[sessionTurns.length - 1]?.role !== 'user') {
      llmMessages = [...sessionTurns, { role: 'user', content: message }];
    } else {
      llmMessages = sessionTurns;
    }
  } else {
    const history = await db.agentMessages.byAgent(agentId);
    llmMessages = history.map((m) => ({ role: m.role, content: m.content }));
  }

  const tools = agent.chatTools?.();

  // Failover (F9): the stored model id, when the operator moved this agent
  // onto one, is the model the chat calls; otherwise the gateway default.
  const model = chatModelFor((await db.agents.get(agentId))?.model);
  const result = await llmChat({ system: systemPromptFor(agent, opts.screenContext), messages: llmMessages, tools, ...(model ? { model } : {}) });

  if (result.toolCalls.length) {
    const toolMsg = {
      id: randomUUID(),
      agentId,
      role: 'tool' as const,
      content: result.toolCalls.map((c) => `${c.name} → ${JSON.stringify(c.result)}`).join('\n'),
      toolCalls: result.toolCalls,
      createdAt: now(),
    };
    await db.agentMessages.insert(toolMsg);
    if (agentId !== 'conductor') {
      await db.agentMessages.insert({ ...toolMsg, id: randomUUID(), agentId: 'conductor' });
    }
  }

  await db.agentMessages.insert({ id: randomUUID(), agentId, role: 'assistant', content: result.text, toolCalls: [], createdAt: now() });
  if (agentId !== 'conductor') {
    await db.agentMessages.insert({ id: randomUUID(), agentId: 'conductor', role: 'assistant', content: result.text, toolCalls: [], createdAt: now() });
  }

  return { reply: result.text, messages: await db.agentMessages.byAgent(agentId), toolCalls: result.toolCalls };
}
