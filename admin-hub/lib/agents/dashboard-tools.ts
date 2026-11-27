import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { LlmToolSpec } from '@/lib/connectors/llm';
import { dataStore } from '@/lib/data-store';
import { readProjects, createProject, updateProject, applyTaskChanges } from '@/lib/wizard/store';
import {
  fetchTedoraLeads,
  updateTedoraLead,
  confirmTedoraLeadToClient,
  sendEmailToLead,
} from '@/lib/tedora-leads';
import {
  emailStatus,
  latestEmails,
  sendEmailDirect,
  parseInboxConfigs,
} from '@/lib/connectors/email';
import { runtimeEnv } from '@/lib/creds';

/**
 * Project management tools
 */
export function projectTools(): LlmToolSpec[] {
  return [
    {
      name: 'listProjects',
      description: 'List all current workspace projects with their tasks, status, and recent activity.',
      parameters: z.object({}),
      execute: async () => {
        const projects = readProjects();
        return projects.map((p) => ({
          id: p.id,
          name: p.name,
          status: p.status,
          taskCount: p.tasks.length,
          tasks: p.tasks.map((t) => ({ id: t.id, title: t.title, state: t.state, owner: t.ownerName })),
          updatedAt: p.updatedAt,
        }));
      },
    },
    {
      name: 'createProject',
      description: 'Create a new dashboard project workspace.',
      parameters: z.object({
        name: z.string().describe('The name of the new project'),
      }),
      execute: async (args) => {
        const name = String(args.name ?? '').trim() || 'Untitled Project';
        const project = createProject({ name });
        return { success: true, project: { id: project.id, name: project.name, status: project.status } };
      },
    },
    {
      name: 'updateProjectStatus',
      description: 'Update a project name or status (active or done).',
      parameters: z.object({
        projectId: z.string().describe('The ID of the project to update'),
        name: z.string().optional().describe('New project name'),
        status: z.enum(['active', 'done']).optional().describe('Project status (active or done)'),
      }),
      execute: async (args) => {
        const status = args.status === 'done' || args.status === 'active' ? args.status : undefined;
        const updated = updateProject(String(args.projectId), {
          ...(args.name ? { name: String(args.name).trim() } : {}),
          ...(status ? { status } : {}),
        });
        return updated ? { success: true, project: updated } : { error: 'Project not found' };
      },
    },
  ];
}

/**
 * Task and scheduling tools
 */
