import { z } from 'zod';
import type { LlmToolSpec } from '@/lib/connectors/llm';
import { annotateFailure, capToolResult, parseToolArgs, toolFailure } from '@/lib/agents/tool-errors';

/**
 * Agent policy: what a chat run is allowed to do, enforced in code rather than
 * left to the prompt. Every tool is classed (read / write / external /
 * destructive); a policy lists the classes an agent may use, which need the
 * operator's approval, hard caps on calls and time, and denied tool names.
 * Tool arguments are validated against each tool's own zod schema before the
 * tool runs, so a malformed call comes back as an error the model can fix.
 */

export const TOOL_CLASSES = ['read', 'write', 'external', 'destructive'] as const;
export type ToolClass = (typeof TOOL_CLASSES)[number];

export const AgentPolicySchema = z.object({
  allowClasses: z.array(z.enum(TOOL_CLASSES)).min(1),
  /** Classes that only run after the operator approves (the Approve button). */
  requireApproval: z.array(z.enum(TOOL_CLASSES)),
  deniedTools: z.array(z.string()),
  maxPasses: z.number().int().min(1).max(12),
  maxToolCalls: z.number().int().min(1).max(60),
  maxSeconds: z.number().int().min(10).max(600),
});
export type AgentPolicy = z.infer<typeof AgentPolicySchema>;

/** Tools that reach outside the workspace: they email people, start sequences or spend API credit. */
const EXTERNAL_TOOLS = new Set([
  'sendEmail',
  'sendProspectEmail',
  'sendProspectEmails',
  'enrollLeadSequence',
  'runAutonomyCycle',
  'runDailyLeadFinderNow',
]);
const READ_PREFIX = /^(list|get|check|search|read|display|draft|view|find|research)/i;
const DESTRUCTIVE = /^(delete|remove|drop|purge|wipe)/i;

export function classifyTool(name: string): ToolClass {
  if (name === 'finishTask') return 'read';
  if (EXTERNAL_TOOLS.has(name)) return 'external';
  if (DESTRUCTIVE.test(name)) return 'destructive';
  if (READ_PREFIX.test(name) || name === 'deepSearchSocialAndWeb') return 'read';
  return 'write';
}

export const DEFAULT_POLICY: AgentPolicy = {
  allowClasses: ['read', 'write', 'external'],
  requireApproval: ['external', 'destructive'],
  deniedTools: [],
  maxPasses: 5,
  maxToolCalls: 30,
  maxSeconds: 240,
};

/** Agents described as read-only stay read-only, whatever the model asks for. */
const AGENT_POLICIES: Record<string, Partial<AgentPolicy>> = {
  'crm-pulse': { allowClasses: ['read'], maxPasses: 4, maxToolCalls: 12 },
};

export function policyFor(agentId: string, orchestrated = false): AgentPolicy {
  // A Wizard-routed run is the orchestrator acting for the operator.
  const override = orchestrated ? {} : AGENT_POLICIES[agentId] ?? {};
  return AgentPolicySchema.parse({ ...DEFAULT_POLICY, ...override });
}

export type PolicyState = {
  toolCalls: number;
  deadline: number;
  pendingApproval: { tool: string; args: unknown; reason: string } | null;
  blocked: { tool: string; reason: string }[];
};

export type PolicyEvent = { type: 'policy'; tool: string; decision: 'needs_approval' | 'blocked' | 'invalid'; reason: string; at: number };

export function newPolicyState(policy: AgentPolicy): PolicyState {
  return { toolCalls: 0, deadline: Date.now() + policy.maxSeconds * 1000, pendingApproval: null, blocked: [] };
}

/** Wrap tools so the policy and each tool's schema are enforced at execution time. */
export function enforcePolicy(
  tools: LlmToolSpec[],
  policy: AgentPolicy,
  state: PolicyState,
  opts: { approved?: boolean; emit?: (e: PolicyEvent) => void } = {},
): LlmToolSpec[] {
  const note = (tool: string, decision: PolicyEvent['decision'], reason: string) => {
    try {
      opts.emit?.({ type: 'policy', tool, decision, reason, at: Date.now() });
    } catch {
      /* listener errors never break a run */
    }
  };
  return tools.map((t) => ({
    ...t,
    execute: async (rawArgs: Record<string, unknown>) => {
      const cls = classifyTool(t.name);
      const deny = (reason: string) => {
        state.blocked.push({ tool: t.name, reason });
        note(t.name, 'blocked', reason);
        return { blocked: true, error: `Policy: ${reason}`, errorKind: 'permission', retryable: false, hint: 'This is a policy limit, not a fault. Tell the operator what is needed; do not retry.' };
      };
      if (policy.deniedTools.includes(t.name)) return deny(`${t.name} is not permitted for this agent`);
      if (!policy.allowClasses.includes(cls)) return deny(`${t.name} is a ${cls} action and this agent is limited to ${policy.allowClasses.join('/')}`);
      if (state.toolCalls >= policy.maxToolCalls) return deny(`tool-call limit (${policy.maxToolCalls}) reached for this run`);
      if (Date.now() > state.deadline) return deny(`time limit (${policy.maxSeconds}s) reached for this run`);

      const parsed = parseToolArgs(t.parameters, rawArgs ?? {});
      if (!parsed.ok) {
        note(t.name, 'invalid', parsed.message);
        return { ...toolFailure(`Invalid arguments for ${t.name}: ${parsed.message}`), errorKind: 'schema', retryable: true, hint: 'Fix the arguments to the stated shape and call again.' };
      }

      if (policy.requireApproval.includes(cls) && !opts.approved) {
        const reason = `${t.name} is a ${cls} action and needs the operator's approval`;
        state.pendingApproval = { tool: t.name, args: parsed.data, reason };
        note(t.name, 'needs_approval', reason);
        return { blocked: true, needsApproval: true, error: `Approval required: ${reason}. Stop and ask the operator to approve; do not retry.` };
      }

      state.toolCalls += 1;
      try {
        const out = await t.execute(parsed.data as Record<string, unknown>);
        return capToolResult(annotateFailure(out));
      } catch (err) {
        // A throwing tool must not kill the run; hand the model a classified, actionable failure.
        const failure = toolFailure(err);
        if (failure.errorKind === 'auth' || failure.errorKind === 'permission') note(t.name, 'blocked', `${failure.errorKind}: ${failure.error}`);
        return failure;
      }
    },
  }));
}
