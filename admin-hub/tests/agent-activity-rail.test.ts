import { describe, expect, it } from 'vitest';
import { toolCallToTraceNode } from '@/components/ui/AgentActivityRail';

describe('AgentActivityRail', () => {
  it('formats dashboard tool calls into trace nodes', () => {
    const emailNode = toolCallToTraceNode({
      name: 'send_email',
      args: { to: 'client@example.com', subject: 'Project Proposal' },
      result: { ok: true, messageId: 'msg-123' },
    });
    expect(emailNode.primary).toBe('Send Email');
    expect(emailNode.secondary).toBe('client@example.com');
    expect(emailNode.status).toBe('completed');
  });

  it('accurately identifies and displays errors when an action fails', () => {
    const failedTaskNode = toolCallToTraceNode({
      name: 'schedule_task',
      args: { title: 'Deploy Canary' },
      result: { ok: false, error: 'Database connection timeout' },
    });
    expect(failedTaskNode.primary).toBe('Schedule Task');
    expect(failedTaskNode.status).toBe('failed');
    expect(failedTaskNode.details?.[0]?.text).toContain('Database connection timeout');
    expect(failedTaskNode.details?.[0]?.tone).toBe('error');
  });

  it('formats project creation calls', () => {
    const projectNode = toolCallToTraceNode({
      name: 'create_project',
      args: { name: 'Acme Redesign' },
      result: { ok: true, projectId: 'prj-99' },
    });
    expect(projectNode.primary).toBe('Create Project');
    expect(projectNode.secondary).toBe('Acme Redesign');
    expect(projectNode.status).toBe('completed');
  });
});