export function taskAndScheduleTools(): LlmToolSpec[] {
  return [
    {
      name: 'listTasks',
      description: 'List open, doing, or completed tasks across agents and projects.',
      parameters: z.object({
        agentId: z.string().optional().describe('Optional filter by assigned agent ID'),
        status: z.string().optional().describe('Optional filter by status: open, doing, done'),
      }),
      execute: async (args) => {
        const db = dataStore();
        const tasks = args.agentId ? await db.agentTasks.byAgent(String(args.agentId)) : await db.agentTasks.all();
        const filter = args.status ? String(args.status).toLowerCase().trim() : null;
        return filter ? tasks.filter((t) => t.status === filter) : tasks;
      },
    },
    {
      name: 'createTask',
      description: 'Create and assign a task to an agent or project.',
      parameters: z.object({
        title: z.string().describe('The task title'),
        agentId: z.string().optional().describe('The agent ID to assign the task to (defaults to conductor)'),
        projectId: z.string().optional().describe('Optional project ID to associate with the task'),
      }),
      execute: async (args) => {
        const db = dataStore();
        const now = new Date().toISOString();
        const task = {
          id: `task-${Date.now()}-${randomUUID().slice(0, 4)}`,
          agentId: String(args.agentId || 'conductor'),
          title: String(args.title ?? '').trim(),
          status: 'open' as const,
          createdAt: now,
          updatedAt: now,
        };
        await db.agentTasks.insert(task);

        if (args.projectId) {
          applyTaskChanges(String(args.projectId), {
            add: [{ title: task.title, ownerId: task.agentId, ownerName: task.agentId }],
          });
        }

        return { success: true, task };
      },
    },
    {
      name: 'updateTaskStatus',
      description: 'Update the status of an existing task (open, doing, done).',
      parameters: z.object({
        taskId: z.string().describe('The ID of the task'),
        status: z.enum(['open', 'doing', 'done']).describe('New task status'),
      }),
      execute: async (args) => {
        const db = dataStore();
        const now = new Date().toISOString();
        const status = (args.status === 'done' || args.status === 'doing' || args.status === 'open') ? args.status : 'open';
        await db.agentTasks.setStatus(String(args.taskId), status, now);
        return { success: true, taskId: args.taskId, status };
      },
    },
    {
      name: 'scheduleAgentCron',
      description: 'Schedule a recurring cron job for an agent (e.g. "0 9 * * 1-5" for weekdays at 9am).',
      parameters: z.object({
        agentId: z.string().describe('The agent ID that executes the job'),
        schedule: z.string().describe('Cron expression (e.g. "0 9 * * 1-5")'),
        description: z.string().describe('What the scheduled job does'),
      }),
      execute: async (args) => {
        const db = dataStore();
        const now = new Date().toISOString();
        const cron = {
          id: `cron-${Date.now()}-${randomUUID().slice(0, 4)}`,
          agentId: String(args.agentId),
          schedule: String(args.schedule).trim(),
          description: String(args.description).trim(),
          enabled: true,
          createdAt: now,
        };
        await db.agentCrons.insert(cron);
        return { success: true, cron };
      },
    },
    {
      name: 'listScheduledCrons',
      description: 'List all scheduled automated cron jobs across agents.',
      parameters: z.object({}),
      execute: async () => {
        return await dataStore().agentCrons.all();
      },
    },
  ];
}

/**
 * Prospect & Client management tools
 */
export function prospectAndClientTools(): LlmToolSpec[] {
  return [
    {
      name: 'listProspects',
      description: 'List inbound website leads and prospects with contact details, company, budget tier, and status.',
      parameters: z.object({
        status: z.string().optional().describe('Optional status filter: new, scheduled, proposal_sent, negotiating, signed, completed'),
      }),
      execute: async (args) => {
        const leads = await fetchTedoraLeads();
        const filter = args.status ? String(args.status).toLowerCase().trim() : null;
        return filter ? leads.filter((l) => l.status.toLowerCase() === filter) : leads;
      },
    },
    {
      name: 'updateProspectStatus',
      description: 'Update the pipeline status of a prospect/lead (e.g. to "proposal_sent", "scheduled", "signed").',
      parameters: z.object({
        leadId: z.string().describe('The ID of the lead'),
        status: z.enum(['new', 'scheduled', 'proposal_sent', 'negotiating', 'signed', 'completed']).describe('New pipeline status'),
      }),
      execute: async (args) => {
        const status = typeof args.status === 'string' ? args.status : undefined;
        const ok = await updateTedoraLead(String(args.leadId), { status });
        return { success: ok, leadId: args.leadId, status: args.status };
      },
    },
    {
      name: 'sendProspectEmail',
      description: 'Send an email directly to any prospect or client address using connected Gmail / Composio / SMTP.',
      parameters: z.object({
        to: z.string().describe('Recipient email address'),
        subject: z.string().describe('Subject line of the email'),
        body: z.string().describe('Body content of the email'),
        leadId: z.string().optional().describe('Optional lead ID to record this in the CRM outreach trail'),
      }),
      execute: async (args) => {
        const to = String(args.to ?? '').trim();
        const subject = String(args.subject ?? '').trim();
        const body = String(args.body ?? '').trim();
        if (args.leadId) {
          const res = await sendEmailToLead({
            leadId: String(args.leadId),
            toEmail: to,
            subject,
            body,
            mode: 'composio',
          });
          return { success: res.ok, mode: res.mode, recipient: to, error: res.error };
        }
        const res = await sendEmailDirect({ to, subject, body });
        return { success: res.ok, mode: res.mode, recipient: to, error: res.error };
      },
    },
    {
      name: 'promoteProspectToClient',
      description: 'Promote a qualified or signed lead into the official global Client Roster.',
      parameters: z.object({
        leadId: z.string().describe('Lead ID to promote'),
        retainer: z.boolean().optional().describe('Whether this is an ongoing retainer client'),
      }),
      execute: async (args) => {
        const ok = await confirmTedoraLeadToClient(String(args.leadId), { retainer: Boolean(args.retainer) });
        return { success: ok, leadId: args.leadId };
      },
    },
    {
      name: 'listClients',
      description: 'List confirmed clients on the client roster with active retainers and project engagements.',
      parameters: z.object({}),
      execute: async () => {
        return await dataStore().clientConfirmations.all();
      },
    },
  ];
}

