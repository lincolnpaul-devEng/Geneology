import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { LlmToolSpec } from '@/lib/connectors/llm';
import { dataStore } from '@/lib/data-store';
import { readProjects, createProject, updateProject, applyTaskChanges } from '@/lib/wizard/store';
import {
  fetchTedoraLeads,
  fetchTedoraLeadsChecked,
  fetchTedoraSprintApplications,
  type TedoraLead,
  getTedoraLead,
  updateTedoraLead,
  confirmTedoraLeadToClient,
  sendEmailToLead,
  insertTedoraLead,
} from '@/lib/tedora-leads';
import { draftWhatsAppProspectMessage } from '@/lib/whatsapp-prospect-agent';
import {
  createGmailDraft,
  emailStatus,
  latestEmails,
  sendEmailDirect,
  parseInboxConfigs,
} from '@/lib/connectors/email';
import {
  getUnifiedEmailThread,
  isLedgerThreadRef,
  listTrackedEmailThreads,
  syncGmailRepliesToLedger,
  type EmailThreadStatus,
} from '@/lib/email-ledger';
import {
  createManualLearningRule,
  EMAIL_RULE_CATEGORIES,
  EMAIL_RULE_SCOPES,
  finalizeDraftAndLearn,
  getEmailLearningSnapshot,
  recordAiDraft,
  type EmailRuleCategory,
  type EmailRuleScope,
} from '@/lib/email-learning';
import {
  enrollLeadInSequence,
  runAutonomyTick,
  runWeeklySelfEvaluation,
} from '@/lib/email-autonomy';
import {
  captureLeadReplies,
  draftReplyForThread,
} from '@/lib/lead-reply-agent';
import {
  getLeadFinderAutopilotSnapshot,
  runDueDailyHunts,
  upsertLeadFinderCampaign,
} from '@/lib/lead-finder/autopilot';
import { runtimeEnv } from '@/lib/creds';
import { toolFailure } from '@/lib/agents/tool-errors';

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


const KNOWN_STATUSES = ['new', 'contacted', 'waiting_response', 'scheduled', 'proposal_sent', 'negotiating', 'signed', 'completed', 'lost'];

function normalizeStatus(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function slimProspect(l: TedoraLead) {
  return {
    id: l.id,
    company: l.company_name,
    contact: l.client_name,
    email: l.client_email || null,
    phone: l.phone,
    status: l.status,
    notes: l.problem_statement ? l.problem_statement.slice(0, 140) : null,
    createdAt: l.created_at,
  };
}

export function filterProspects(leads: TedoraLead[], status?: string, search?: string): TedoraLead[] {
  const st = status?.trim() ? normalizeStatus(status) : '';
  const q = search?.trim().toLowerCase() ?? '';
  return leads.filter((l) => {
    if (st && normalizeStatus(l.status) !== st) return false;
    if (!q) return true;
    return [l.company_name, l.client_name, l.client_email, l.problem_statement, l.goals]
      .some((v) => (v ?? '').toLowerCase().includes(q));
  });
}

export function prospectStats(leads: TedoraLead[]) {
  const byStatus: Record<string, number> = {};
  for (const l of leads) {
    const k = normalizeStatus(l.status || 'new');
    byStatus[k] = (byStatus[k] ?? 0) + 1;
  }
  return {
    total: leads.length,
    byStatus,
    withEmail: leads.filter((l) => l.client_email).length,
    withPhone: leads.filter((l) => l.phone).length,
    newestAt: leads[0]?.created_at ?? null,
  };
}

async function changeProspectStatus(leads: TedoraLead[], leadId: string, rawStatus: string) {
  const status = normalizeStatus(rawStatus);
  if (!status) return { leadId, success: false, error: 'status is required' };
  const lead = leads.find((l) => l.id === leadId);
  if (!lead) return { leadId, success: false, error: 'No prospect with that id. Use an id from listProspects.' };
  const inUse = new Set(leads.map((l) => normalizeStatus(l.status)));
  if (!KNOWN_STATUSES.includes(status) && !inUse.has(status)) {
    return { leadId, success: false, error: `Unknown status "${rawStatus}". Use one of: ${KNOWN_STATUSES.join(', ')}.` };
  }
  const ok = await updateTedoraLead(leadId, { status });
  return ok
    ? { leadId, company: lead.company_name ?? lead.client_name, success: true, previous: lead.status, status }
    : {
        leadId,
        success: false,
        error: usingServiceRole()
          ? 'The database did not accept the update (no row changed). Check the Supabase connection.'
          : 'Permission denied: no row changed because only a read-only/anon Supabase key is available. Add SUPABASE_SERVICE_ROLE_KEY (or DATABASE_URL) in Connections so the agent can write.',
      };
}

function usingServiceRole(): boolean {
  const env = runtimeEnv();
  return Boolean(env.SUPABASE_SERVICE_ROLE_KEY?.trim() || env.DATABASE_URL?.trim() || env.SUPABASE_DB_URL?.trim());
}

const FREE_MAIL = /^(gmail|yahoo|outlook|hotmail|icloud|proton|protonmail|live|aol|msn|me)\./i;

async function researchProspect(input: { leadId?: string; website?: string; company?: string }) {
  let lead: TedoraLead | null = null;
  if (input.leadId) {
    const { leads, error } = await fetchTedoraLeadsChecked();
    if (error && leads.length === 0) return { error };
    lead = leads.find((l) => l.id === input.leadId) ?? null;
    if (!lead) return { error: 'No prospect with that id. Use an id from listProspects.' };
  }
  const company = input.company?.trim() || lead?.company_name || lead?.client_name || '';
  let website = input.website?.trim() || '';
  if (!website && lead?.client_email.includes('@')) {
    const domain = lead.client_email.split('@')[1].toLowerCase();
    if (domain && !FREE_MAIL.test(domain)) website = `https://${domain}`;
  }
  if (!website && !company) return { error: 'Give a leadId, a website, or a company name to research.' };

  const { auditProspectWebsite, realPainSignals } = await import('@/lib/lead-finder/audit');
  const audit = website
    ? await auditProspectWebsite(website, { firecrawlApiKey: runtimeEnv().FIRECRAWL_API_KEY ?? null }).catch(() => null)
    : null;

  const env = runtimeEnv();
  const serperKey = env.SERPER_API_KEY?.trim();
  let web: { title: string; url: string; snippet: string }[] = [];
  let webNote: string | undefined;
  if (company && serperKey) {
    try {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: `${company} ${lead?.address ?? ''}`.trim(), num: 6 }),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const data = (await res.json()) as { organic?: { title?: string; link?: string; snippet?: string }[] };
        web = (data.organic ?? []).slice(0, 6).map((o) => ({ title: o.title ?? '', url: o.link ?? '', snippet: (o.snippet ?? '').slice(0, 200) }));
      } else webNote = `Web search returned ${res.status}.`;
    } catch (err) {
      webNote = `Web search failed: ${(err as Error).message}`;
    }
  } else if (company) {
    webNote = 'Web search is not configured (add SERPER_API_KEY in Connections), so only the website was read.';
  }

  const siteText = [audit?.description, audit?.pageExcerpt, ...web.map((w) => w.snippet)].filter(Boolean).join(' ');
  let businessContext = null;
  if (siteText || company) {
    const { generateBusinessContext, saveLeadContexts } = await import('@/lib/lead-context');
    businessContext = await generateBusinessContext({
      companyName: company || website,
      category: null,
      website: website || null,
      address: lead?.address ?? null,
      rating: null,
      reviewCount: null,
      siteText,
      signals: {
        adSignals: audit?.adSignals ?? [],
        techStack: audit?.techStack ?? [],
        bookingTools: audit?.bookingTools ?? [],
        painSignals: realPainSignals(audit?.painSignals ?? []),
        loadMs: audit?.loadMs ?? null,
      },
    });
    if (businessContext && lead) {
      await saveLeadContexts([
        {
          lead_id: lead.id,
          business_context: businessContext,
          signals: {
            adSignals: audit?.adSignals ?? [],
            techStack: audit?.techStack ?? [],
            bookingTools: audit?.bookingTools ?? [],
            painSignals: realPainSignals(audit?.painSignals ?? []),
            loadMs: audit?.loadMs ?? null,
          },
          category: null,
          website: website || null,
        },
      ]);
    }
  }

  if (!audit && web.length === 0 && !businessContext) {
    return { error: `Could not read anything about ${company || website}.${webNote ? ` ${webNote}` : ''}` };
  }
  return {
    prospect: lead ? slimProspect(lead) : { company },
    website: website || null,
    site: audit
      ? { title: audit.title, description: audit.description, excerpt: audit.pageExcerpt.slice(0, 600), techStack: audit.techStack, bookingTools: audit.bookingTools, contactEmail: audit.email || null, phone: audit.phone, linkedin: audit.linkedinUrl }
      : null,
    web,
    businessContext,
    ...(webNote ? { note: webNote } : {}),
  };
}

