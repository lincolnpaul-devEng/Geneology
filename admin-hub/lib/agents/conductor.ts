/**
 * Wizard routing. A message can name its target explicitly with a leading
 * `@<agentId|name>`; otherwise the model picks the best-fit agent from the
 * roster. Either way the Wizard delegates to that agent's chat (with its
 * tools) and returns `{ routedTo, ...chat }`. Routing never throws on a bad
 * `@name` — it falls back to model routing.
 */
import { chat as llmChat } from '@/lib/connectors/llm';
import { BRAND } from '@/lib/brand';
import { chatWithAgent, type ChatResult, type ChatStepEvent } from '@/lib/agents/chat';
import type { DataStore } from '@/lib/data-store';
import type { RuntimeAgent } from '@/lib/agents/runtime';
import { isFilming } from '@/lib/demo-mode';

export type ConductorResult = ChatResult & { routedTo: string };

const AT_PREFIX = /^@(\S+)\s*/;

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function matchAgent(agents: RuntimeAgent[], token: string): RuntimeAgent | undefined {
  const t = slug(token);
  return agents.find((a) => a.id === token || a.id === t || slug(a.name) === t);
}

/** Ask the model for the single best-fit agent id; fall back gracefully if LLM is slow or offline. */
async function pickAgent(
  routable: RuntimeAgent[],
  message: string,
  history?: { role: 'user' | 'assistant'; content: string }[],
): Promise<string> {
  // Fast path: if the user query mentions social, trends, or viral, route to content-lab or data-agent
  const lower = message.toLowerCase();
  if (lower.includes('social') || lower.includes('trending') || lower.includes('viral') || lower.includes('content') || lower.includes('post')) {
    const labOrData = routable.find((a) => a.id === 'content-lab') || routable.find((a) => a.id === 'data-agent');
    if (labOrData) return labOrData.id;
  }

  // Fast path: shopping intents route to shopping-agent
  const shoppingKeywords = [
    'shop',
    'buy ',
    'add to cart',
    'in my cart',
    'shopping cart',
    'target.com',
    'amazon',
    'walmart',
    'best buy',
    'compare prices',
    'order online',
    'headphones',
  ];
  if (shoppingKeywords.some((kw) => lower.includes(kw))) {
    const shopper = routable.find((a) => a.id === 'shopping-agent');
    if (shopper) return shopper.id;
  }

  try {
    const roster = routable.map((a) => `- ${a.id}: ${a.name} — ${a.description}`).join('\n');
    const system = [
      `You are the Wizard, the router for ${BRAND.name} operator agents.`,
      'Pick the single best-fit agent for the user message and conversation context.',
      'Reply with ONLY that agent id and nothing else. Options:',
      roster,
    ].join('\n');
    const recentHistory = (history ?? []).slice(-4).map((h) => ({ role: h.role, content: h.content }));
    const messages = [...recentHistory, { role: 'user' as const, content: message }];
    const res = await llmChat({ system, messages });
    const picked = (res.text.trim().split(/\s+/)[0] ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    const found = routable.find((a) => a.id === picked);
    if (found) return found.id;
  } catch (err) {
    // Router LLM call failed or timed out — fall through to keyword scoring
  }

  // Keyword scoring fallback
  const words = message.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  let best: { id: string; score: number } | null = null;
  for (const a of routable) {
    const hay = `${a.name} ${a.description}`.toLowerCase();
    const score = words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) best = { id: a.id, score };
  }
  if (best) return best.id;

  return routable[0]?.id ?? 'data-agent';
}

export async function routeConductorMessage(
  db: DataStore,
  agents: RuntimeAgent[],
  message: string,
  opts: {
    screenContext?: string;
    sessionHistory?: { role: 'user' | 'assistant'; content: string }[];
    deepSearch?: boolean;
    model?: string;
    onEvent?: (event: ChatStepEvent) => void;
    approveActions?: boolean;
  } = {},
): Promise<ConductorResult> {
  const routable = agents.filter((a) => a.id !== 'conductor');
  let targetId: string | undefined;
  let delivered = message;

  const at = message.match(AT_PREFIX);
  if (at) {
    const explicit = matchAgent(routable, at[1]);
    if (explicit) {
      targetId = explicit.id;
      delivered = message.replace(AT_PREFIX, '').trim() || message;
    }
    // unknown @name → fall through to model routing (never throw)
  }

  if (!targetId) opts.onEvent?.({ type: 'status', label: 'Choosing the best agent', at: Date.now() });
  if (!targetId) targetId = await pickAgent(routable, message, opts.sessionHistory);

  opts.onEvent?.({ type: 'route', agentId: targetId, at: Date.now() });
  const result = await chatWithAgent(db, agents, targetId, delivered, { ...opts, widenTools: true });
  return { routedTo: targetId, ...result };
}
