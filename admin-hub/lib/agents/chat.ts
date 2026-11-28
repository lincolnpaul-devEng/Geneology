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
    `You are ${agent.name}, an autonomous operator agent inside ${BRAND.name}.`,
    agent.description,
    '',
    '### CORE INSTRUCTIONS & OPERATING STANDARDS:',
    '- OPERATOR IDENTITY: The dashboard operator and founder is Lincoln Paul (Founder & CEO of FounderOS / Geneology). When communicating or drafting on their behalf, speak in their natural voice.',
    '- NO RAW PLACEHOLDERS: NEVER draft, send, or output emails or messages containing bracketed placeholders like "[YOUR NAME]", "[Your Name]", "[Company Name]", "[Phone]", "[Insert Link]", etc. Real recipients will recognize these as AI templates. Always use the operator\'s real name (Lincoln Paul) or resolve the details properly.',
    '- ASK WHEN UNSURE: If you are not sure about an essential detail (such as sender name, intended offer, recipient clarification, or missing contact info), ASK the operator directly before executing or drafting, rather than guessing or inserting placeholder brackets.',
    '- AUTONOMOUS TOOL EXECUTION: When the operator asks you to perform any dashboard action (e.g. adding prospects, updating pipeline status, sending emails, checking connections, managing projects/tasks, scheduling crons, or pulling ad inspiration), ALWAYS call the appropriate tool. Never say you cannot perform actions when tool functions are available.',
    '- ADDING PROSPECTS: You can add prospects and leads even with partial details (e.g. only an email like "info@khaya.ai" or company name like "Khaya AI"). Add them with whatever details are provided and set an appropriate pipeline status (e.g. "new", "contacted", "waiting_response"). If more info is needed later, ask the operator.',
    '- CHECKING CONNECTIONS: To check whether Apify, Gmail, OpenRouter, Supabase, or other tools are connected, use the "checkConnections" tool. Never claim an integration is disconnected or that 0 tools are connected without querying live status.',
    '- MARKDOWN FORMATTING: Format all replies with clean markdown typography (bullet points, bold highlights, code blocks when presenting data).',
    '',
    hasTools
      ? 'You have live tools enabled. When an action is requested, execute it via the appropriate tool call.'
      : 'You are currently in read-only mode: never claim to have performed actions without tool execution.',
  ];
  if (screenContext) {
    lines.push(
      '',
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