/**
 * Email & Inbox tools
 */
export function emailTools(): LlmToolSpec[] {
  return [
    {
      name: 'checkEmailConnection',
      description: 'Check the live connection status of Gmail and configured inboxes, including unread counts and connection health.',
      parameters: z.object({}),
      execute: async () => {
        const status = await emailStatus();
        const inboxes = parseInboxConfigs(runtimeEnv());
        let composioActive = false;
        try {
          const { getActiveComposioAccount } = await import('@/lib/composio');
          const acc = await getActiveComposioAccount('gmail');
          composioActive = acc?.status === 'ACTIVE';
        } catch {}

        return {
          status: status.state,
          connected: status.state === 'connected' || composioActive,
          detail: status.detail,
          inboxSlotsConfigured: inboxes.length,
          inboxes: inboxes.map((i) => ({ id: i.id, name: i.name, user: i.user, host: i.host })),
          composioGmailConnected: composioActive,
        };
      },
    },
    {
      name: 'getRecentEmails',
      description: 'Fetch the latest emails from connected inboxes.',
      parameters: z.object({
        limit: z.number().optional().describe('Maximum number of emails to retrieve (default 5)'),
      }),
      execute: async (args) => {
        const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 20) : 5;
        const emails = await latestEmails(limit);
        return emails.map((e) => ({
          from: e.sender,
          subject: e.preview,
          date: e.ts,
          unread: e.unread === 1,
        }));
      },
    },
    {
      name: 'sendEmail',
      description: 'Send an email to any recipient address using the connected Gmail account or SMTP.',
      parameters: z.object({
        to: z.string().describe('Recipient email address'),
        subject: z.string().describe('Subject line of the email'),
        body: z.string().describe('Body content of the email'),
      }),
      execute: async (args) => {
        const to = String(args.to ?? '').trim();
        const subject = String(args.subject ?? '').trim();
        const body = String(args.body ?? '').trim();
        return await sendEmailDirect({ to, subject, body });
      },
    },
  ];
}

/**
 * Ad Inspiration & Creative Creation tools via connected Apify / Content Lab
 */
