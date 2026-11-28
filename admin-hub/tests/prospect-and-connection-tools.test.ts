import { describe, expect, test } from 'vitest';
import { prospectAndClientTools, connectionTools, allDashboardTools } from '@/lib/agents/dashboard-tools';
import { realAgents } from '@/lib/agents/real';
import { systemPromptFor } from '@/lib/agents/chat';

describe('prospect and connection tools', () => {
  test('prospectAndClientTools provides addProspect with minimal contact flexibility', () => {
    const tools = prospectAndClientTools();
    const addTool = tools.find((t) => t.name === 'addProspect');
    expect(addTool).toBeDefined();

    const shape = addTool!.parameters.shape;
    expect(shape.client_email).toBeDefined();
    expect(shape.company_name).toBeDefined();
    expect(shape.client_name.isOptional()).toBe(true);
    expect(shape.phone.isOptional()).toBe(true);
    expect(shape.problem_statement.isOptional()).toBe(true);
    expect(shape.status.isOptional()).toBe(true);
  });

  test('connectionTools provides checkConnections for Apify, Gmail, OpenRouter, etc.', async () => {
    const tools = connectionTools();
    const checkTool = tools.find((t) => t.name === 'checkConnections');
    expect(checkTool).toBeDefined();

    // Test checking all connections
    const allResult = (await checkTool!.execute({})) as any;
    expect(allResult.totalTracked).toBeGreaterThan(0);
    expect(Array.isArray(allResult.connectedTools)).toBe(true);

    // Test checking a specific tool (e.g. apify)
    const apifyResult = (await checkTool!.execute({ tool: 'apify' })) as any;
    expect(apifyResult.name).toBe('Apify');
    expect(apifyResult.category).toBeDefined();
  }, 15000);

  test('allDashboardTools contains both addProspect and checkConnections', () => {
    const tools = allDashboardTools();
    const names = tools.map((t) => t.name);
    expect(names).toContain('addProspect');
    expect(names).toContain('checkConnections');
    expect(names).toContain('listProspects');
    expect(names).toContain('updateProspectStatus');
    expect(names).toContain('sendProspectEmail');
  });

  test('sales-agent and gmail-worker expose connectionTools and prospect tools', () => {
    const salesAgent = realAgents.find((a) => a.id === 'sales-agent');
    expect(salesAgent).toBeDefined();
    const salesToolNames = salesAgent!.chatTools!().map((t) => t.name);
    expect(salesToolNames).toContain('addProspect');
    expect(salesToolNames).toContain('checkConnections');

    const gmailWorker = realAgents.find((a) => a.id === 'gmail-worker');
    expect(gmailWorker).toBeDefined();
    const gmailToolNames = gmailWorker!.chatTools!().map((t) => t.name);
    expect(gmailToolNames).toContain('checkConnections');
    expect(gmailToolNames).toContain('sendEmail');
  });

  test('system prompt includes strict anti-placeholder and operator identity instructions', () => {
    const salesAgent = realAgents.find((a) => a.id === 'sales-agent')!;
    const prompt = systemPromptFor(salesAgent);

    expect(prompt).toContain('Lincoln Paul');
    expect(prompt).toContain('NO RAW PLACEHOLDERS');
    expect(prompt).toContain('[YOUR NAME]');
    expect(prompt).toContain('ASK WHEN UNSURE');
    expect(prompt).toContain('checkConnections');
    expect(prompt).toContain('ADDING PROSPECTS');
  });
});
