import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import type { LlmChatRequest, LlmChatResult, LlmToolSpec } from '@/lib/connectors/llm';
import { runAgentLoop, looksUnfinished } from '@/lib/agents/run-engine';
import { AgentPolicySchema, classifyTool, DEFAULT_POLICY, policyFor } from '@/lib/agents/policy';

const tool = (name: string, run: (a: Record<string, unknown>) => unknown = () => ({ ok: true }), params: z.ZodTypeAny = z.object({})): LlmToolSpec => ({
  name,
  description: name,
  parameters: params,
  execute: async (a) => run(a),
});

/** Scripted model: each entry is one pass; it may call tools through the wrapped specs. */
function scripted(passes: Array<(req: LlmChatRequest) => Promise<LlmChatResult> | LlmChatResult>) {
  let i = 0;
  const seen: LlmChatRequest[] = [];
  return {
    seen,
    llm: async (req: LlmChatRequest) => {
      seen.push(req);
      const step = passes[Math.min(i++, passes.length - 1)];
      return step(req);
    },
  };
}
const callTool = async (req: LlmChatRequest, name: string, args: Record<string, unknown> = {}) => {
  const spec = req.tools!.find((t) => t.name === name)!;
  const result = await spec.execute(args);
  return { name, args, result };
};

const base = { system: 'sys', messages: [{ role: 'user' as const, content: 'check prospects' }], policy: DEFAULT_POLICY };

describe('looksUnfinished', () => {
  test('flags announcements and empty replies, not real answers', () => {
    expect(looksUnfinished('')).toBe(true);
    expect(looksUnfinished("Let me check what tools and connections are available to pull your prospect list.")).toBe(true);
    expect(looksUnfinished('Here is what I found:')).toBe(true);
    expect(looksUnfinished('You have 12 prospects: 4 new, 8 contacted.')).toBe(false);
  });
});

