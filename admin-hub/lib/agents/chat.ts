/**
 * Per-agent chat orchestration. Loads the agent's rolling conversation, calls
 * the LLM connector with the agent's system prompt + its read-only tools, and
 * persists the user turn, any tool calls, and the assistant turn. Returns the
 * reply plus the full conversation. The LLM_PROVIDER=stub path keeps this
 * deterministic and offline for tests.
 */
import { randomUUID } from 'node:crypto';
import { BRAND } from '@/lib/brand';
import { chat as llmChat, type LlmMessage, type LlmStepEvent, type LlmToolSpec } from '@/lib/connectors/llm';
import type { DataStore } from '@/lib/data-store';
import type { RuntimeAgent } from '@/lib/agents/runtime';
import type { AgentMessage } from '@/lib/schemas';
import { chatModelFor } from '@/lib/agent-review';

import { runAgentLoop, type RunEvent, type RunReport } from '@/lib/agents/run-engine';
import { policyFor } from '@/lib/agents/policy';
import { fitHistory } from '@/lib/agents/tool-errors';
import { allDashboardTools, deepSearchTools } from '@/lib/agents/dashboard-tools';

export type ChatResult = { reply: string; messages: AgentMessage[]; toolCalls?: unknown[]; run?: RunReport };

const SCREEN_CONTEXT_CAP = 4000;

export function systemPromptFor(
  agent: RuntimeAgent,
  screenContext?: string,
  deepSearch?: boolean,
): string {
  const hasTools = Boolean(agent.chatTools?.()?.length);
  const lines = [
    `You are ${agent.name}, an autonomous operator agent inside ${BRAND.name}.`,
    agent.description,
    '',
    '### CORE INSTRUCTIONS & OPERATING STANDARDS:',
    '- OPERATOR IDENTITY: The dashboard operator and founder is Lincoln Paul (Founder & CEO of FounderOS / Geneology). When communicating or drafting on their behalf, speak in their natural voice.',
    '- NO RAW PLACEHOLDERS: NEVER draft, send, or output emails or messages containing bracketed placeholders like "[YOUR NAME]", "[Your Name]", "[Company Name]", "[Phone]", "[Insert Link]", etc. Real recipients will recognize these as AI templates. Always use the operator\'s real name (Lincoln Paul) or resolve the details properly.',
    '- ASK WHEN UNSURE: If you are not sure about an essential detail (such as sender name, intended offer, recipient clarification, or missing contact info), ASK the operator directly before executing or drafting, rather than guessing or inserting placeholder brackets.',
    '- MARKDOWN FORMATTING: Format all replies with clean markdown typography (bullet points, bold highlights, code blocks when presenting data).',
  ];

  if (hasTools) {
    lines.push(
    '- ONLY USE PROVIDED TOOLS: call only the tools actually provided to you this turn, through the tool-calling interface. If an action needs a tool you were not given, say so instead of writing a tool call in your reply.',
    '- AUTONOMOUS TOOL EXECUTION: When the operator asks you to perform any dashboard action (e.g. adding prospects, updating pipeline status, sending emails, checking connections, managing projects/tasks, scheduling crons, or pulling ad inspiration), ALWAYS call the appropriate tool. Never say you cannot perform actions when tool functions are available.',
    '- ADDING PROSPECTS: You can add prospects and leads even with partial details (e.g. only an email like "info@khaya.ai" or company name like "Khaya AI"). Add them with whatever details are provided and set an appropriate pipeline status (e.g. "new", "contacted", "waiting_response"). If more info is needed later, ask the operator.',
    '- CHECKING CONNECTIONS: To check whether Apify, Gmail, OpenRouter, Supabase, or other tools are connected, use the "checkConnections" tool. Never claim an integration is disconnected or that 0 tools are connected without querying live status.',
    );
  }

  if (deepSearch) {
    lines.push(
      '',
      '### GROK DEEPSEARCH MODE ACTIVE:',
      '- Act as a high-agency deep research intelligence (similar to Grok DeepSearch).',
      '- Formulate targeted search queries and invoke "deepSearchSocialAndWeb" to explore live trends, web signals, and Apify intelligence.',
      '- Cross-check claims across multiple sources whenever possible.',
      '- Structure your response: start with a direct 1-3 sentence takeaway, followed by structured findings with bullet points and cited sources.',
      '- Ground your answer in verified signals and highlight uncertainty when data is mixed.',
    );
  }

  lines.push(
    '',
    hasTools
      ? 'You have live tools enabled. When an action is requested, execute it via the appropriate tool call.'
      : 'You have NO tools in this chat. You cannot look up live data or perform actions here. Never write tool calls, <tool_call> tags, or JSON function calls; answer from what you were given, say plainly what you cannot do, and suggest which agent or page can.',
  );

  if (screenContext) {
    lines.push(
      '',
      `The operator is currently looking at this screen — use it as grounding when they say "this", "here", or ask about what they see:\n${screenContext.slice(0, SCREEN_CONTEXT_CAP)}`,
    );
  }
  return lines.join('\n');
}