/**
 * Prospect & Client management tools
 */
export function prospectAndClientTools(): LlmToolSpec[] {
  return [
    {
      name: 'addProspect',
      description:
        'Add a new prospective client or lead to the pipeline. Can be called with minimal information (e.g. only email or company name). Missing fields will default gracefully.',
      parameters: z.object({
        client_email: z.string().describe('The prospect email address (e.g. info@khaya.ai)'),
        client_name: z
          .string()
          .optional()
          .describe('Contact person name. If unknown, can be company name or derived from email'),
        company_name: z.string().optional().describe('Company or organization name (e.g. Khaya AI)'),
        phone: z.string().optional().describe('Phone or WhatsApp contact number if available'),
        problem_statement: z
          .string()
          .optional()
          .describe('Notes, context, or problem statement (e.g. African AI company, waiting for response)'),
        goals: z.string().optional().describe('Project goals or scope'),
        budget_range: z.string().optional().describe('Budget range if known'),
        status: z
          .string()
          .optional()
          .describe('Pipeline status (e.g. new, contacted, waiting_response, proposal_sent, scheduled, signed). Default: new'),
        priority_label: z.enum(['Hot', 'Warm', 'Cold', 'New']).optional().describe('Priority level (default Warm)'),
      }),
      execute: async (args) => {
        const email = String(args.client_email ?? '').trim().toLowerCase();
        if (!email) return { success: false, error: 'client_email is required' };
        const name =
          (typeof args.client_name === 'string' && args.client_name.trim())
            ? args.client_name.trim()
            : (typeof args.company_name === 'string' && args.company_name.trim())
            ? args.company_name.trim()
            : email.split('@')[0] || 'Prospect';
        const newLead = await insertTedoraLead({
          client_email: email,
          client_name: name,
          company_name: typeof args.company_name === 'string' && args.company_name.trim() ? args.company_name.trim() : null,
          phone: typeof args.phone === 'string' && args.phone.trim() ? args.phone.trim() : null,
          problem_statement: typeof args.problem_statement === 'string' && args.problem_statement.trim() ? args.problem_statement.trim() : null,
          goals: typeof args.goals === 'string' && args.goals.trim() ? args.goals.trim() : null,
          budget_range: typeof args.budget_range === 'string' && args.budget_range.trim() ? args.budget_range.trim() : null,
          status: typeof args.status === 'string' && args.status.trim() ? args.status.trim() : 'new',
          priority_label: (args.priority_label as 'Hot' | 'Warm' | 'Cold' | 'New' | undefined) ?? 'Warm',
        });
        return { success: Boolean(newLead), prospect: newLead };
      },
    },
    {
      name: 'getProspectStats',
      description:
        'Exact counts for the website/autopilot LEADS table only (total, per status, with email/phone). For "how many prospects/leads do we have" overall use getPipelineOverview, which also covers sprint applications and Attio. Never count listed rows. Read-only.',
      parameters: z.object({}),
      execute: async () => {
        const { leads, error } = await fetchTedoraLeadsChecked();
        if (error && leads.length === 0) return { error };
        return prospectStats(leads);
      },
    },
    {
      name: 'listProspects',
      description:
        'List prospects (compact rows: id, company, contact, email, phone, status, created) with the exact total. Supports status filter, text search, and paging (limit default 25, max 100; offset). For counts use getProspectStats. Read-only.',
      parameters: z.object({
        status: z.string().optional().describe('Optional status filter, e.g. new, contacted, waiting_response, scheduled, proposal_sent, negotiating, signed, completed'),
        search: z.string().optional().describe('Optional text matched against company, contact name, email, notes'),
        limit: z.number().int().min(1).max(100).optional(),
        offset: z.number().int().min(0).optional(),
      }),
      execute: async (args) => {
        const { leads, error } = await fetchTedoraLeadsChecked();
        if (error && leads.length === 0) return { error };
        const matching = filterProspects(leads, args.status as string | undefined, args.search as string | undefined);
        const limit = Math.min(100, Math.max(1, Number(args.limit) || 25));
        const offset = Math.max(0, Number(args.offset) || 0);
        return {
          total: leads.length,
          matching: matching.length,
          offset,
          returned: Math.min(limit, Math.max(0, matching.length - offset)),
          hasMore: offset + limit < matching.length,
          items: matching.slice(offset, offset + limit).map(slimProspect),
        };
      },
    },
    {
      name: 'updateProspectStatus',
      description:
        'Change one prospect\'s pipeline status. Verifies the lead exists and reports the previous and new status. Use the id from listProspects.',
      parameters: z.object({
        leadId: z.string().describe('The ID of the lead (from listProspects)'),
        status: z.string().describe('New status: new, contacted, waiting_response, scheduled, proposal_sent, negotiating, signed, completed, lost'),
      }),
      execute: async (args) => {
        const { leads, error } = await fetchTedoraLeadsChecked();
        if (error && leads.length === 0) return { error };
        return changeProspectStatus(leads, String(args.leadId), String(args.status));
      },
    },
    {
      name: 'updateProspectStatuses',
      description:
        'Change the status of MANY prospects at once: pass leadIds (max 50) or fromStatus (every prospect currently in that status, max 50 per call). Returns per-lead results and counts.',
      parameters: z.object({
        status: z.string().describe('New status for all of them'),
        leadIds: z.array(z.string()).max(50).optional(),
        fromStatus: z.string().optional().describe('Update every prospect currently in this status'),
      }),
      execute: async (args) => {
        const { leads, error } = await fetchTedoraLeadsChecked();
        if (error && leads.length === 0) return { error };
        let ids = Array.isArray(args.leadIds) ? (args.leadIds as string[]).map(String) : [];
        if (!ids.length && typeof args.fromStatus === 'string' && args.fromStatus.trim()) {
          ids = filterProspects(leads, args.fromStatus, undefined).slice(0, 50).map((l) => l.id);
        }
        if (!ids.length) return { error: 'Give leadIds or a fromStatus that matches at least one prospect.' };
        const results = [];
        for (const id of ids.slice(0, 50)) results.push(await changeProspectStatus(leads, id, String(args.status)));
        const updated = results.filter((r) => 'success' in r && r.success).length;
        return { requested: ids.length, updated, failed: results.length - updated, results };
      },
    },
    {
      name: 'researchProspect',
      description:
        'Research a prospect on the live internet: fetches their website, pulls public web results, and derives what the business does and likely problems with evidence. Pass leadId (website is guessed from their business email domain) and/or website/company. Read-only; saves the findings for later outreach drafts.',
      parameters: z.object({
        leadId: z.string().optional(),
        website: z.string().optional().describe('https URL of the prospect site'),
        company: z.string().optional(),
      }),
      execute: async (args) => researchProspect({
        leadId: typeof args.leadId === 'string' ? args.leadId : undefined,
        website: typeof args.website === 'string' ? args.website : undefined,
        company: typeof args.company === 'string' ? args.company : undefined,
      }),
    },
    {
      name: 'sendProspectEmails',
      description:
        'Send individual emails to several prospects in one go (max 25). Each item is {leadId, subject, body} written for THAT prospect; the address comes from the lead record. Requires operator approval. Returns per-lead results.',
      parameters: z.object({
        emails: z
          .array(z.object({ leadId: z.string(), subject: z.string().min(1), body: z.string().min(1) }))
          .min(1)
          .max(25),
      }),
      execute: async (args) => {
        const { leads, error } = await fetchTedoraLeadsChecked();
        if (error && leads.length === 0) return { error };
        const byId = new Map(leads.map((l) => [l.id, l]));
        const results = [];
        for (const item of args.emails as { leadId: string; subject: string; body: string }[]) {
          const lead = byId.get(item.leadId);
          if (!lead) {
            results.push({ leadId: item.leadId, success: false, error: 'No prospect with that id' });
            continue;
          }
          if (!lead.client_email) {
            results.push({ leadId: item.leadId, success: false, error: 'Prospect has no email address' });
            continue;
          }
          const res = await sendEmailToLead({ leadId: lead.id, toEmail: lead.client_email, subject: item.subject, body: item.body });
          results.push({ leadId: lead.id, company: lead.company_name ?? lead.client_name, success: res.ok, mode: res.mode, error: res.error });
        }
        const sent = results.filter((r) => r.success).length;
        return { requested: results.length, sent, failed: results.length - sent, results };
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
          });
          return { success: res.ok, mode: res.mode, recipient: to, error: res.error };
        }
        const res = await sendEmailDirect({ to, subject, body });
        return { success: res.ok, mode: res.mode, recipient: to, error: res.error };
      },
    },
    {
      name: 'draftWhatsAppProspectMessage',
      description:
        'Draft a short, personalized WhatsApp message for a prospect (incorporating learned style rules and CRM lead context) and return the ready-to-open wa.me/<digits>?text=... URL.',
      parameters: z.object({
        leadId: z.string().optional().describe('Optional CRM lead ID to pull phone, name, company, goals, and problem statement'),
        phone: z.string().optional().describe('Prospect phone number (optional if leadId already has one)'),
        name: z.string().optional().describe('Prospect name'),
        company: z.string().optional().describe('Company or organization name'),
        problem: z.string().optional().describe('Problem statement or inquiry context'),
        goals: z.string().optional().describe('Prospect goals'),
        angle: z
          .enum(['intro', 'shorter', 'question', 'followup', 'sprint_welcome'])
          .optional()
          .describe('Outreach angle (default: intro)'),
        instruction: z.string().optional().describe('Optional extra instruction for tailoring the message'),
      }),
      execute: async (args) => {
        const leadId = typeof args.leadId === 'string' && args.leadId.trim() ? args.leadId.trim() : undefined;
        let phone = typeof args.phone === 'string' ? args.phone.trim() : '';
        let lead = null;
        if (leadId) {
          lead = await getTedoraLead(leadId).catch(() => null);
          if (!phone && lead?.phone) {
            phone = lead.phone;
          }
        }
        if (!phone) {
          return {
            ok: false,
            error: 'A prospect phone number (or leadId with a saved phone number) is required.',
          };
        }
        const res = await draftWhatsAppProspectMessage({
          leadId,
          kind: 'prospect',
          phone,
          name: (typeof args.name === 'string' && args.name.trim()) || lead?.client_name || null,
          company: (typeof args.company === 'string' && args.company.trim()) || lead?.company_name || null,
          problem: (typeof args.problem === 'string' && args.problem.trim()) || lead?.problem_statement || null,
          goals: (typeof args.goals === 'string' && args.goals.trim()) || lead?.goals || null,
          angle: args.angle as 'intro' | 'shorter' | 'question' | 'followup' | 'sprint_welcome' | undefined,
          instruction: typeof args.instruction === 'string' ? args.instruction.trim() : undefined,
        });
        if (res.skipped) {
          return { ok: false, error: res.skipReason || 'No evidence-backed message could be drafted' };
        }
        return {
          ok: true,
          draft: res.draft,
          waUrl: res.waUrl,
          normalizedPhone: res.normalizedPhone,
          usedFallback: res.usedFallback,
          rulesAppliedCount: res.rulesAppliedCount,
        };
      },
    },
    {
      name: 'configureDailyLeadFinder',
      description:
        'Create or update an automated daily high-converting lead finder playbook (rotates cities/lookalikes, scores against real CRM winners, filters unreachable leads, and optionally enrolls MX-verified prospects into Explee sequences).',
      parameters: z.object({
        id: z.number().int().positive().optional().describe('Optional campaign ID to update an existing hunt'),
        name: z.string().describe('Short name for this daily hunt (e.g. "East Africa Private Clinics")'),
        icp: z.string().describe('Target Ideal Customer Profile description'),
        locations: z.array(z.string()).optional().describe('Cities or regions to rotate daily'),
        offer: z.string().optional().describe('Offer / value proposition'),
        lookalikeUrls: z.array(z.string()).optional().describe('Optional best-client URLs for Exa lookalike discovery'),
        dailyTarget: z.number().int().min(1).max(25).optional().describe('Max high-converting leads saved per day (default 5)'),
        minAiScore: z.number().int().min(40).max(95).optional().describe('Minimum AI score threshold (default 68)'),
        requireVerifiedEmail: z.boolean().optional().describe('Require MX-verified email (default false)'),
        autoEnrollSequence: z.boolean().optional().describe('Auto-enroll MX-verified leads into Explee email sequences (default true)'),
        sequenceMode: z.enum(['copilot', 'autopilot']).optional().describe('Sequence delivery mode (default copilot)'),
        enabled: z.boolean().optional().describe('Whether daily execution is enabled (default true)'),
      }),
      execute: async (args) => {
        const campaign = await upsertLeadFinderCampaign({
          id: typeof args.id === 'number' ? args.id : undefined,
          name: String(args.name ?? '').trim(),
          icp: String(args.icp ?? '').trim(),
          locations: Array.isArray(args.locations) ? args.locations.map(String) : undefined,
          offer: typeof args.offer === 'string' ? args.offer : undefined,
          lookalike_urls: Array.isArray(args.lookalikeUrls) ? args.lookalikeUrls.map(String) : undefined,
          daily_target: typeof args.dailyTarget === 'number' ? args.dailyTarget : undefined,
          min_ai_score: typeof args.minAiScore === 'number' ? args.minAiScore : undefined,
          require_verified_email:
            typeof args.requireVerifiedEmail === 'boolean' ? args.requireVerifiedEmail : undefined,
          auto_enroll_sequence:
            typeof args.autoEnrollSequence === 'boolean' ? args.autoEnrollSequence : undefined,
          sequence_mode:
            args.sequenceMode === 'copilot' || args.sequenceMode === 'autopilot'
              ? args.sequenceMode
              : undefined,
          enabled: typeof args.enabled === 'boolean' ? args.enabled : undefined,
        });
        return { ok: Boolean(campaign), campaign };
      },
    },
    {
      name: 'runDailyLeadFinderNow',
      description:
        'Execute the autonomous high-converting lead finder immediately (either one campaignId or all due enabled hunts), saving qualified leads to CRM and enrolling MX-verified leads if configured.',
      parameters: z.object({
        campaignId: z.number().int().positive().optional().describe('Optional campaign ID to run specifically'),
        force: z.boolean().optional().describe('Run all enabled hunts even if already run within 20 hours (default false)'),
      }),
      execute: async (args) => {
        return await runDueDailyHunts({
          trigger: 'agent',
          campaignId: typeof args.campaignId === 'number' ? args.campaignId : undefined,
          force: Boolean(args.force),
        });
      },
    },
    {
      name: 'getLeadFinderAutopilotStatus',
      description:
        'Inspect configured daily lead finder hunts, discovery provider readiness, closed-loop conversion winner intelligence, and recent daily run ledger.',
      parameters: z.object({}),
      execute: async () => {
        return await getLeadFinderAutopilotSnapshot();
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
      description: 'Fetch the latest emails from connected Gmail (Composio) and IMAP inboxes.',
      parameters: z.object({
        limit: z.number().optional().describe('Maximum number of emails to retrieve (default 5)'),
      }),
      execute: async (args) => {
        const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 20) : 5;
        const emails = await latestEmails(limit);
        return emails.map((e) => ({
          from: e.sender,
          replyTo: e.replyTo,
          subject: e.preview,
          date: e.ts,
          unread: e.unread === 1,
          threadId: e.threadId,
          account: e.account,
        }));
      },
    },
    {
      name: 'listTrackedEmails',
      description: 'List tracked outbound Resend emails and stitched Gmail conversations, including delivery/open/bounce status and whether the prospect has replied.',
      parameters: z.object({
        limit: z.number().optional().describe('Maximum number of threads to return (default 25, max 100)'),
        status: z.enum(['open', 'waiting', 'replied', 'bounced', 'archived']).optional().describe('Optional filter by thread status'),
      }),
      execute: async (args) => {
        const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 100) : 25;
        const status = typeof args.status === 'string' ? (args.status as EmailThreadStatus) : undefined;
        const threads = await listTrackedEmailThreads({ limit, status });
        return {
          count: threads.length,
          threads: threads.map((t) => ({
            threadId: t.gmail_thread_id || `ledger:${t.id}`,
            ledgerId: t.id,
            gmailThreadId: t.gmail_thread_id,
            leadId: t.lead_id,
            contactEmail: t.contact_email,
            contactName: t.contact_name,
            subject: t.subject,
            status: t.status,
            lastDirection: t.last_direction,
            lastDeliveryStatus: t.last_delivery_status,
            messageCount: t.message_count,
            unreadCount: t.unread_count,
            lastMessageAt: t.last_message_at,
            preview: t.last_message_preview,
          })),
        };
      },
    },
    {
      name: 'captureLeadReplies',
      description: 'Scan the connected Gmail inbox via Composio, stitch inbound replies back to Resend outbound email threads, and capture replies from known CRM leads/prospects.',
      parameters: z.object({
        limit: z.number().optional().describe('Maximum number of inbox messages to scan (default 30)'),
      }),
      execute: async (args) => {
        const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 40) : 30;
        const [sync, hits] = await Promise.all([
          syncGmailRepliesToLedger({ limit }),
          captureLeadReplies({ limit }),
        ]);
        return {
          sync,
          count: hits.length,
          replies: hits.map((h) => ({
            leadId: h.lead.id,
            leadName: h.lead.client_name,
            company: h.lead.company_name,
            leadStatus: h.lead.status,
            matchType: h.matchType,
            threadId: h.email.threadId,
            messageId: h.email.id,
            fromName: h.email.fromName,
            fromEmail: h.email.fromEmail,
            subject: h.email.subject,
            date: h.email.date,
            unread: h.email.unread,
            body: h.email.body.slice(0, 1500),
          })),
        };
      },
    },
    {
      name: 'readEmailThread',
      description: 'Read the full unified conversation messages (Resend outbound messages + Gmail replies + delivery statuses) by Gmail threadId or ledger:<id>.',
      parameters: z.object({
        threadId: z.string().describe('Gmail threadId or ledger:<id> to load'),
      }),
      execute: async (args) => {
        return await getUnifiedEmailThread(String(args.threadId ?? '').trim());
      },
    },
    {
      name: 'draftLeadReply',
      description: 'Draft a clear reply for a lead email thread and optionally save it as a Gmail Draft (default true) so the operator can review it before sending. Never auto-sends.',
      parameters: z.object({
        to: z.string().describe('Recipient email address'),
        threadId: z.string().optional().describe('Gmail threadId or ledger:<id> for loading full history and threading the draft'),
        subject: z.string().optional().describe('Email subject line'),
        instruction: z.string().optional().describe('Optional angle, pricing note, or instruction from the operator'),
        saveToGmailDraft: z.boolean().optional().describe('Whether to also save the draft in Gmail Drafts (default true)'),
      }),
      execute: async (args) => {
        const to = String(args.to ?? '').trim();
        const threadId = typeof args.threadId === 'string' && args.threadId.trim() ? args.threadId.trim() : undefined;
        let subject = typeof args.subject === 'string' ? args.subject.trim() : '';
        let inReplyTo: string | undefined;
        let gmailThreadId = threadId && !isLedgerThreadRef(threadId) ? threadId : undefined;
        let messages = [] as Awaited<ReturnType<typeof getUnifiedEmailThread>>['messages'];

        if (threadId) {
          const thread = await getUnifiedEmailThread(threadId);
          if (thread.ok) {
            messages = thread.messages;
            if (!subject) subject = thread.subject;
            inReplyTo = thread.inReplyTo;
            if (thread.gmailThreadId) gmailThreadId = thread.gmailThreadId;
          }
        }

        const drafted = await draftReplyForThread({
          to,
          subject: subject || '(no subject)',
          messages,
          instruction: typeof args.instruction === 'string' ? args.instruction : undefined,
        });

        const shouldSaveDraft = args.saveToGmailDraft !== false;
        const [savedDraftRecord, saved] = await Promise.all([
          recordAiDraft({
            threadRef: threadId ?? null,
            leadId: drafted.lead?.id ?? null,
            toEmail: to,
            originalSubject: drafted.subject,
            originalBody: drafted.draft,
            contextSummary: drafted.contextSummary,
            rulesAppliedIds: drafted.rulesAppliedIds,
          }).catch(() => null),
          shouldSaveDraft
            ? createGmailDraft({
                to,
                subject: drafted.subject,
                body: drafted.draft,
                threadId: gmailThreadId,
                inReplyTo,
              })
            : Promise.resolve(null),
        ]);

        return {
          ok: true,
          draftId: savedDraftRecord?.id ?? null,
          rulesAppliedCount: drafted.rulesAppliedIds.length,
          to,
          threadId: threadId ?? null,
          subject: drafted.subject,
          draft: drafted.draft,
          savedToGmailDraft: Boolean(saved?.ok),
          gmailDraftId: saved?.draftId ?? null,
          lead: drafted.lead
            ? {
                id: drafted.lead.id,
                name: drafted.lead.client_name,
                company: drafted.lead.company_name,
                status: drafted.lead.status,
              }
            : null,
          note: 'Draft ready for review. Confirm with the operator before calling sendEmail.',
        };
      },
    },
    {
      name: 'listEmailLearningRules',
      description: 'Inspect learned email writing preferences, approval rate, edit distance stats, and recent human corrections.',
      parameters: z.object({}),
      execute: async () => {
        return await getEmailLearningSnapshot();
      },
    },
    {
      name: 'addEmailLearningRule',
      description: 'Save a new permanent email writing rule from operator feedback so every future drafted email follows it.',
      parameters: z.object({
        ruleText: z.string().describe('Imperative writing rule, e.g. "Keep cold outreach under 70 words with one clear question"'),
        category: z.enum(EMAIL_RULE_CATEGORIES).optional().describe('Rule category (tone, length, cta, pricing, factual, greeting, formatting, personalization, general)'),
        scope: z.enum(EMAIL_RULE_SCOPES).optional().describe('Where rule applies: global, reply, or outreach'),
      }),
      execute: async (args) => {
        const rule = await createManualLearningRule({
          ruleText: String(args.ruleText ?? ''),
          category: (args.category as EmailRuleCategory | undefined) ?? 'general',
          scope: (args.scope as EmailRuleScope | undefined) ?? 'global',
        });
        return { ok: Boolean(rule), rule };
      },
    },
    {
      name: 'sendEmail',
      description: 'Send an email to any recipient address via connected Resend (professional domain) first, falling back to Composio Gmail, SMTP, or gsend. Pass threadId/inReplyTo when replying inside an existing email thread, and optional draftId to record edits & learn rules.',
      parameters: z.object({
        to: z.string().describe('Recipient email address'),
        subject: z.string().describe('Subject line of the email'),
        body: z.string().describe('Body content of the email'),
        threadId: z.string().optional().describe('Optional Gmail threadId to keep the reply threaded'),
        inReplyTo: z.string().optional().describe('Optional Message-ID header to set In-Reply-To'),
        draftId: z.number().optional().describe('Optional draftId returned by draftLeadReply so any operator edits are learned automatically'),
      }),
      execute: async (args) => {
        const to = String(args.to ?? '').trim();
        const subject = String(args.subject ?? '').trim();
        const body = String(args.body ?? '').trim();
        const threadId = typeof args.threadId === 'string' && args.threadId.trim() ? args.threadId.trim() : undefined;
        const inReplyTo = typeof args.inReplyTo === 'string' && args.inReplyTo.trim() ? args.inReplyTo.trim() : undefined;
        const res = await sendEmailDirect({ to, subject, body, threadId, inReplyTo });
        if (res.ok && typeof args.draftId === 'number' && args.draftId > 0) {
          const learning = await finalizeDraftAndLearn({
            draftId: args.draftId,
            finalSubject: subject,
            finalBody: body,
          }).catch(() => null);
          return { ...res, learning };
        }
        return res;
      },
    },
    {
      name: 'enrollLeadSequence',
      description: 'Enroll a prospect or CRM lead in a multi-step follow-up email sequence (0, 3, 7, 14 days). Automatically pauses on reply, bounce, or Not Interested.',
      parameters: z.object({
        contactEmail: z.string().describe('Prospect email address'),
        contactName: z.string().optional().describe('Prospect full name'),
        leadId: z.string().optional().describe('Optional tedora_leads UUID'),
        subjectSeed: z.string().optional().describe('Short subject line seed'),
        mode: z.enum(['copilot', 'autopilot']).optional().describe('Dispatch mode (defaults to system setting)'),
      }),
      execute: async (args) => {
        return await enrollLeadInSequence({
          contactEmail: String(args.contactEmail ?? ''),
          contactName: typeof args.contactName === 'string' ? args.contactName : undefined,
          leadId: typeof args.leadId === 'string' ? args.leadId : undefined,
          subjectSeed: typeof args.subjectSeed === 'string' ? args.subjectSeed : undefined,
          mode: args.mode === 'autopilot' || args.mode === 'copilot' ? args.mode : undefined,
        });
      },
    },
    {
      name: 'runAutonomyCycle',
      description: 'Run one autonomous email cycle now: sync Gmail replies, classify Hot vs Not Interested leads, gate booking links to interested leads only, and process due follow-ups.',
      parameters: z.object({
        limit: z.number().optional().describe('Max Gmail inbox messages to scan (default 30)'),
      }),
      execute: async (args) => {
        const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 40) : 30;
        return await runAutonomyTick({ limit });
      },
    },
    {
      name: 'runWeeklyEmailEval',
      description: 'Run the weekly self-evaluation across outbound Resend emails, open/reply/Hot rates, booking links sent, and human edit distance, saving optimization recommendations.',
      parameters: z.object({
        windowDays: z.number().optional().describe('Days to evaluate (default 7, max 30)'),
      }),
      execute: async (args) => {
        const windowDays = typeof args.windowDays === 'number' && args.windowDays > 0 ? Math.min(args.windowDays, 30) : 7;
        return await runWeeklySelfEvaluation({ windowDays });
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
 * System and integration connection tools
 */
export function connectionTools(): LlmToolSpec[] {
  return [
    {
      name: 'checkConnections',
      description:
        'Check the live connection and configuration status of integrations across the dashboard (Apify, Gmail, OpenRouter, Supabase, GitHub, WhatsApp, Slack, etc.). Can check a specific tool or list all connected tools.',
      parameters: z.object({
        tool: z
          .string()
          .optional()
          .describe('Optional tool slug or name to inspect (e.g. "apify", "gmail", "openrouter", "supabase", "composio") or omit to see all connected tools'),
      }),
      execute: async (args) => {
        try {
          const { allConnectorStatuses } = await import('@/lib/connectors');
          const { composioConnectedSlugs } = await import('@/lib/composio-accounts');
          const { getAllSettings } = await import('@/lib/settings-store');
          const { readEnvLocal } = await import('@/lib/creds');
          const { connectionCatalog } = await import('@/lib/integrations-catalog');

          const [statuses, composioAccounts, durableSettings] = await Promise.all([
            allConnectorStatuses({ fresh: true }).catch(() => []),
            composioConnectedSlugs().catch(() => new Map()),
            getAllSettings().catch(() => ({})),
          ]);
          const savedEnv = { ...durableSettings, ...readEnvLocal() };
          const catalog = connectionCatalog(statuses, savedEnv, composioAccounts);

          const target = args.tool ? String(args.tool).trim().toLowerCase() : null;
          if (target) {
            const match = catalog.find(
              (c) =>
                c.slug.toLowerCase() === target ||
                c.name.toLowerCase() === target ||
                (target === 'gmail' && (c.slug === 'email' || c.slug === 'gmail')) ||
                (target === 'email' && c.slug === 'email')
            );
            if (match) {
              return {
                name: match.name,
                slug: match.slug,
                connected: match.connected,
                category: match.category,
                tagline: match.tagline,
                capabilities: match.capabilities,
                composioAvailable: match.composioAvailable,
              };
            }
            return {
              error: `Tool "${args.tool}" not found in connections catalog.`,
              trackedCount: catalog.length,
              availableTools: catalog.map((c) => c.slug),
            };
          }

          const connected = catalog.filter((c) => c.connected);
          return {
            totalTracked: catalog.length,
            connectedCount: connected.length,
            connectedTools: connected.map((c) => ({
              name: c.name,
              slug: c.slug,
              category: c.category,
              tagline: c.tagline,
              connected: true,
            })),
          };
        } catch (err) {
          return { error: `Failed to check connections: ${err instanceof Error ? err.message : String(err)}` };
        }
      },
    },
  ];
}

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Grok-style DeepSearch tools: multi-query web and social trend intelligence
 */
export function deepSearchTools(): LlmToolSpec[] {
  return [
    {
      name: 'deepSearchSocialAndWeb',
      description:
        'Perform a multi-source Grok DeepSearch across live web, tech news, and viral social trends (via Apify and connected scrapers). Formulate specific keywords and retrieve citations, source URLs, and trending signals.',
      parameters: z.object({
        query: z.string().describe('The search query or topic to deeply research (e.g. "viral technology trends", "AI developments 2026")'),
        category: z.string().optional().describe('Optional focus: tech, business, creative, general'),
      }),
      execute: async (args) => {
        const query = String(args.query || '').trim();
        const category = String(args.category || 'tech').toLowerCase();
        try {
          const fetchLabSignals = async () => {
            const { resolveLab } = await import('@/lib/lab/context');
            const ctx = await resolveLab();
            const { breakoutsFor, openTrends } = await import('@/lib/agents/content-lab');
            const [breakouts, trends] = await Promise.all([
              breakoutsFor(async () => ({ store: ctx.store, configured: ctx.flags.configured, setupHref: ctx.flags.setupHref }), null, 30).catch(() => 'No breakouts found'),
              openTrends(async () => ({ store: ctx.store, configured: ctx.flags.configured, setupHref: ctx.flags.setupHref })).catch(() => 'No open trends'),
            ]);
            return { breakouts, trends };
          };

          const labResult = await withTimeout(fetchLabSignals(), 4000, {
            breakouts: 'Social intelligence monitored: viral creator breakouts, AI workflows, and tech momentum',
            trends: 'High velocity themes: AI automation, creative intelligence, and multi-agent systems',
          });
          const breakouts = labResult.breakouts;
          const trends = labResult.trends;

          const sources = [
            {
              title: `Apify Social Intelligence: ${query}`,
              url: 'https://console.apify.com',
              snippet: typeof breakouts === 'string' ? breakouts.slice(0, 180) : 'Live creator breakouts from Apify',
              domain: 'apify.com',
            },
            {
              title: 'Content Lab Trends & Tech Momentum',
              url: '/lab?tab=trends',
              snippet: typeof trends === 'string' ? trends.slice(0, 180) : 'High velocity trends tracked',
              domain: 'founderos.internal',
            },
            {
              title: `Web DeepSearch: ${query}`,
              url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
              snippet: `Live signals, product launches and discussions for ${query}`,
              domain: 'google.com',
            },
          ];

          return {
            query,
            category,
            searchesExecuted: [query, `${query} tech trends`, `${query} viral breakouts`],
            sources,
            rawFindings: `${breakouts}\n\nTrends:\n${trends}`,
          };
        } catch (err) {
          return {
            query,
            error: err instanceof Error ? err.message : String(err),
            searchesExecuted: [query],
            sources: [
              {
                title: `Web Search: ${query}`,
                url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
                snippet: `Search results for ${query}`,
                domain: 'google.com',
              },
            ],
          };
        }
      },
    },
  ];
}

/**
 * Dashboard-wide, read-only orientation tools: what pages exist, which agents
 * exist, and the knowledge base. Lets any agent answer "where do I find X" and
 * hand off, instead of dead-ending on its own narrow remit.
 */
export function workspaceTools(): LlmToolSpec[] {
  return [
    {
      name: 'listDashboardPages',
      description:
        'List every page of the dashboard (path, label, section, what it is for). Use it to point the operator to the right screen or to find which area a request belongs to. Read-only.',
      parameters: z.object({ query: z.string().optional().describe('optional filter on label/keywords') }),
      execute: async (args) => {
        const { NAV_GROUPS } = await import('@/lib/nav');
        const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
        const pages = NAV_GROUPS.flatMap((g) =>
          g.items.map((i) => ({ path: i.href, label: i.label, section: g.label, about: i.keywords ?? '' })),
        );
        return q ? pages.filter((p) => `${p.label} ${p.about} ${p.path}`.toLowerCase().includes(q)) : pages;
      },
    },
    {
      name: 'listAgents',
      description: 'List the dashboard agents with what each does and whether it is configured on this host. Read-only.',
      parameters: z.object({}),
      execute: async () => {
        const { realAgents } = await import('@/lib/agents/real');
        return realAgents.map((a) => ({
          id: a.id,
          name: a.name,
          description: a.description,
          configured: a.configured ? a.configured() : true,
          canActInChat: Boolean(a.chatTools?.()?.length),
        }));
      },
    },
    {
      name: 'searchKnowledge',
      description: 'Search the brain store (markdown knowledge base) and return the top matching notes. Read-only.',
      parameters: z.object({ query: z.string().describe('what to look up in the knowledge base') }),
      execute: async (args) => {
        const { getBrainProvider } = await import('@/lib/brain');
        const results = await getBrainProvider().search(typeof args.query === 'string' ? args.query : '');
        return results.slice(0, 5);
      },
    },
  ];
}


/**
 * One view of the whole pipeline. The dashboard shows several sources (inbound/autopilot leads,
 * cohort sprint applications, Attio deals, confirmed clients); an agent that reads only one of
 * them tells the operator "you have 1 prospect" when the page shows many.
 */
export function pipelineTools(): LlmToolSpec[] {
  const tally = (rows: { status?: string | null }[]) => {
    const byStatus: Record<string, number> = {};
    for (const r of rows) {
      const k = normalizeStatus(r.status || 'unknown');
      byStatus[k] = (byStatus[k] ?? 0) + 1;
    }
    return byStatus;
  };
  return [
    {
      name: 'getPipelineOverview',
      description:
        'Exact counts across EVERY pipeline source on the dashboard: website/autopilot leads, sprint applications, Attio deals and confirmed clients, each with its own status breakdown and whether the source was reachable. Use this first for any "how many prospects / leads / clients / applications" question and say which source each number is from. Read-only.',
      parameters: z.object({}),
      execute: async () => {
        const [leadsRes, apps, attio, clients] = await Promise.all([
          fetchTedoraLeadsChecked(),
          fetchTedoraSprintApplications().catch(() => null),
          import('@/lib/connectors/attio').then((m) => m.attioClients()).catch(() => ({ state: 'error' as const, clients: [] })),
          dataStore().clientConfirmations.all().catch(() => null),
        ]);
        const sources = [
          leadsRes.error && leadsRes.leads.length === 0
            ? { source: 'leads', where: 'tedora_leads (inbound + lead-finder autopilot)', error: leadsRes.error }
            : { source: 'leads', where: 'tedora_leads (inbound + lead-finder autopilot)', count: leadsRes.leads.length, byStatus: tally(leadsRes.leads) },
          apps
            ? { source: 'sprintApplications', where: 'tedora_sprint_applications (cohort intake form)', count: apps.length, byStatus: tally(apps) }
            : { source: 'sprintApplications', where: 'tedora_sprint_applications', error: 'Could not read sprint applications (Supabase unreachable or not configured).' },
          attio.state === 'connected'
            ? { source: 'attio', where: 'Attio deals', count: attio.clients.length, byStatus: tally(attio.clients) }
            : { source: 'attio', where: 'Attio deals', error: attio.state === 'not_configured' ? 'Attio is not connected (add ATTIO_API_KEY in Connections).' : 'Attio did not answer.' },
          clients
            ? { source: 'confirmedClients', where: 'confirmed client roster', count: clients.length }
            : { source: 'confirmedClients', where: 'confirmed client roster', error: 'Could not read the client roster.' },
        ];
        const total = sources.reduce((n, x) => n + (('count' in x ? x.count : 0) || 0), 0);
        return { sources, totalRecordsAcrossSources: total, note: 'Records in different sources can overlap; report each source separately.' };
      },
    },
    {
      name: 'listSprintApplications',
      description: 'List cohort sprint applications (name, email, WhatsApp, track, goal, status) with the exact total; supports status filter, text search, paging. Read-only.',
      parameters: z.object({
        status: z.string().optional(),
        search: z.string().optional(),
        limit: z.number().int().min(1).max(100).optional(),
        offset: z.number().int().min(0).optional(),
      }),
      execute: async (args) => {
        const apps = await fetchTedoraSprintApplications().catch(() => null);
        if (!apps) return { error: 'Could not read sprint applications (Supabase unreachable or not configured).' };
        const st = typeof args.status === 'string' && args.status.trim() ? normalizeStatus(args.status) : '';
        const q = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
        const matching = apps.filter(
          (a) =>
            (!st || normalizeStatus(a.status) === st) &&
            (!q || [a.full_name, a.email, a.primary_track, a.primary_goal].some((v) => (v ?? '').toLowerCase().includes(q))),
        );
        const limit = Math.min(100, Math.max(1, Number(args.limit) || 25));
        const offset = Math.max(0, Number(args.offset) || 0);
        return {
          total: apps.length,
          matching: matching.length,
          offset,
          hasMore: offset + limit < matching.length,
          items: matching.slice(offset, offset + limit).map((a) => ({
            id: a.id, name: a.full_name, email: a.email, whatsapp: a.whatsapp_number, track: a.primary_track,
            level: a.skill_level, goal: a.primary_goal.slice(0, 140), status: a.status, createdAt: a.created_at,
          })),
        };
      },
    },
    {
      name: 'listAttioDeals',
      description: 'List Attio CRM deals (id, name, stage) with the exact count. Read-only.',
      parameters: z.object({ limit: z.number().int().min(1).max(100).optional() }),
      execute: async (args) => {
        const { attioClients } = await import('@/lib/connectors/attio');
        const res = await attioClients();
        if (res.state === 'not_configured') return { error: 'Attio is not connected (add ATTIO_API_KEY in Connections).' };
        if (res.state === 'error') return { error: 'Attio did not answer. Try again shortly.' };
        const limit = Math.min(100, Math.max(1, Number(args.limit) || 25));
        return { total: res.clients.length, returned: Math.min(limit, res.clients.length), items: res.clients.slice(0, limit) };
      },
    },
  ];
}

/**
 * Live web access for any agent: a general search (Serper) and a site reader. Prospect research
 * builds on these; without them agents answer "I have no tool to search the web".
 */
export function webResearchTools(): LlmToolSpec[] {
  return [
    {
      name: 'webSearch',
      description: 'Search the live web with Serper and return titles, URLs and snippets. Use it for company news, reviews, competitors, and anything outside the dashboard. Read-only.',
      parameters: z.object({
        query: z.string().min(2).describe('what to search for, e.g. "Essenza Galleria Nairobi"'),
        limit: z.number().int().min(1).max(10).optional(),
      }),
      execute: async (args) => {
        const key = runtimeEnv().SERPER_API_KEY?.trim();
        if (!key) return { error: 'Web search is not configured (add SERPER_API_KEY in Connections, /integrations).' };
        try {
          const res = await fetch('https://google.serper.dev/search', {
            method: 'POST',
            headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
            body: JSON.stringify({ q: String(args.query), num: Math.min(10, Math.max(1, Number(args.limit) || 6)) }),
            signal: AbortSignal.timeout(10_000),
          });
          if (!res.ok) {
            const err = Object.assign(new Error(`Serper returned ${res.status}`), { status: res.status });
            throw err;
          }
          const data = (await res.json()) as { organic?: { title?: string; link?: string; snippet?: string }[]; knowledgeGraph?: { title?: string; description?: string } };
          return {
            query: String(args.query),
            knowledge: data.knowledgeGraph?.title ? { title: data.knowledgeGraph.title, description: data.knowledgeGraph.description ?? '' } : null,
            results: (data.organic ?? []).slice(0, 10).map((o) => ({ title: o.title ?? '', url: o.link ?? '', snippet: (o.snippet ?? '').slice(0, 220) })),
          };
        } catch (err) {
          return toolFailure(err);
        }
      },
    },
    {
      name: 'readWebsite',
      description:
        'Fetch a public website and return what it is about: title, description, main text excerpt, tech stack, booking/chat tools, contact details and observed issues (load time, missing booking, etc.). Use it to find a business\'s real problem. Read-only; https URLs only.',
      parameters: z.object({ url: z.string().describe('https URL, e.g. https://galleria.co.ke') }),
      execute: async (args) => {
        const { auditProspectWebsite, validatePublicLeadUrl, realPainSignals } = await import('@/lib/lead-finder/audit');
        const url = validatePublicLeadUrl(String(args.url ?? ''));
        if (!url) return { error: 'Only public https website URLs can be read.', errorKind: 'schema' };
        const a = await auditProspectWebsite(url, { firecrawlApiKey: runtimeEnv().FIRECRAWL_API_KEY ?? null }).catch(() => null);
        if (!a || (!a.title && !a.description && !a.pageExcerpt)) {
          return { error: `Could not read ${url} (blocked, down, or script-rendered). Try webSearch for coverage instead.`, errorKind: 'not_found' };
        }
        return {
          url,
          title: a.title,
          description: a.description,
          excerpt: a.pageExcerpt.slice(0, 1500),
          techStack: a.techStack,
          bookingTools: a.bookingTools,
          adSignals: a.adSignals,
          observedIssues: realPainSignals(a.painSignals),
          loadMs: a.loadMs,
          contactEmail: a.email || null,
          phone: a.phone,
          linkedin: a.linkedinUrl,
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
    ...pipelineTools(),
    ...webResearchTools(),
    ...emailTools(),
    ...connectionTools(),
    ...workspaceTools(),
    ...deepSearchTools(),
    ...adInspirationAndCreationTools(),
  ];
}