describe('runAgentLoop', () => {
  test('the screenshot case: announces an action and stops -> the loop makes it act', async () => {
    const m = scripted([
      () => ({ text: 'Let me check your prospects.', toolCalls: [] }),
      async (req) => {
        const c = await callTool(req, 'listProspects');
        return { text: 'You have 3 prospects.', toolCalls: [c] };
      },
    ]);
    const events: string[] = [];
    const out = await runAgentLoop({ ...base, tools: [tool('listProspects', () => [1, 2, 3])], llm: m.llm, onEvent: (e) => events.push(e.type) });
    expect(out.run.status).toBe('completed');
    expect(out.run.passes).toBe(2);
    expect(out.toolCalls.map((c) => c.name)).toEqual(['listProspects']);
    expect(out.text).toBe('You have 3 prospects.');
    expect(events).toContain('pass');
    expect(JSON.stringify(m.seen[1].messages)).toContain('SYSTEM CHECK');
  });

  test('never ends on an empty reply and says so when it could not finish', async () => {
    const m = scripted([() => ({ text: '', toolCalls: [] })]);
    const out = await runAgentLoop({ ...base, policy: { ...DEFAULT_POLICY, maxPasses: 3 }, tools: [tool('listProspects')], llm: m.llm });
    expect(out.run.status).toBe('incomplete');
    expect(out.run.passes).toBe(3);
    expect(out.text).toMatch(/did not finish/i);
  });

  test('finishTask ends the run with its status and summary', async () => {
    const m = scripted([
      async (req) => {
        const a = await callTool(req, 'listProspects');
        const f = await callTool(req, 'finishTask', { status: 'blocked', summary: 'CRM key missing' });
        return { text: '', toolCalls: [a, f] };
      },
    ]);
    const out = await runAgentLoop({ ...base, tools: [tool('listProspects')], llm: m.llm });
    expect(out.run.status).toBe('blocked');
    expect(out.text).toBe('CRM key missing');
    expect(out.toolCalls.map((c) => c.name)).toEqual(['listProspects']);
  });

  test('a plain answer with no announced action completes in one pass', async () => {
    const m = scripted([() => ({ text: 'Hello, how can I help?', toolCalls: [] })]);
    const out = await runAgentLoop({ ...base, tools: [tool('listProspects')], llm: m.llm });
    expect(out.run).toMatchObject({ status: 'completed', passes: 1 });
  });

  test('no tools: a single pass, no contract, no nudging', async () => {
    const m = scripted([() => ({ text: 'Let me think.', toolCalls: [] })]);
    const out = await runAgentLoop({ ...base, tools: [], llm: m.llm });
    expect(out.run.passes).toBe(1);
    expect(m.seen[0].tools).toEqual([]);
    expect(m.seen[0].system).not.toContain('RUN CONTRACT');
  });

  test('an external action stops for approval, and runs once approved', async () => {
    let sent = 0;
    const send = tool('sendEmail', () => ((sent += 1), { sent: true }), z.object({ to: z.string() }));
    const m = scripted([
      async (req) => ({ text: 'Sending.', toolCalls: [await callTool(req, 'sendEmail', { to: 'a@b.co' })] }),
    ]);
    const first = await runAgentLoop({ ...base, tools: [send], llm: m.llm });
    expect(first.run.status).toBe('needs_approval');
    expect(first.run.pendingApproval?.tool).toBe('sendEmail');
    expect(sent).toBe(0);
    expect(first.text).toMatch(/Approve/);

    const m2 = scripted([
      async (req) => ({ text: 'Sent to a@b.co.', toolCalls: [await callTool(req, 'sendEmail', { to: 'a@b.co' })] }),
    ]);
    const second = await runAgentLoop({ ...base, tools: [send], llm: m2.llm, approved: true });
    expect(sent).toBe(1);
    expect(second.run.status).toBe('completed');
  });

  test('invalid arguments come back as an error and the tool never runs', async () => {
    let ran = 0;
    const t = tool('createTask', () => (ran++, {}), z.object({ title: z.string().min(1) }));
    const m = scripted([
      async (req) => {
        const c = await callTool(req, 'createTask', { title: 5 });
        return { text: 'Tried.', toolCalls: [c] };
      },
    ]);
    const out = await runAgentLoop({ ...base, tools: [t], llm: m.llm });
    expect(ran).toBe(0);
    expect(String((out.toolCalls[0].result as { error: string }).error)).toMatch(/Invalid arguments/);
  });

  test('a read-only policy blocks write tools and reports them', async () => {
    let ran = 0;
    const m = scripted([
      async (req) => ({ text: 'Done.', toolCalls: [await callTool(req, 'addProspect', {})] }),
    ]);
    const out = await runAgentLoop({ ...base, policy: { ...DEFAULT_POLICY, allowClasses: ['read'] }, tools: [tool('addProspect', () => (ran++, {}))], llm: m.llm });
    expect(ran).toBe(0);
    expect(out.run.blockedActions[0].tool).toBe('addProspect');
  });

  test('the tool-call cap stops a runaway run', async () => {
    const m = scripted([
      async (req) => {
        const calls = [];
        for (let i = 0; i < 5; i++) calls.push(await callTool(req, 'listProspects'));
        return { text: 'Let me keep going.', toolCalls: calls };
      },
    ]);
    const out = await runAgentLoop({ ...base, policy: { ...DEFAULT_POLICY, maxToolCalls: 2 }, tools: [tool('listProspects')], llm: m.llm });
    expect(out.run.toolCalls).toBe(2);
    expect(out.run.blockedActions.length).toBeGreaterThan(0);
  });
});

describe('finishTask is not a way out', () => {
  test('a bare "completed" with no work is refused and the run keeps going', async () => {
    const m = scripted([
      async (req) => {
        const f = await callTool(req, 'finishTask', { status: 'completed', summary: 'done' });
        return { text: '', toolCalls: [f] };
      },
      async (req) => {
        const c = await callTool(req, 'listProspects');
        const f = await callTool(req, 'finishTask', { status: 'completed', summary: 'Counted 3.' });
        return { text: 'You have 3.', toolCalls: [c, f] };
      },
    ]);
    const out = await runAgentLoop({ ...base, tools: [tool('listProspects', () => [1, 2, 3])], llm: m.llm });
    expect(out.run.passes).toBe(2);
    expect(out.run.status).toBe('completed');
    expect(out.text).toBe('You have 3.');
  });
});

describe('policy', () => {
  test('classes and schema', () => {
    expect(classifyTool('listProspects')).toBe('read');
    expect(classifyTool('sendProspectEmail')).toBe('external');
    expect(classifyTool('createTask')).toBe('write');
    expect(classifyTool('deleteProject')).toBe('destructive');
    expect(() => AgentPolicySchema.parse({ ...DEFAULT_POLICY, maxPasses: 99 })).toThrow();
    expect(policyFor('crm-pulse').allowClasses).toContain('write');
  });
});