export type ChatStepEvent =
  | RunEvent
  | { type: 'route'; agentId: string; at: number }
  | { type: 'status'; label: string; at: number };

/** Agent's own tools first, then wider dashboard tools; deduped by name. DeepSearch only when asked. */
export function mergeTools(own: LlmToolSpec[], wider: LlmToolSpec[], deepSearch?: boolean): LlmToolSpec[] {
  const seen = new Set<string>();
  const out: LlmToolSpec[] = [];
  const deep = deepSearchTools();
  for (const t of [...own, ...wider, ...(deepSearch ? deep : [])]) {
    if (seen.has(t.name)) continue;
    if (!deepSearch && deep.some((d) => d.name === t.name)) continue;
    seen.add(t.name);
    out.push(t);
  }
  return out;
}

/** Remove tool-call markup a model wrote as plain text (it was never executed). */
export function stripPseudoToolCalls(text: string): { text: string; stripped: boolean } {
  const cleaned = text
    .replace(/<tool_call>[\s\S]*?(<\/tool_call>\s*)+/gi, '')
    .replace(/<\/?tool_call>|<tool\b[^>]*>|<\/tool>|<function_calls>[\s\S]*?<\/function_calls>/gi, '')
    .trim();
  return { text: cleaned, stripped: cleaned !== text.trim() };
}

export async function chatWithAgent(
  db: DataStore,
  agents: RuntimeAgent[],
  agentId: string,
  message: string,
  opts: {
    screenContext?: string;
    sessionHistory?: { role: 'user' | 'assistant'; content: string }[];
    deepSearch?: boolean;
    model?: string;
    /** Live step feed (routing, tool start/end, status). Optional. */
    onEvent?: (event: ChatStepEvent) => void;
    /** Default true: every agent can use every dashboard tool (policy still gates what runs). Pass false to confine an agent to its own tools. */
    widenTools?: boolean;
    /** The operator approved gated (external/destructive) actions for this run. */
    approveActions?: boolean;
  } = {},
): Promise<ChatResult> {
  const agent = agents.find((a) => a.id === agentId);
  if (!agent) throw new Error(`unknown agent: ${agentId}`);

  const now = () => new Date().toISOString();
  const status = (label: string) => {
    try {
      opts.onEvent?.({ type: 'status', label, at: Date.now() });
    } catch {
      /* listener errors are not the agent's problem */
    }
  };
  status(`${agent.name ?? agentId} is reading your message`);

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

  // Context budget: unbounded stored history overflows the model's window on long-lived agents.
  const fitted = fitHistory(llmMessages);
  llmMessages = fitted.messages;
  if (fitted.dropped > 0) status(`Trimmed ${fitted.dropped} older message${fitted.dropped === 1 ? '' : 's'} to fit the context window`);

  const tools = mergeTools(agent.chatTools?.() ?? [], opts.widenTools === false ? [] : allDashboardTools(), opts.deepSearch);

  // Model selection: explicit model override, or agent configured model (same model used for agent chat and deepSearch)
  const storedModel = chatModelFor((await db.agents.get(agentId))?.model);
  const model = opts.model ?? (opts.deepSearch && process.env.OPENROUTER_GROK_MODEL ? process.env.OPENROUTER_GROK_MODEL : storedModel);

  status(tools.length ? `Thinking, ${tools.length} tools available` : 'Thinking');
  const result = await runAgentLoop({
    system: systemPromptFor(agent, opts.screenContext, opts.deepSearch),
    messages: llmMessages,
    tools,
    policy: policyFor(agentId, opts.widenTools !== false),
    approved: opts.approveActions,
    onEvent: opts.onEvent,
    ...(model ? { model } : {}),
  });

  // Trace: one agent_runs row per chat run (feeds the success-rate and last-run metrics).
  try {
    const r = result.run;
    const finishedAt = new Date().toISOString();
    await db.agentRuns.insert({
      id: randomUUID(),
      agentId,
      startedAt: new Date(Date.now() - r.durationMs).toISOString(),
      finishedAt,
      ok: r.status === 'completed',
      summary: `[chat] ${r.status} · ${r.passes} pass${r.passes === 1 ? '' : 'es'} · ${r.toolCalls} tool call${r.toolCalls === 1 ? '' : 's'}${r.blockedActions.length ? ` · ${r.blockedActions.length} blocked` : ''}${r.injectionFlagged ? ' · injection flagged' : ''} · ${(r.durationMs / 1000).toFixed(1)}s — ${r.summary.replace(/\s+/g, ' ').slice(0, 160)}`,
    });
  } catch {
    /* tracing is best-effort; never fail the reply over it */
  }

  const sanitized = stripPseudoToolCalls(result.text);
  if (sanitized.stripped) {
    result.text =
      sanitized.text ||
      `${agent.name} tried to call a tool it does not have in this chat, so nothing was run. Ask it something it can answer directly, or use the agent that owns that action.`;
  }
  status('Saving the conversation');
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

  return { reply: result.text, messages: await db.agentMessages.byAgent(agentId), toolCalls: result.toolCalls, run: result.run };
}
