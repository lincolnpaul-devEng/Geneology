import { z } from 'zod';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { envOf } from '@/lib/env';
import { getBrainProvider } from '@/lib/brain';
import { createGBrainProvider } from '@/lib/connectors/gbrain';
import { parseInboxConfigs, unreadCounts, emailStatus, latestEmails, sendEmailDirect } from '@/lib/connectors/email';
import { runtimeEnv } from '@/lib/creds';
import { recentMessages } from '@/lib/connectors/slack';
import { recentPages } from '@/lib/connectors/notion';
import { attioStatus } from '@/lib/connectors/attio';
import { whatsappStatus } from '@/lib/connectors/whatsapp';
import { localStackStatus } from '@/lib/connectors/local-stack';
import { getBrandDeals } from '@/lib/brand-deals';
import { createForeplayClient } from '@/lib/foreplay/client';
import { runSyncCycle } from '@/lib/foreplay/sync';
import { buildBrandDossier, renderDossier } from '@/lib/foreplay/dossier';
import type { LlmToolSpec } from '@/lib/connectors/llm';
import { bdpilotStatePath, gbrainBin, gbrainConfigured } from '@/lib/stores';
import type { AgentRunResult, RuntimeAgent } from '@/lib/agents/runtime';
import { contentLabAgent } from '@/lib/agents/content-lab';
import {
  fetchTedoraLeads,
  fetchLeadIntelligence,
  updateTedoraLead,
  getTedoraLead,
  confirmTedoraLeadToClient,
  sendEmailToLead,
} from '@/lib/tedora-leads';
import {
  allDashboardTools,
  projectTools,
  taskAndScheduleTools,
  prospectAndClientTools,
  connectionTools,
} from '@/lib/agents/dashboard-tools';

/**
 * The agent roster. Every run() reports live, honest status: an agent whose
 * backing connector or daemon is not configured says so and points at
 * /setup — it never fakes "connected". Wire a real integration by giving the
 * agent's run() something real to check (see the connector-backed agents
 * below), or replace the stub with your own daemon/binding.
 */

/** Honest placeholder for an agent whose backing job is not installed yet. */
function notConfigured(what: string): AgentRunResult {
  return { ok: false, summary: `${what} is not configured on this host — see /setup` };
}

/** Is the engine CLI reachable? A configured binary on disk, or `gbrain` on PATH. */
function gbrainInstalled(): boolean {
  if (gbrainConfigured()) return fs.existsSync(gbrainBin());
  return (process.env.PATH ?? '').split(path.delimiter).some((dir) => dir && fs.existsSync(path.join(dir, 'gbrain')));
}

function envPresent(...keys: string[]): boolean {
  const env = runtimeEnv();
  return keys.every((k) => Boolean(env[k]));
}

const home = () => os.homedir();

/** Honest fs probe: the target either exists on this host or it does not. */
function probePaths(targets: Array<{ label: string; p: string }>): { found: string[]; missing: string[] } {
  const found: string[] = [];
  const missing: string[] = [];
  for (const t of targets) (fs.existsSync(t.p) ? found : missing).push(t.label);
  return { found, missing };
}

/** The brain's Automation folder, wherever this host keeps it. */
function automationDir(): string | null {
  const candidates = [envOf('AUTOMATION_DIR'), path.join(home(), 'Sync/brain/Automation'), path.join(home(), 'Desktop/brain/Automation')];
  return candidates.find((p): p is string => Boolean(p && fs.existsSync(p))) ?? null;
}

const gsendBin = () => process.env.GSEND_BIN ?? path.join(home(), 'bin/gsend');
const drafterRails = () => [
  { label: 'claude CLI', p: process.env.CLAUDE_BIN ?? path.join(home(), '.local/bin/claude') },
  { label: 'playbook skill', p: process.env.BRAND_DEALS_SKILL ?? path.join(home(), '.claude/skills/brand-deals/SKILL.md') },
];
const bdpilotState = () => bdpilotStatePath();

async function gmailRun(): Promise<AgentRunResult> {
  if (parseInboxConfigs(runtimeEnv()).length === 0) {
    return notConfigured('No inboxes (INBOX_1..4_HOST/_USER/_PASS)');
  }
  const counts = await unreadCounts(runtimeEnv());
  const failed = counts.filter((c) => c.error);
  const total = counts.reduce((sum, c) => sum + c.unread, 0);
  return {
    ok: failed.length < counts.length,
    summary: counts
      .map((c) => `${c.inbox}: ${c.error ? `ERROR ${c.error.slice(0, 60)}` : `${c.unread} unread`}`)
      .join(' · ')
      .concat(` · total ${total} unread`),
    data: counts,
  };
}