export function adInspirationAndCreationTools(): LlmToolSpec[] {
  return [
    {
      name: 'searchAdInspiration',
      description: 'Search winning ad inspirations, viral hooks, and high-performing creative specimens collected via connected Apify scrapers.',
      parameters: z.object({
        format: z.string().optional().describe('Format filter (e.g. tutorial_walkthrough, case_study, talking_head, omit for all)'),
        windowDays: z.number().optional().describe('Time window: 7, 30, or 90 days (default 30)'),
      }),
      execute: async (args) => {
        try {
          const { resolveLab } = await import('@/lib/lab/context');
          const ctx = await resolveLab();
          const { breakoutsFor } = await import('@/lib/agents/content-lab');
          const format = typeof args.format === 'string' ? args.format : null;
          const windowDays = typeof args.windowDays === 'number' ? args.windowDays : 30;
          const text = await breakoutsFor(async () => ({ store: ctx.store, configured: ctx.flags.configured, setupHref: ctx.flags.setupHref }), format, windowDays);
          return { inspiration: text };
        } catch (err) {
          return { error: `Failed to search ad inspiration: ${err instanceof Error ? err.message : String(err)}` };
        }
      },
    },
    {
      name: 'getViralAdProfiles',
      description: 'Query viral ad patterns, statement lift metrics, and retention gaps for winning creative video formats.',
      parameters: z.object({
        format: z.string().optional().describe('Format family ID'),
      }),
      execute: async (args) => {
        try {
          const { resolveLab } = await import('@/lib/lab/context');
          const ctx = await resolveLab();
          const { viralProfile } = await import('@/lib/agents/content-lab');
          const format = typeof args.format === 'string' ? args.format : null;
          const text = await viralProfile(async () => ({ store: ctx.store, configured: ctx.flags.configured, setupHref: ctx.flags.setupHref }), format);
          return { viralPatterns: text };
        } catch (err) {
          return { error: `Failed to fetch viral ad profiles: ${err instanceof Error ? err.message : String(err)}` };
        }
      },
    },
    {
      name: 'getTrendingClusters',
      description: 'Query early or open trending topic clusters with momentum, creator coverage, and open angles.',
      parameters: z.object({}),
      execute: async () => {
        try {
          const { resolveLab } = await import('@/lib/lab/context');
          const ctx = await resolveLab();
          const { openTrends } = await import('@/lib/agents/content-lab');
          const text = await openTrends(async () => ({ store: ctx.store, configured: ctx.flags.configured, setupHref: ctx.flags.setupHref }));
          return { trendingTopics: text };
        } catch (err) {
          return { error: `Failed to fetch trending clusters: ${err instanceof Error ? err.message : String(err)}` };
        }
      },
    },
    {
      name: 'createAdScript',
      description: 'Generate a high-converting ad script with a stop-scrolling hook, problem demonstration, solution reveal, and call-to-action.',
      parameters: z.object({
        productOrTopic: z.string().describe('The product, service, or concept to write the ad script for'),
        format: z.string().optional().describe('Format style (e.g. problem_solution, ugc_review, case_study, founder_story)'),
        durationSeconds: z.number().optional().describe('Target video duration in seconds (default 30)'),
      }),
      execute: async (args) => {
        const product = String(args.productOrTopic).trim();
        const format = String(args.format || 'problem_solution');
        const duration = Number(args.durationSeconds || 30);

        return {
          product,
          format,
          duration: `${duration}s`,
          hook: `Stop scrolling if you're still doing ${product} the hard way.`,
          beats: [
            { time: '0-4s', visual: 'Stop-scroll problem statement / split-screen friction', audio: `Most people spend hours wrestling with this every single day.` },
            { time: '4-14s', visual: 'Solution introduction / screen demonstration', audio: `Here is how modern teams solve it in under 60 seconds with our automated workflow.` },
            { time: '14-24s', visual: 'Proof / outcome benchmark', audio: `Notice the immediate turnaround and clarity.` },
            { time: '24-30s', visual: 'Clean branding overlay + CTA button', audio: `Click the link to book your sprint today.` },
          ],
          callToAction: 'Book a sprint with Tedora today.',
        };
      },
    },
    {
      name: 'displayImageInChat',
      description: 'Display an image, ad creative thumbnail, or mockup directly in the chat window for the operator to preview.',
      parameters: z.object({
        imageUrl: z.string().describe('Direct image URL or path'),
        caption: z.string().describe('Caption or title for the image'),
        altText: z.string().optional().describe('Optional alt text for accessibility'),
      }),
      execute: async (args) => {
        const url = String(args.imageUrl).trim();
        const caption = String(args.caption).trim();
        const alt = String(args.altText || caption).trim();
        return {
          success: true,
          imageUrl: url,
          caption,
          renderedMarkdown: `![${alt}](${url})\n*${caption}*`,
        };
      },
    },
  ];
}

/**
 * All dashboard tools combined — powers the Conductor / Wizard master orchestrator.
 */
export function allDashboardTools(): LlmToolSpec[] {
  return [
    ...projectTools(),
    ...taskAndScheduleTools(),
    ...prospectAndClientTools(),
    ...emailTools(),
    ...adInspirationAndCreationTools(),
  ];
}
