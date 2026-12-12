import { beforeEach, describe, expect, test, vi } from 'vitest';

const checked = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn());
const sendLead = vi.hoisted(() => vi.fn());

vi.mock('@/lib/tedora-leads', async () => {
  const actual = await vi.importActual<typeof import('@/lib/tedora-leads')>('@/lib/tedora-leads');
  return { ...actual, fetchTedoraLeadsChecked: checked, updateTedoraLead: update, sendEmailToLead: sendLead };
});

import { prospectAndClientTools, filterProspects, prospectStats } from '@/lib/agents/dashboard-tools';

const lead = (i: number, status = 'new', email = `p${i}@acme${i}.co`) => ({
  id: `id-${i}`, client_name: `Person ${i}`, client_email: email, company_name: `Acme ${i}`, phone: i % 2 ? '+2547' : null,
  address: null, latitude: null, longitude: null, goals: null, problem_statement: 'Slow follow-up', budget_range: null,
  timeline: null, status, scheduled_call: null, proposal_sent: false,
  created_at: `2026-12-0${(i % 9) + 1}T00:00:00Z`, updated_at: '',
});
const tool = (name: string) => prospectAndClientTools().find((t) => t.name === name)!;

beforeEach(() => {
  vi.clearAllMocks();
  checked.mockResolvedValue({ leads: [lead(1), lead(2, 'contacted'), lead(3, 'Contacted')] });
  update.mockResolvedValue(true);
  sendLead.mockResolvedValue({ ok: true, mode: 'gmail' });
});

describe('prospect counts and listing', () => {
  test('getProspectStats gives exact totals by normalised status', async () => {
    const out = (await tool('getProspectStats').execute({})) as ReturnType<typeof prospectStats>;
    expect(out.total).toBe(3);
    expect(out.byStatus).toEqual({ new: 1, contacted: 2 });
    expect(out.withEmail).toBe(3);
  });

  test('listProspects returns the exact total, compact rows and paging, not the whole table', async () => {
    checked.mockResolvedValue({ leads: Array.from({ length: 60 }, (_, i) => lead(i + 1)) });
    const out = (await tool('listProspects').execute({ limit: 10 })) as { total: number; returned: number; hasMore: boolean; items: Record<string, unknown>[] };
    expect(out.total).toBe(60);
    expect(out.returned).toBe(10);
    expect(out.hasMore).toBe(true);
    expect(Object.keys(out.items[0])).not.toContain('latitude');
  });

  test('an unreachable database is an error, never "0 prospects"', async () => {
    checked.mockResolvedValue({ leads: [], error: 'No Supabase connection is configured' });
    for (const n of ['getProspectStats', 'listProspects']) {
      const out = (await tool(n).execute({})) as { error?: string; total?: number };
      expect(out.error).toMatch(/Supabase/);
      expect(out.total).toBeUndefined();
    }
  });

  test('filter matches status case-insensitively and searches text', () => {
    const all = [lead(1), lead(2, 'Contacted')] as never[];
    expect(filterProspects(all, 'contacted').length).toBe(1);
    expect(filterProspects(all, undefined, 'acme 1').length).toBe(1);
  });
});

describe('status changes are verified', () => {
  test('unknown lead id is a failure, not a fake success', async () => {
    const out = (await tool('updateProspectStatus').execute({ leadId: 'nope', status: 'contacted' })) as { success: boolean; error: string };
    expect(out.success).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  test('normalises the status and reports previous -> new', async () => {
    const out = (await tool('updateProspectStatus').execute({ leadId: 'id-1', status: 'Proposal Sent' })) as { success: boolean; previous: string; status: string };
    expect(update).toHaveBeenCalledWith('id-1', { status: 'proposal_sent' });
    expect(out).toMatchObject({ success: true, previous: 'new', status: 'proposal_sent' });
  });

  test('rejects a made-up status', async () => {
    const out = (await tool('updateProspectStatus').execute({ leadId: 'id-1', status: 'vibing' })) as { success: boolean };
    expect(out.success).toBe(false);
  });

  test('a database that changes no row is reported as failed', async () => {
    update.mockResolvedValue(false);
    const out = (await tool('updateProspectStatus').execute({ leadId: 'id-1', status: 'contacted' })) as { success: boolean; error: string };
    expect(out.success).toBe(false);
    expect(out.error).toMatch(/no row changed/);
  });

  test('bulk update by fromStatus returns counts', async () => {
    const out = (await tool('updateProspectStatuses').execute({ fromStatus: 'contacted', status: 'waiting_response' })) as { requested: number; updated: number };
    expect(out).toMatchObject({ requested: 2, updated: 2 });
  });
});

describe('bulk email', () => {
  test('sends per-lead, skips unknown ids and leads with no address', async () => {
    checked.mockResolvedValue({ leads: [lead(1), lead(2, 'new', '')] });
    const out = (await tool('sendProspectEmails').execute({
      emails: [
        { leadId: 'id-1', subject: 'Hi', body: 'b' },
        { leadId: 'id-2', subject: 'Hi', body: 'b' },
        { leadId: 'zzz', subject: 'Hi', body: 'b' },
      ],
    })) as { sent: number; failed: number };
    expect(out).toMatchObject({ sent: 1, failed: 2 });
    expect(sendLead).toHaveBeenCalledTimes(1);
    expect(sendLead.mock.calls[0][0].toEmail).toBe('p1@acme1.co');
  });
});

describe('research', () => {
  test('refuses cleanly with no target', async () => {
    const out = (await tool('researchProspect').execute({})) as { error: string };
    expect(out.error).toMatch(/leadId, a website, or a company/);
  });
});

describe('pipeline overview covers every source', () => {
  test('reports each source separately, with errors instead of silent zeros', async () => {
    const { pipelineTools } = await import('@/lib/agents/dashboard-tools');
    const t = pipelineTools().find((x) => x.name === 'getPipelineOverview')!;
    checked.mockResolvedValue({ leads: [lead(1), lead(2, 'contacted')] });
    const out = (await t.execute({})) as { sources: { source: string; count?: number; error?: string }[] };
    const names = out.sources.map((s) => s.source);
    expect(names).toEqual(['leads', 'sprintApplications', 'attio', 'confirmedClients']);
    expect(out.sources[0]).toMatchObject({ source: 'leads', count: 2 });
    expect(out.sources.find((s) => s.source === 'attio')?.error).toMatch(/Attio/);
  });
});

describe('web tools fail honestly', () => {
  test('webSearch without a key says how to configure it; readWebsite refuses non-https', async () => {
    const { webResearchTools } = await import('@/lib/agents/dashboard-tools');
    const tools = webResearchTools();
    const prev = process.env.SERPER_API_KEY;
    delete process.env.SERPER_API_KEY;
    const search = (await tools.find((x) => x.name === 'webSearch')!.execute({ query: 'Essenza Nairobi' })) as { error?: string };
    if (prev) process.env.SERPER_API_KEY = prev;
    expect(search.error).toMatch(/SERPER_API_KEY|configured/);
    const read = (await tools.find((x) => x.name === 'readWebsite')!.execute({ url: 'http://localhost/admin' })) as { error?: string };
    expect(read.error).toMatch(/https/);
  });
});