async function whatsappRun(): Promise<AgentRunResult> {
  const status = await whatsappStatus();
  return { ok: status.state === 'connected', summary: status.detail, data: status.meta };
}

async function slackRun(): Promise<AgentRunResult> {
  if (!runtimeEnv().SLACK_BOT_TOKEN) return notConfigured('Slack (SLACK_BOT_TOKEN)');
  const messages = await recentMessages(10);
  return {
    ok: true,
    summary: `${messages.length} recent messages across ${new Set(messages.map((m) => m.channel)).size} channels`,
    data: messages,
  };
}

/** The brand-deal daemon (bdpilot) keeps its state in one JSON file. */
async function bdpilotStateRun(kind: 'approval' | 'inbound'): Promise<AgentRunResult> {
  const statePath = bdpilotState();
  if (!fs.existsSync(statePath)) return notConfigured('The brand-deal daemon state (BDPILOT_STATE)');
  const snap = await getBrandDeals();
  if (kind === 'approval') {
    return {
      ok: snap.sources.state,
      summary: `daemon state live · ${snap.counts.approval} drafts awaiting approval · ${snap.counts.sent} sent · ${snap.counts.unique} unique · last activity ${snap.lastActivityAt ?? 'n/a'}`,
      data: snap.counts,
    };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(statePath, 'utf8')) as Record<string, unknown>;
    const seen = Array.isArray(raw.seen) ? raw.seen.length : null;
    return {
      ok: true,
      summary: seen === null ? 'daemon state readable · no inbound keys in it yet' : `inbound watcher live · ${seen} inbound messages tracked`,
      data: { seen },
    };
  } catch (err) {
    return { ok: false, summary: `daemon state unreadable: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export const realAgents: RuntimeAgent[] = [
  // ── TECH ─────────────────────────────────────────────────────────────
  {
    id: 'conductor',
    name: 'Wizard',
    description: 'Master dashboard orchestrator: manages workspace projects, schedules tasks and crons, inspects and sends emails, tracks leads and clients, and pulls ad inspiration.',
    departmentId: 'dept-tech',
    configured: () => true,
    async run() {
      const stack = await localStackStatus();
      return {
        ok: stack.state === 'connected',
        summary: `Instance hosts on this machine: ${stack.detail} · all agents bound to the builtin runtime`,
        data: stack.meta,
      };
    },
    chatTools(): LlmToolSpec[] {
      return allDashboardTools();
    },
  },
  {
    id: 'data-agent',
    name: 'Optimal Engine',
    description: 'Retrieval over the brain store; answers broadcasts by querying it. Grep fallback until the engine CLI is installed.',
    departmentId: 'dept-tech',
    configured: gbrainInstalled,
    async run() {
      const overview = await createGBrainProvider().overview();
      const { store, doctor } = overview;
      const biggest = [...store.folders].sort((a, b) => b.files - a.files)[0];
      return {
        ok: store.totalFiles > 0,
        summary: `${doctor.detail} · ${store.totalFiles} md pages on disk (largest: ${biggest?.name ?? 'n/a'} ${biggest?.files ?? 0})${doctor.connected ? '' : ' · grep fallback active (engine CLI pending from the maintainer)'}`,
        data: overview,
      };
    },
    async respond(message: string) {
      const results = await getBrainProvider().search(message);
      if (results.length === 0) {
        return { ok: false, summary: `Nothing in the brain matches "${message.slice(0, 80)}"` };
      }
      return {
        ok: true,
        summary: results
          .slice(0, 3)
          .map((r) => `${r.title}: ${r.snippet.slice(0, 100)}`)
          .join(' · '),
        data: results,
      };
    },
    chatTools(): LlmToolSpec[] {
      return [
        {
          name: 'searchGBrain',
          description: 'Search the brain store (markdown knowledge base) and return the top matching notes. Read-only.',
          parameters: z.object({ query: z.string().describe('what to look up in the knowledge base') }),
          execute: async (args) => {
            const query = typeof args.query === 'string' ? args.query : '';
            const results = await getBrainProvider().search(query);
            return results.slice(0, 5);
          },
        },
      ];
    },
  },
  {
    id: 'markdown-auditor',
    name: 'Markdown Auditor',
    description: 'Counts and sanity-checks the markdown pages in the brain store.',
    departmentId: 'dept-tech',
    configured: gbrainInstalled,
    async run() {
      const { store } = await createGBrainProvider().overview();
      return {
        ok: store.totalFiles > 0,
        summary: store.totalFiles > 0 ? `${store.totalFiles} markdown pages across ${store.folders.length} folders` : `No markdown pages found at ${store.path}`,
        data: store,
      };
    },
  },
  {
    id: 'vector-auditor',
    name: 'Vector Auditor',
    description: 'Reports embedding coverage from the engine index.',
    departmentId: 'dept-tech',
    configured: gbrainInstalled,
    async run() {
      const stats = await createGBrainProvider().stats();
      if (!stats) return notConfigured('The engine CLI (embeddings)');
      return { ok: stats.embedded > 0, summary: `${stats.embedded}/${stats.chunks} chunks embedded across ${stats.pages} pages`, data: stats };
    },
  },
  {
    id: 'notion-sync',
    name: 'Notion Sync',
    description: 'Mirrors Notion pages into the brain store.',
    departmentId: 'dept-tech',
    configured: () => envPresent('NOTION_API_KEY'),
    async run() {
      if (!envPresent('NOTION_API_KEY')) return notConfigured('Notion (NOTION_API_KEY)');
      const pages = await recentPages(10);
      return { ok: true, summary: `${pages.length} recently edited pages · latest: ${pages[0]?.title ?? 'none'}`, data: pages };
    },
  },
  {
    id: 'stack-monitor',
    name: 'Stack Monitor',
    description: 'Watches the local service ports and daemons on this host.',
    departmentId: 'dept-tech',
    configured: () => true,
    async run() {
      const stack = await localStackStatus();
      return { ok: stack.state === 'connected', summary: stack.detail, data: stack.meta };
    },
  },
  {
    id: 'daily-briefing',
    name: 'Daily Briefing',
    description: 'Morning digest compiled from the brain and the day\'s inboxes.',
    departmentId: 'dept-comms',
    configured: () => automationDir() != null && fs.existsSync(gsendBin()),
    async run() {
      const dir = automationDir();
      const probe = probePaths([
        { label: 'brain/Automation', p: dir ?? path.join(home(), 'Sync/brain/Automation') },
        { label: 'gsend', p: gsendBin() },
      ]);
      if (probe.found.length === 0) return notConfigured('The daily briefing job');
      return {
        ok: probe.missing.length === 0,
        summary: `Briefing rails: ${probe.found.join(' + ')} present${probe.missing.length ? ` · missing ${probe.missing.join(', ')}` : ' · job scheduled by the host'}`,
        data: probe,
      };
    },
  },
  {
    id: 'automation-jobs',
    name: 'Automation Jobs',
    description: 'Manages workspace projects, creates and schedules tasks, and configures automated cron jobs for agents.',
    departmentId: 'dept-comms',
    configured: () => true,
    async run() {
      const dir = automationDir();
      if (!dir) return notConfigured('The automation job runner (LEGACYAI_AUTOMATION_DIR)');
      const paused = fs.existsSync(path.join(dir, 'PAUSED'));
      const prefix = envOf('AGENT_JOB_PREFIX') ?? 'glados.agent.';
      const laDir = path.join(home(), 'Library/LaunchAgents');
      const jobs = fs.existsSync(laDir) ? fs.readdirSync(laDir).filter((f) => f.startsWith(prefix)) : [];
      return {
        ok: true,
        summary: `${jobs.length} job definition(s) written · kill switch ${paused ? 'ON (PAUSED)' : 'off'}`,
        data: { jobs, paused },
      };
    },
    chatTools(): LlmToolSpec[] {
      return [...projectTools(), ...taskAndScheduleTools()];
    },
  },
  // ── COMMS ────────────────────────────────────────────────────────────
  {
    id: 'comms-agent',
    name: 'Comms Agent',
    description: 'Unified feed over email and messaging inboxes.',
    departmentId: 'dept-comms',
    configured: () => envPresent('INBOX_1_USER', 'INBOX_1_PASS'),
    async run() {
      const [gmail, whatsapp, slack] = await Promise.all([gmailRun(), whatsappRun(), slackRun()]);
      const live = [gmail, whatsapp, slack].filter((r) => r.ok).length;
      const l = (r: AgentRunResult) => (r.ok ? 'LIVE' : 'DOWN');
      return {
        ok: live > 0,
        summary: `${live}/3 channels live · Email ${l(gmail)} · WhatsApp ${l(whatsapp)} · Slack ${l(slack)}`,
        data: { gmail, whatsapp, slack },
      };
    },
  },
  {
    id: 'gmail-worker',
    name: 'Email Worker',
    description: 'Check inbox and system connection status (Gmail, Apify, OpenRouter, etc.), read recent emails and unread counts, and send emails.',
    departmentId: 'dept-comms',
    configured: () => true,
    run: gmailRun,
    chatTools(): LlmToolSpec[] {
      return [
        ...connectionTools(),
        {
          name: 'checkEmailConnection',
          description: 'Check the connection status of Gmail and all configured inboxes, including unread counts and connection health.',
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
          description: 'Fetch recent emails from connected inboxes.',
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
          description: 'Send an email to any recipient address using the connected email account.',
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
    },
  },
  { id: 'whatsapp-worker', name: 'WhatsApp Worker', description: 'Local WhatsApp ChatStorage, read-only.', departmentId: 'dept-comms', configured: () => true, run: whatsappRun },
  { id: 'slack-worker', name: 'Slack Worker', description: 'Latest messages across joined Slack channels.', departmentId: 'dept-comms', configured: () => envPresent('SLACK_BOT_TOKEN'), run: slackRun },
  {
    id: 'draft-approval-bot',
    name: 'Draft Approval Bot',
    description: 'Announces every outbound draft to a chat channel for a one-tap approve or skip.',
    departmentId: 'dept-sales',
    configured: () => fs.existsSync(bdpilotState()),
    run: () => bdpilotStateRun('approval'),
  },
  {
    id: 'inbound-watcher',
    name: 'Inbound Watcher',
    description: 'Classifies new inbound mail into deal, support or noise.',
    departmentId: 'dept-sales',
    configured: () => fs.existsSync(bdpilotState()),
    run: () => bdpilotStateRun('inbound'),
  },
  {
    id: 'brand-deal-drafter',
    name: 'Brand Deal Drafter',
    description: 'Drafts negotiation replies from your rate card and playbook. Draft-only; never sends.',
    departmentId: 'dept-marketing-growth',
    configured: () => probePaths(drafterRails()).missing.length === 0,
    async run() {
      const probe = probePaths(drafterRails());
      return {
        ok: probe.missing.length === 0,
        summary: probe.missing.length === 0
          ? 'Drafting rails present: headless Claude + the playbook skill'
          : `Not wired on this host — missing ${probe.missing.join(', ')}`,
        data: probe,
      };
    },
  },
  {
    id: 'gsend-sender',
    name: 'Verified Sender',
    description: 'The single sanctioned send path: verifies email sending capability and sends outbound emails to any address.',
    departmentId: 'dept-comms',
    configured: () => fs.existsSync(gsendBin()),
    async run() {
      const probe = probePaths([
        { label: 'gsend binary', p: gsendBin() },
        { label: 'gsend token', p: path.join(home(), '.config/gsend/token.json') },
        ...(process.env.GSEND_QUEUE_PLIST ? [{ label: 'queue daemon', p: process.env.GSEND_QUEUE_PLIST }] : []),
      ]);
      if (probe.found.length === 0) return notConfigured('The verified sender (GSEND_BIN)');
      return {
        ok: probe.found.includes('gsend binary') && probe.found.includes('gsend token'),
        summary: probe.missing.length === 0
          ? `Send path wired on this host: ${probe.found.join(' + ')}`
          : `Present: ${probe.found.join(', ')} · missing: ${probe.missing.join(', ')}`,
        data: probe,
      };
    },
    chatTools(): LlmToolSpec[] {
      return [
        {
          name: 'checkSenderStatus',
          description: 'Check whether sending emails is configured and ready via Composio Gmail, SMTP, or gsend.',
          parameters: z.object({}),
          execute: async () => {
            const inboxes = parseInboxConfigs(runtimeEnv());
            const hasGsend = fs.existsSync(gsendBin());
            let composioActive = false;
            try {
              const { getActiveComposioAccount } = await import('@/lib/composio');
              const acc = await getActiveComposioAccount('gmail');
              composioActive = acc?.status === 'ACTIVE';
            } catch {}

            return {
              readyToSend: inboxes.length > 0 || hasGsend || composioActive,
              composioGmail: composioActive ? 'connected' : 'not_connected',
              inboxesCount: inboxes.length,
              gsendCli: hasGsend ? 'available' : 'not_installed',
            };
          },
        },
        {
          name: 'sendEmail',
          description: 'Send an email through the verified sender path.',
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
    },
  },
  // ── SALES ────────────────────────────────────────────────────────────
  {
    id: 'sales-agent',
    name: 'Sales Agent',
    description: 'Owns the pipeline: website sprint leads, CRM contacts, stage moves, follow-ups, email outreach and client conversions.',
    departmentId: 'dept-sales',
    configured: () => true,
    async run() {
      const [crm, deals, leads] = await Promise.all([
        attioStatus(),
        getBrandDeals(),
        fetchTedoraLeads().catch(() => []),
      ]);
      const newLeads = leads.filter((l) => l.status === 'new');
      return {
        ok: true,
        summary: `${leads.length} website leads (${newLeads.length} new) · CRM ${crm.state}${deals.sources.state ? ` · brand deals LIVE` : ''}`,
        data: {
          websiteLeads: leads.length,
          newLeads: newLeads.length,
          crm: crm.state,
          deals: deals.counts,
        },
      };
    },
    async respond(message: string) {
      const leads = await fetchTedoraLeads().catch(() => []);
      if (leads.length === 0) {
        return { ok: true, summary: 'No website leads currently in the database.' };
      }
      const summary = leads
        .slice(0, 3)
        .map((l) => `${l.client_name} (${l.client_email}, ${l.budget_range ?? 'no budget'}): ${l.status}`)
        .join(' · ');
      return { ok: true, summary: `${leads.length} leads: ${summary}`, data: leads };
    },
    chatTools(): LlmToolSpec[] {
      return [
        {
          name: 'listWebsiteLeads',
          description:
            'List inbound leads captured from the portfolio website, including contact details, company, budget tier, and status.',
          parameters: z.object({
            status: z
              .string()
              .optional()
              .describe('Optional status filter: new, scheduled, proposal_sent, negotiating, signed, completed'),
          }),
          execute: async (args) => {
            const leads = await fetchTedoraLeads();
            const filter = typeof args.status === 'string' && args.status.trim() ? args.status.trim().toLowerCase() : null;
            const filtered = filter ? leads.filter((l) => l.status.toLowerCase() === filter) : leads;
            const intel = filtered.length > 0 ? await fetchLeadIntelligence(filtered.map((l) => l.id)) : [];
            const intelMap = new Map(intel.map((i) => [i.lead_id, i]));
            return filtered.map((l) => {
              const info = intelMap.get(l.id);
              return {
                id: l.id,
                name: l.client_name,
                email: l.client_email,
                phone: l.phone,
                company: l.company_name,
                budget: l.budget_range,
                timeline: l.timeline,
                status: l.status,
                problem: l.problem_statement?.slice(0, 200),
                priority: info?.priority_label ?? 'New',
                aiScore: info?.ai_score ?? 0,
                createdAt: l.created_at,
              };
            });
          },
        },
        {
          name: 'getLeadDetails',
          description: 'Get full details, problem statement, goals, and communication history for a specific website lead.',
          parameters: z.object({
            leadId: z.string().describe('The ID of the lead'),
          }),
          execute: async (args: any) => {
            const leadId = String(args.leadId ?? '');
            const lead = await getTedoraLead(leadId);
            if (!lead) return { error: `Lead not found: ${leadId}` };
            const { dataStore } = await import('@/lib/data-store');
            const [intel, outreach] = await Promise.all([
              fetchLeadIntelligence([lead.id]),
              dataStore().leadOutreach.byLead(lead.id).catch(() => []),
            ]);
            return {
              lead,
              intelligence: intel[0] ?? null,
              outreachHistory: outreach,
            };
          },
        },
        {
          name: 'updateLeadStatus',
          description: 'Update the pipeline stage or contact details of a website lead.',
          parameters: z.object({
            leadId: z.string().describe('The ID of the lead'),
            status: z.enum(['new', 'scheduled', 'proposal_sent', 'negotiating', 'signed', 'completed']).optional(),
            phone: z.string().optional(),
            company: z.string().optional(),
            scheduledCall: z.string().optional().describe('ISO timestamp of scheduled call'),
          }),
          execute: async (args: any) => {
            const leadId = String(args.leadId ?? '');
            const ok = await updateTedoraLead(leadId, {
              status: args.status,
              phone: args.phone ? String(args.phone) : undefined,
              company_name: args.company ? String(args.company) : undefined,
              scheduled_call: args.scheduledCall ? String(args.scheduledCall) : undefined,
            });
            return { success: ok, leadId, updatedStatus: args.status };
          },
        },
        {
          name: 'sendOrDraftEmailToLead',
          description:
            'Draft or send an email to a website lead, automatically logged in the CRM outreach audit trail.',
          parameters: z.object({
            leadId: z.string().describe('The ID of the lead'),
            subject: z.string().describe('Email subject line'),
            body: z.string().describe('Email body content'),
            sendDirectly: z
              .boolean()
              .optional()
              .describe('If true, attempts immediate send via connected Composio Gmail or gsend. If false, records as a draft/mailto.'),
          }),
          execute: async (args: any) => {
            const leadId = String(args.leadId ?? '');
            const lead = await getTedoraLead(leadId);
            if (!lead) return { error: `Lead not found: ${leadId}` };
            const mode = args.sendDirectly ? 'composio' : 'mailto';
            const subject = String(args.subject ?? '');
            const body = String(args.body ?? '');
            const res = await sendEmailToLead({
              leadId,
              toEmail: lead.client_email,
              subject,
              body,
              mode,
            });
            return {
              result: res,
              recipient: lead.client_email,
              subject,
            };
          },
        },
        {
          name: 'promoteLeadToClientRoster',
          description:
            'Promote a qualified website lead into the official global Client Roster (client_confirmations), enabling work requests, project setups, and retainer tracking.',
          parameters: z.object({
            leadId: z.string().describe('The ID of the lead to confirm'),
            retainer: z.boolean().optional().describe('Whether this is a retainer client'),
            slackChannel: z.string().optional().describe('Optional Slack channel name or ID'),
            supersetProject: z.string().optional().describe('Optional Superset workspace/project'),
          }),
          execute: async (args: any) => {
            try {
              const leadId = String(args.leadId ?? '');
              const client = await confirmTedoraLeadToClient(leadId, {
                retainer: Boolean(args.retainer),
                slackChannel: args.slackChannel ? String(args.slackChannel) : null,
                supersetProject: args.supersetProject ? String(args.supersetProject) : null,
              });
              return { success: true, client };
            } catch (err) {
              return { error: (err as Error).message };
            }
          },
        },
        ...prospectAndClientTools(),
        ...connectionTools(),
      ];
    },
  },
  {
    id: 'crm-pulse',
    name: 'CRM Pulse',
    description: 'Reads the pipeline from your CRM. Read-only by default.',
    departmentId: 'dept-sales',
    configured: () => envPresent('ATTIO_API_KEY'),
    async run() {
      const s = await attioStatus();
      return { ok: s.state === 'connected', summary: s.detail, data: s.meta };
    },
  },
  {
    id: 'deal-scanner',
    name: 'Deal Scanner',
    description: 'Scans inbound for sponsorship and partnership offers.',
    departmentId: 'dept-sales',
    configured: () => false,
    async run() {
      return notConfigured('The deal scanner');
    },
  },
  {
    id: 'deal-alerts',
    name: 'Deal Alerts',
    description: 'Pushes deal-closed and action-needed alerts to your chat channel.',
    departmentId: 'dept-clients',
    configured: () => false,
    async run() {
      return notConfigured('Deal alerts');
    },
  },
  // ── MARKETING / GROWTH ───────────────────────────────────────────────
  {
    id: 'team-briefing',
    name: 'Team Briefing',
    description: 'Daily digest to your media or ops lead after the last send window.',
    departmentId: 'dept-marketing-growth',
    configured: () => false,
    async run() {
      return notConfigured('The team briefing');
    },
  },
  {
    id: 'adscout',
    name: 'Ad Scout',
    description: 'Ad intelligence: brand dossiers and creative signals from an ad library.',
    departmentId: 'dept-marketing-growth',
    configured: () => envPresent('FOREPLAY_API_KEY'),
    async run() {
      const client = createForeplayClient();
      if (!client) return notConfigured('Ad Scout (FOREPLAY_API_KEY)');
      const result = await runSyncCycle(client);
      const credits = result.remainingCredits != null ? ` · ${result.remainingCredits} credits left` : '';
      return {
        ok: true,
        summary: `${result.brands} brands · ${result.adsSeen} ads · ${result.signals.length} signals (${result.apiCalls} calls${credits}) — ${result.digest.slice(0, 300)}`,
        data: result,
      };
    },
    chatTools(): LlmToolSpec[] {
      return [
        {
          name: 'brandAdDossier',
          description:
            'Build an ad dossier for a brand by domain (e.g. "example.com"): live ad count, creative velocity, formats, longest-running creative with hooks, multi-page/whitelisting signal. Read-only; costs a few ad-library API credits.',
          parameters: z.object({ domain: z.string().describe('the brand website domain') }),
          execute: async (args) => {
            const domain = typeof args.domain === 'string' ? args.domain : '';
            const client = createForeplayClient();
            if (!client) return 'Ad library not configured — set FOREPLAY_API_KEY';
            const dossier = await buildBrandDossier(client, domain);
            return dossier ? renderDossier(dossier) : `No ad-library brand profiles found for ${domain}`;
          },
        },
      ];
    },
  },
  // Content Lab (docs/projects/content-lab SPEC §8): organic content intelligence, modelled on Ad Scout
  contentLabAgent(),
  {
    id: 'shopping-agent',
    name: 'Shopping Agent',
    description:
      'Autonomous multi-site shopping agent that browses live stores via Browserbase, compares products, and adds verified items to your cart.',
    departmentId: 'dept-tech',
    configured: () => true,
    async run() {
      const [{ browserbaseStatus }, { dataStore }, { listConversationsView }] = await Promise.all([
        import('@/lib/connectors/browserbase'),
        import('@/lib/data-store'),
        import('@/lib/shopping/service'),
      ]);
      const [status, convs] = await Promise.all([
        browserbaseStatus(),
        listConversationsView(dataStore()).catch(() => []),
      ]);
      return {
        ok: status.state === 'connected',
        summary: `${status.detail} · ${convs.length} shopping thread(s)`,
        data: { browserbase: status, conversations: convs.length },
      };
    },
    chatTools(): LlmToolSpec[] {
      return [
        {
          name: 'startShoppingRun',
          description:
            'Start an autonomous multi-site shopping task (e.g., find, compare, or add products on Target, Amazon, Walmart, Best Buy, or any public online store). Returns the direct /shopping link to watch live.',
          parameters: z.object({
            query: z.string().describe('Shopping instruction or product search query'),
            conversationId: z
              .string()
              .optional()
              .describe('Optional existing shopping conversation ID to continue'),
          }),
          execute: async (args) => {
            const query = typeof args.query === 'string' ? args.query.trim() : '';
            const conversationId =
              typeof args.conversationId === 'string' ? args.conversationId.trim() : undefined;
            if (!query) return { error: 'query is required' };
            const [{ dataStore }, { sendMessage }, { runShoppingSegment }] = await Promise.all([
              import('@/lib/data-store'),
              import('@/lib/shopping/service'),
              import('@/lib/shopping/agent'),
            ]);
            const db = dataStore();
            const res = await sendMessage(db, { conversationId, text: query });
            void runShoppingSegment(db, res.runId).catch(() => {});
            return {
              ok: true,
              conversationId: res.conversationId,
              runId: res.runId,
              url: `/shopping/${res.conversationId}`,
              note: `Started shopping run. Watch live at /shopping/${res.conversationId}`,
            };
          },
        },
        {
          name: 'listShoppingConversations',
          description: 'List recent AI Shopping Agent conversations and their current status.',
          parameters: z.object({}),
          execute: async () => {
            const [{ dataStore }, { listConversationsView }] = await Promise.all([
              import('@/lib/data-store'),
              import('@/lib/shopping/service'),
            ]);
            const conversations = await listConversationsView(dataStore());
            return conversations.slice(0, 10);
          },
        },
      ];
    },
  },
];
