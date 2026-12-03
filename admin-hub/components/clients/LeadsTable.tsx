'use client';

import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import type { LeadRow, SprintApplicationRow } from '@/lib/clients-view';
import {
  LEADS_CSV_TEMPLATE,
  MAX_CSV_BYTES,
  parseLeadsCsv,
  type LeadCsvMappingPlan,
} from '@/lib/leads-csv';
import type { InsertTedoraLeadInput } from '@/lib/tedora-leads';
import { LeadFinderModal } from '@/components/clients/LeadFinderModal';
import { LeadAutopilotPanel } from '@/components/clients/LeadAutopilotPanel';
import { ClientsGoogleMap } from '@/components/clients/ClientsGoogleMap';
import { WhatsAppDraftModal } from '@/components/clients/WhatsAppDraftModal';
import type { WhatsAppProspectContext } from '@/lib/whatsapp-url';

function computeAge(iso: string): string {
  if (!iso) return 'recently';
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 21) return `${days} d`;
  return `${Math.round(days / 7)} w`;
}

const STATUS_COLOR: Record<string, string> = {
  New: '#3b82f6',
  Scheduled: '#f59e0b',
  'Proposal Sent': '#8b5cf6',
  Negotiating: '#f97316',
  Signed: '#22c55e',
  Completed: '#6b7280',
};

const PRIORITY_COLOR: Record<string, string> = {
  Hot: '#ef4444',
  Warm: '#f59e0b',
  Cold: '#3b82f6',
  New: '#6b7280',
};

const ALL_STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'proposal_sent', label: 'Proposal Sent' },
  { value: 'negotiating', label: 'Negotiating' },
  { value: 'signed', label: 'Signed' },
  { value: 'completed', label: 'Completed' },
];

const BUDGET_TIERS = [
  'Under $2,500',
  '$2,500 – $5,000',
  '$5,000 – $10,000',
  '$10,000 – $25,000',
  '$25,000 – $50,000',
  '$50,000+',
];

const TIMELINE_OPTIONS = [
  'Immediate (< 2 weeks)',
  '1 month',
  '2 – 3 months',
  'Flexible',
];

const SPRINT_STATUSES = [
  { value: 'pending', label: 'Pending Review' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'invited', label: 'Invite Sent' },
  { value: 'approved', label: 'Approved' },
  { value: 'enrolled', label: 'Enrolled' },
  { value: 'completed', label: 'Completed' },
];

const SPRINT_STATUS_COLOR: Record<string, string> = {
  pending: '#f59e0b',
  reviewed: '#3b82f6',
  contacted: '#8b5cf6',
  invited: '#ec4899',
  approved: '#06b6d4',
  enrolled: '#22c55e',
  completed: '#10b981',
};

const WA_GROUP_STATUSES = [
  { value: 'not_invited', label: 'Not Invited' },
  { value: 'link_shared', label: 'Link Shared' },
  { value: 'joined', label: 'Joined Group' },
];

const WA_GROUP_STATUS_COLOR: Record<string, string> = {
  not_invited: '#6b7280',
  link_shared: '#f59e0b',
  joined: '#22c55e',
};

export function LeadsTable({
  leads: initialLeads = [],
  sprintApplications: initialSprintApps = [],
}: {
  leads?: LeadRow[];
  sprintApplications?: SprintApplicationRow[];
}) {
  const [tab, setTab] = useState<'prospects' | 'sprint' | 'autopilot'>('prospects');
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [sprintApps, setSprintApps] = useState<SprintApplicationRow[]>(initialSprintApps);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [waTarget, setWaTarget] = useState<WhatsAppProspectContext | null>(null);

  // Sync props when server re-renders
  useEffect(() => {
    if (initialLeads.length > 0) setLeads(initialLeads);
  }, [initialLeads]);

  useEffect(() => {
    if (initialSprintApps.length > 0) setSprintApps(initialSprintApps);
  }, [initialSprintApps]);

  const fetchLatest = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await fetch('/api/leads');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.sprint_applications)) {
          const mapped = data.sprint_applications.map((a: any) => ({
            id: String(a.id),
            fullName: String(a.full_name ?? a.fullName ?? 'Anonymous'),
            whatsappNumber: String(a.whatsapp_number ?? a.whatsappNumber ?? ''),
            email: String(a.email ?? ''),
            primaryTrack: String(a.primary_track ?? a.primaryTrack ?? ''),
            skillLevel: String(a.skill_level ?? a.skillLevel ?? ''),
            primaryGoal: String(a.primary_goal ?? a.primaryGoal ?? ''),
            weeklyAvailability: String(a.weekly_availability ?? a.weeklyAvailability ?? ''),
            status: String(a.status ?? 'pending'),
            whatsappGroupStatus: String(a.whatsapp_group_status ?? a.whatsappGroupStatus ?? 'not_invited'),
            adminNotes: a.admin_notes ?? a.adminNotes ?? null,
            createdAt: String(a.created_at ?? a.createdAt ?? ''),
            age: a.created_at ? computeAge(a.created_at) : 'recently',
          }));
          setSprintApps(mapped);
        }
        if (Array.isArray(data.leads) && data.leads.length > 0) {
          const mappedLeads = data.leads.map((l: any) => ({
            id: String(l.id),
            name: String(l.client_name ?? l.name ?? 'Prospect'),
            email: String(l.client_email ?? l.email ?? ''),
            phone: l.phone ? String(l.phone) : null,
            address: l.address ?? null,
            latitude: typeof l.latitude === 'number' ? l.latitude : null,
            longitude: typeof l.longitude === 'number' ? l.longitude : null,
            company: l.company_name ?? l.company ?? null,
            problem: l.problem_statement ?? l.problem ?? '',
            budget: l.budget_range ?? l.budget ?? null,
            timeline: l.timeline ?? null,
            status: String(l.status ?? 'new'),
            proposalSent: Boolean(l.proposal_sent ?? l.proposalSent),
            scheduledCall: l.scheduled_call ?? l.scheduledCall ?? null,
            priority: (l.priority ?? 'New') as 'Hot' | 'Warm' | 'Cold' | 'New',
            createdAt: String(l.created_at ?? l.createdAt ?? ''),
            age: l.created_at ? computeAge(l.created_at) : 'recently',
          }));
          setLeads(mappedLeads);
        }
      }
    } catch (err) {
      console.warn('[LeadsTable] client fetch failed:', err);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Auto-fetch if initial sprint applications is empty on mount
  useEffect(() => {
    if (initialSprintApps.length === 0) {
      fetchLatest();
    }
  }, [fetchLatest, initialSprintApps.length]);

  // Triage filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showFinderModal, setShowFinderModal] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const updateLeadInState = (id: string, updates: Partial<LeadRow>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const removeLeadFromState = (id: string) => {
    setLeads((prev) => prev.filter((l) => l.id !== id));
  };

  const updateSprintAppInState = (id: string, updates: Partial<SprintApplicationRow>) => {
    setSprintApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
    );
  };

  // Filtered prospects
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && l.priority.toLowerCase() !== priorityFilter.toLowerCase()) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesName = l.name.toLowerCase().includes(q);
        const matchesEmail = l.email.toLowerCase().includes(q);
        const matchesCompany = (l.company || '').toLowerCase().includes(q);
        const matchesProblem = (l.problem || '').toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesCompany && !matchesProblem) return false;
      }
      return true;
    });
  }, [leads, statusFilter, priorityFilter, search]);

  // Counts for triage pills
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: leads.length };
    for (const l of leads) {
      counts[l.status] = (counts[l.status] || 0) + 1;
    }
    return counts;
  }, [leads]);

  return (
    <section className="mt-8">
      {/* Top Header & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-[var(--color-border,#2a2a2a)]">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-[var(--color-text,#f4f5f7)]">
              Client Prospects & Triage
            </h2>
            <div className="flex items-center rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#141519)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('prospects')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition-all ${
                  tab === 'prospects'
                    ? 'bg-[var(--surface,#1f2026)] text-[var(--color-text,#f4f5f7)] shadow-sm'
                    : 'text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]'
                }`}
              >
                <span>Prospective Clients</span>
                <span className="rounded-full bg-blue-500/20 text-blue-400 px-1.5 py-0.2 text-[10px] tabular-nums font-semibold">
                  {leads.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('sprint')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition-all ${
                  tab === 'sprint'
                    ? 'bg-[var(--surface,#1f2026)] text-[var(--color-text,#f4f5f7)] shadow-sm'
                    : 'text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]'
                }`}
              >
                <span>Sprint Cohort</span>
                <span className="rounded-full bg-amber-500/20 text-amber-400 px-1.5 py-0.2 text-[10px] tabular-nums font-semibold">
                  {sprintApps.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('autopilot')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition-all ${
                  tab === 'autopilot'
                    ? 'bg-[var(--surface,#1f2026)] text-[var(--color-text,#f4f5f7)] shadow-sm'
                    : 'text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]'
                }`}
              >
                <span>Daily Auto-Finder</span>
              </button>
            </div>
          </div>
          <p className="text-xs text-[var(--color-muted,#888)] mt-1">
            {tab === 'prospects'
              ? 'Triage prospective clients, manage discovery pipelines, and send proposals directly from your dashboard.'
              : tab === 'sprint'
                ? 'Cohort applicants from the Sprint intake form. Manage participant tracks, WhatsApp status, and enrollment.'
                : 'Scheduled daily AI prospecting calibrated against your converting CRM and Inbox winners.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchLatest}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#141519)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)] hover:bg-[var(--surface,#1f2026)] transition-all disabled:opacity-50"
            title="Refresh submissions"
          >
            <svg
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
          {tab === 'prospects' && (
            <>
              <button
                type="button"
                onClick={() => setShowFinderModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/25 transition-colors"
                title="Discover and audit ICP leads automatically"
              >
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1010.5 18a7.5 7.5 0 006.15-3.35z"
                  />
                </svg>
                <span>Find Leads</span>
              </button>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#141519)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--surface,#1f2026)] transition-colors"
                title="Upload a CSV file of leads"
              >
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
                <span>Upload CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent,#3b82f6)] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
              >
                <span>+ Add Prospect</span>
              </button>
            </>
          )}
        </div>
      </div>

      {importNotice && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          <span>{importNotice}</span>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="text-emerald-300/80 hover:text-emerald-200 text-xs"
            aria-label="Dismiss import notice"
          >
            x
          </button>
        </div>
      )}

      {tab === 'prospects' ? (
        <div>
          <ClientsGoogleMap
            leads={leads}
            onOpenWhatsApp={setWaTarget}
            onLeadLocated={(id, geo) => updateLeadInState(id, geo)}
            onBatchLocated={(updates) => {
              const byId = new Map(updates.map((u) => [u.id, u]));
              setLeads((prev) =>
                prev.map((l) => {
                  const hit = byId.get(l.id);
                  return hit ? { ...l, ...hit } : l;
                }),
              );
            }}
          />

          {/* Triage & Search Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            {/* Stage filter pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'all', label: 'All Prospects' },
                { id: 'new', label: 'Needs Triage' },
                { id: 'scheduled', label: 'Scheduled' },
                { id: 'proposal_sent', label: 'Proposal Sent' },
                { id: 'negotiating', label: 'Negotiating' },
                { id: 'signed', label: 'Signed' },
              ].map((s) => {
                const count = statusCounts[s.id] || 0;
                const isActive = statusFilter === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStatusFilter(s.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--surface-2,#1e2026)] border border-[var(--color-border,#3a3a3a)] text-[var(--color-text,#f4f5f7)]'
                        : 'text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)] hover:bg-[var(--surface-2,#16171b)]'
                    }`}
                  >
                    <span>{s.label}</span>
                    <span className="text-[10px] tabular-nums opacity-70 font-mono">({count})</span>
                  </button>
                );
              })}
            </div>

            {/* Search & Priority Filter */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, company, email..."
                className="rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] px-2.5 py-1 text-xs text-[var(--color-text,#f4f5f7)] placeholder-[var(--color-muted,#666)] w-48 sm:w-60"
              />

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] px-2 py-1 text-xs font-medium text-[var(--color-text,#f4f5f7)] cursor-pointer"
              >
                <option value="all">All Priorities</option>
                <option value="hot">🔥 Hot</option>
                <option value="warm">⚡ Warm</option>
                <option value="cold">❄️ Cold</option>
              </select>
            </div>
          </div>

          {/* Prospects Table */}
          <div className="overflow-x-auto rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border,#2a2a2a)] text-left text-xs uppercase tracking-wider text-[var(--color-muted,#888)] bg-[var(--surface-2,rgba(255,255,255,0.02))]">
                  <th className="px-3 py-2.5 font-medium">Prospect & Contact</th>
                  <th className="px-3 py-2.5 font-medium">Company</th>
                  <th className="px-3 py-2.5 font-medium">Budget & Timeline</th>
                  <th className="px-3 py-2.5 font-medium">Triage Stage</th>
                  <th className="px-3 py-2.5 font-medium">Priority</th>
                  <th className="px-3 py-2.5 font-medium text-right">Age</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <div className="mx-auto max-w-md flex flex-col items-center">
                        <div className="w-10 h-10 rounded-full border border-[var(--color-border,#2a2a2a)] flex items-center justify-center mb-3 text-[var(--color-muted,#888)]">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <line x1="19" y1="8" x2="19" y2="14" />
                            <line x1="22" y1="11" x2="16" y2="11" />
                          </svg>
                        </div>
                        <div className="text-sm font-medium text-[var(--text,#f4f5f7)] mb-1">
                          {leads.length === 0 ? 'No prospective clients yet' : 'No prospects match the filter'}
                        </div>
                        <p className="text-xs text-[var(--color-muted,#888)] leading-relaxed mb-3">
                          {leads.length === 0
                            ? 'Capture inbound prospects automatically from your website, or click "+ Add Prospect" to manually triage referrals and new sales opportunities.'
                            : 'Try adjusting your status filter or search query.'}
                        </p>
                        {leads.length === 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAddModal(true)}
                            className="rounded bg-[var(--color-accent,#3b82f6)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                          >
                            + Add Your First Prospect
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => (
                    <ProspectRowItem
                      key={lead.id}
                      lead={lead}
                      isExpanded={expanded === lead.id}
                      onToggle={() => setExpanded(expanded === lead.id ? null : lead.id)}
                      onUpdate={(updates) => updateLeadInState(lead.id, updates)}
                      onDelete={() => removeLeadFromState(lead.id)}
                      onOpenWhatsApp={setWaTarget}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'sprint' ? (
        /* Sprint Applications Table */
        <div className="overflow-x-auto rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border,#2a2a2a)] text-left text-xs uppercase tracking-wider text-[var(--color-muted,#888)] bg-[var(--surface-2,rgba(255,255,255,0.02))]">
                <th className="px-3 py-2.5 font-medium">Applicant & WhatsApp</th>
                <th className="px-3 py-2.5 font-medium">Track</th>
                <th className="px-3 py-2.5 font-medium">Skill & Commitment</th>
                <th className="px-3 py-2.5 font-medium">Application Status</th>
                <th className="px-3 py-2.5 font-medium">WhatsApp Group</th>
                <th className="px-3 py-2.5 font-medium text-right">Age</th>
              </tr>
            </thead>
            <tbody>
              {sprintApps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="mx-auto max-w-md flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full border border-[var(--color-border,#2a2a2a)] flex items-center justify-center mb-3 text-[var(--color-muted,#888)]">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                        </svg>
                      </div>
                      <div className="text-sm font-medium text-[var(--text,#f4f5f7)] mb-1">
                        No sprint applications yet
                      </div>
                      <p className="text-xs text-[var(--color-muted,#888)] leading-relaxed">
                        When candidates apply for the cohort sprint on your site, their submissions appear here in real time.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                sprintApps.map((app) => (
                  <SprintApplicationRowItem
                    key={app.id}
                    app={app}
                    isExpanded={expanded === app.id}
                    onToggle={() => setExpanded(expanded === app.id ? null : app.id)}
                    onUpdate={(updates) => updateSprintAppInState(app.id, updates)}
                    onOpenWhatsApp={setWaTarget}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <LeadAutopilotPanel
          onLeadsSaved={() => void fetchLatest()}
          onOpenWhatsApp={setWaTarget}
        />
      )}

      {/* Add Prospect Modal */}
      {showAddModal && (
        <AddProspectModal
          onClose={() => setShowAddModal(false)}
          onCreated={(newLead) => {
            setLeads((prev) => [newLead, ...prev]);
            setShowAddModal(false);
          }}
        />
      )}

      {/* Upload CSV Modal */}
      {showImportModal && (
        <ImportCsvModal
          onClose={() => setShowImportModal(false)}
          onImported={(newLeads, summary) => {
            if (newLeads.length > 0) {
              setLeads((prev) => [...newLeads, ...prev]);
            }
            setImportNotice(summary);
            setShowImportModal(false);
          }}
        />
      )}

      {/* Autonomous Lead Finder Modal */}
      {showFinderModal && (
        <LeadFinderModal
          onClose={() => setShowFinderModal(false)}
          onOpenWhatsApp={setWaTarget}
          onSaved={(newLeads, summary) => {
            if (newLeads.length > 0) {
              setLeads((prev) => [...newLeads, ...prev]);
            }
            setImportNotice(summary);
            setShowFinderModal(false);
          }}
        />
      )}

      <WhatsAppDraftModal
        target={waTarget}
        onClose={() => setWaTarget(null)}
        onSent={() => {
          if (waTarget?.leadId) {
            updateLeadInState(waTarget.leadId, { proposalSent: true });
          }
        }}
      />
    </section>
  );
}

function ProspectRowItem({
  lead,
  isExpanded,
  onToggle,
  onUpdate,
  onDelete,
  onOpenWhatsApp,
}: {
  lead: LeadRow;
  isExpanded: boolean;
  onToggle: () => void;
  onUpdate: (updates: Partial<LeadRow>) => void;
  onDelete: () => void;
  onOpenWhatsApp: (target: WhatsAppProspectContext) => void;
}) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState<'intro' | 'proposal' | 'followup' | 'custom'>('intro');
  const [emailSubject, setEmailSubject] = useState(`Discovery & Technical Scope for ${lead.company || lead.name}`);
  const [emailBody, setEmailBody] = useState(
    `Hi ${lead.name},\n\nThank you for reaching out to Tedora regarding your project. I reviewed your problem statement:\n\n"${lead.problem ?? ''}"\n\nI would love to set up a quick 15-minute discovery call this week to walk through how we can architect and execute this within your timeline and budget (${lead.budget ?? 'scope'}).\n\nWhat day works best for you?\n\nBest regards,\nTedora Team`
  );
  const [emailSending, setEmailSending] = useState(false);
  const [emailResult, setEmailResult] = useState<string | null>(null);

  const [confirming, setConfirming] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(lead.status === 'signed');

  const [editingContact, setEditingContact] = useState(false);
  const [editPhone, setEditPhone] = useState(lead.phone || '');
  const [editCompany, setEditCompany] = useState(lead.company || '');
  const [editBudget, setEditBudget] = useState(lead.budget || '');
  const [editTimeline, setEditTimeline] = useState(lead.timeline || '');
  const [savingContact, setSavingContact] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Template switch helper
  const handleTemplateSelect = (tmpl: 'intro' | 'proposal' | 'followup' | 'custom') => {
    setEmailTemplate(tmpl);
    if (tmpl === 'intro') {
      setEmailSubject(`Discovery & Technical Scope for ${lead.company || lead.name}`);
      setEmailBody(
        `Hi ${lead.name},\n\nThank you for reaching out to Tedora regarding your project. I reviewed your problem statement:\n\n"${lead.problem ?? ''}"\n\nI would love to set up a quick 15-minute discovery call this week to walk through how we can architect and execute this within your timeline and budget (${lead.budget ?? 'scope'}).\n\nWhat day works best for you?\n\nBest regards,\nTedora Team`
      );
    } else if (tmpl === 'proposal') {
      setEmailSubject(`Project Proposal & Architecture Spec: ${lead.company || lead.name}`);
      setEmailBody(
        `Hi ${lead.name},\n\nFollowing up on our discussions, here is the technical scope and proposed deliverable milestones for ${lead.company || 'your project'}.\n\nOur team is prepared to begin immediately. Please let me know if you would like any adjustments to the scope before we finalize the engagement.\n\nBest regards,\nTedora Team`
      );
    } else if (tmpl === 'followup') {
      setEmailSubject(`Checking in on proposal: ${lead.company || lead.name}`);
      setEmailBody(
        `Hi ${lead.name},\n\nHope your week is going well! I wanted to check in regarding the proposal we sent over. Do you have any questions on the architecture, milestones, or timeline?\n\nHappy to hop on a quick call if helpful.\n\nBest regards,\nTedora Team`
      );
    } else {
      setEmailSubject('');
      setEmailBody('');
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, status: newStatus }),
      });
      if (res.ok) {
        const found = ALL_STATUSES.find((s) => s.value === newStatus);
        onUpdate({
          status: newStatus,
          statusLabel: found ? found.label : newStatus,
        });
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const handlePriorityCycle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const cycle: Record<string, string> = { Hot: 'Warm', Warm: 'Cold', Cold: 'Hot', New: 'Hot' };
    const next = cycle[lead.priority] || 'Hot';
    onUpdate({ priority: next });
    try {
      await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, priority_label: next }),
      });
    } catch {}
  };

  const handleSaveContact = async () => {
    setSavingContact(true);
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: lead.id,
          phone: editPhone.trim() || null,
          company_name: editCompany.trim() || null,
          budget_range: editBudget.trim() || null,
          timeline: editTimeline.trim() || null,
        }),
      });
      if (res.ok) {
        onUpdate({
          phone: editPhone.trim() || null,
          company: editCompany.trim() || null,
          budget: editBudget.trim() || null,
          timeline: editTimeline.trim() || null,
        });
        setEditingContact(false);
      }
    } catch (err) {
      console.error('Failed to save contact:', err);
    } finally {
      setSavingContact(false);
    }
  };

  const handleSendEmail = async (mode?: 'composio' | 'mailto') => {
    setEmailSending(true);
    setEmailResult(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: emailSubject,
          body: emailBody,
          mode,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        if (data.mode === 'sent') {
          setEmailResult('✓ Email sent directly via connected Composio account.');
        } else if (data.mode === 'drafted') {
          setEmailResult('✓ Email draft created and queued.');
        } else if (data.mode === 'mailto' && data.mailtoUrl) {
          window.open(data.mailtoUrl, '_blank');
          setEmailResult('✓ Opened in mail client & logged to CRM history.');
        }
        onUpdate({ proposalSent: true });
      } else {
        setEmailResult(`Send failed: ${data.error || 'unknown error'}`);
      }
    } catch (err) {
      setEmailResult(`Failed: ${(err as Error).message}`);
    } finally {
      setEmailSending(false);
    }
  };

  const handleConfirmToRoster = async () => {
    setConfirming(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retainer: false }),
      });
      if (res.ok) {
        setIsConfirmed(true);
        onUpdate({ status: 'signed', statusLabel: 'Signed' });
      }
    } catch (err) {
      console.error('Failed to confirm lead to roster:', err);
    } finally {
      setConfirming(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete prospective client ${lead.name}?`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/leads?id=${encodeURIComponent(lead.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onDelete();
      }
    } catch (err) {
      console.error('Failed to delete lead:', err);
    } finally {
      setDeleting(false);
    }
  };

  const cleanPhone = (lead.phone || '').replace(/[^0-9]/g, '');
  const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}` : null;

  return (
    <>
      <tr
        className="border-b border-[var(--color-border,#2a2a2a)] hover:bg-[var(--color-hover,#1a1a1a)] cursor-pointer transition-colors"
        onClick={onToggle}
      >
        <td className="px-3 py-2.5">
          <div className="font-medium text-[var(--color-text,#f4f5f7)] flex items-center gap-1.5">
            <span>{lead.name}</span>
            {lead.proposalSent && (
              <span className="text-[10px] px-1 py-0.2 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">
                P-Sent
              </span>
            )}
          </div>
          <div className="text-xs text-[var(--color-muted,#888)] flex items-center gap-2 mt-0.5">
            {lead.email ? (
              <span className="hover:text-blue-400">{lead.email}</span>
            ) : (
              <span className="text-[var(--color-muted,#666)]">No email</span>
            )}
            {lead.phone && (
              <>
                <span>·</span>
                {waUrl ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Draft personalized WhatsApp message with AI"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      if (!lead.phone) return;
                      onOpenWhatsApp({
                        leadId: lead.id,
                        kind: 'prospect',
                        name: lead.name,
                        phone: lead.phone,
                        email: lead.email,
                        company: lead.company,
                        problem: lead.problem,
                        goals: lead.goals,
                        budget: lead.budget,
                        timeline: lead.timeline,
                        address: lead.address,
                        status: lead.status,
                        priority: lead.priority,
                      });
                    }}
                    className="text-emerald-400 hover:underline"
                  >
                    💬 {lead.phone}
                  </a>
                ) : (
                  <span>{lead.phone}</span>
                )}
              </>
            )}
          </div>
        </td>
        <td className="px-3 py-2.5 text-[var(--color-muted,#ccc)] text-xs">
          {lead.company ? (
            <span className="font-medium text-[var(--color-text,#f4f5f7)]">{lead.company}</span>
          ) : (
            <span className="text-[var(--color-muted,#666)]">—</span>
          )}
        </td>
        <td className="px-3 py-2.5 text-xs text-[var(--color-muted,#ccc)]">
          <div className="font-medium text-[var(--color-text,#f4f5f7)]">{lead.budget || '—'}</div>
          {lead.timeline && <div className="text-[11px] text-[var(--color-muted,#888)]">{lead.timeline}</div>}
        </td>
        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
          <select
            value={lead.status}
            onChange={(e) => void handleStatusChange(e.target.value)}
            className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-xs font-medium cursor-pointer"
            style={{
              color: STATUS_COLOR[lead.statusLabel] ?? '#6b7280',
            }}
          >
            {ALL_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </td>
        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={handlePriorityCycle}
            title="Click to change priority"
            className="inline-block rounded px-2 py-0.5 text-xs font-medium cursor-pointer hover:opacity-80 transition-opacity"
            style={{
              backgroundColor: `${PRIORITY_COLOR[lead.priority] ?? '#6b7280'}20`,
              color: PRIORITY_COLOR[lead.priority] ?? '#6b7280',
              border: `1px solid ${PRIORITY_COLOR[lead.priority] ?? '#6b7280'}40`,
            }}
          >
            {lead.priority === 'Hot' ? '🔥 Hot' : lead.priority === 'Warm' ? '⚡ Warm' : lead.priority === 'Cold' ? '❄️ Cold' : lead.priority}
          </button>
        </td>
        <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-muted,#888)] text-xs">
          {lead.age}
        </td>
      </tr>

      {isExpanded && (
        <tr className="border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#15161a)]">
          <td colSpan={6} className="px-5 py-4">
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Prospect Details */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
                    Project Problem & Goals
                  </div>
                  <Detail label="Problem Statement" value={lead.problem || 'Not specified'} />
                  {lead.goals && <Detail label="Project Goals" value={lead.goals} />}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <Detail label="Budget Range" value={lead.budget || 'Not specified'} />
                    <Detail label="Target Timeline" value={lead.timeline || 'Not specified'} />
                  </div>
                </div>

                {/* Quick Actions & Triage Operations */}
                <div className="space-y-3 md:border-l md:border-[var(--color-border,#2a2a2a)] md:pl-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
                    Prospect Operations & Outreach
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEmailOpen(!emailOpen)}
                      className={`rounded border border-[var(--color-border,#2a2a2a)] px-3 py-1.5 text-xs font-medium transition-colors ${
                        emailOpen
                          ? 'bg-[var(--color-accent,#3b82f6)] text-white'
                          : 'bg-[var(--surface,#18191d)] text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)]'
                      }`}
                    >
                      ✉️ {emailOpen ? 'Close Email' : 'Send Email'}
                    </button>

                    {waUrl && lead.phone && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenWhatsApp({
                            leadId: lead.id,
                            kind: 'prospect',
                            name: lead.name,
                            phone: lead.phone!,
                            email: lead.email,
                            company: lead.company,
                            problem: lead.problem,
                            goals: lead.goals,
                            budget: lead.budget,
                            timeline: lead.timeline,
                            address: lead.address,
                            status: lead.status,
                            priority: lead.priority,
                          })
                        }
                        className="rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 px-3 py-1.5 text-xs font-medium hover:bg-emerald-500/20 transition-colors inline-flex items-center gap-1"
                      >
                        Message via WhatsApp
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setEditingContact(!editingContact)}
                      className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] transition-colors"
                    >
                      {editingContact ? 'Cancel' : 'Edit Details'}
                    </button>

                    <button
                      type="button"
                      disabled={confirming || isConfirmed}
                      onClick={() => void handleConfirmToRoster()}
                      className="rounded bg-[var(--color-green,#22c55e)]/10 text-[var(--color-green,#22c55e)] border border-[var(--color-green,#22c55e)]/30 px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-green,#22c55e)]/20 transition-colors disabled:opacity-50"
                    >
                      {isConfirmed ? '✓ Confirmed on Roster' : confirming ? 'Confirming...' : 'Promote to Roster'}
                    </button>

                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDelete()}
                      className="rounded border border-red-500/20 bg-red-500/10 text-red-400 px-2.5 py-1.5 text-xs font-medium hover:bg-red-500/20 transition-colors"
                      title="Delete prospect"
                    >
                      {deleting ? '...' : 'Delete'}
                    </button>
                  </div>

                  {editingContact && (
                    <div className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-3 space-y-2 mt-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Company</label>
                          <input
                            type="text"
                            value={editCompany}
                            onChange={(e) => setEditCompany(e.target.value)}
                            placeholder="Acme Corp"
                            className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Phone / WhatsApp</label>
                          <input
                            type="text"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            placeholder="+254 712 345678"
                            className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Budget Range</label>
                          <input
                            type="text"
                            value={editBudget}
                            onChange={(e) => setEditBudget(e.target.value)}
                            placeholder="$5,000 – $10,000"
                            className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Timeline</label>
                          <input
                            type="text"
                            value={editTimeline}
                            onChange={(e) => setEditTimeline(e.target.value)}
                            placeholder="1 month"
                            className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingContact}
                        onClick={() => void handleSaveContact()}
                        className="rounded bg-[var(--surface-2,#18191d)] border border-[var(--color-border,#2a2a2a)] px-3 py-1 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)]"
                      >
                        {savingContact ? 'Saving...' : 'Save Updates'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Rich In-Dashboard Email Composer */}
              {emailOpen && (
                <div className="rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-4 space-y-3 mt-1">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-border,#2a2a2a)] pb-2.5">
                    <div>
                      <span className="text-xs font-semibold text-[var(--color-text,#f4f5f7)]">
                        Dispatch Email to {lead.name}
                      </span>
                      <span className="text-xs text-[var(--color-muted,#888)] ml-2">({lead.email})</span>
                    </div>

                    {/* Email Templates Picker */}
                    <div className="flex items-center gap-1 text-xs">
                      <span className="text-[11px] uppercase tracking-wider text-[var(--color-muted,#888)] mr-1">
                        Template:
                      </span>
                      {[
                        { id: 'intro', label: '1. Discovery Call' },
                        { id: 'proposal', label: '2. Proposal' },
                        { id: 'followup', label: '3. Follow-up' },
                        { id: 'custom', label: 'Custom' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleTemplateSelect(t.id as any)}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                            emailTemplate === t.id
                              ? 'bg-[var(--surface-2,#22242c)] text-white border border-[var(--color-border,#444)]'
                              : 'text-[var(--color-muted,#888)] hover:text-white'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Subject Line</label>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Message Body</label>
                    <textarea
                      rows={7}
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-2 text-xs text-[var(--color-text,#f4f5f7)] font-mono leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-[var(--color-border,#2a2a2a)]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={emailSending}
                        onClick={() => void handleSendEmail('composio')}
                        className="rounded bg-[var(--color-accent,#3b82f6)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        {emailSending ? 'Sending...' : 'Send via Connected Email'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendEmail('mailto')}
                        className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)]"
                      >
                        Open in Mail Client
                      </button>
                    </div>

                    {emailResult && (
                      <span className="text-xs text-emerald-400 font-medium">{emailResult}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function AddProspectModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (newLead: LeadRow) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [budget, setBudget] = useState(BUDGET_TIERS[2]);
  const [timeline, setTimeline] = useState(TIMELINE_OPTIONS[0]);
  const [problem, setProblem] = useState('');
  const [priority, setPriority] = useState<'Hot' | 'Warm' | 'Cold'>('Warm');
  const [status, setStatus] = useState('new');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Name and Email are required.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: name.trim(),
          client_email: email.trim(),
          company_name: company.trim() || null,
          phone: phone.trim() || null,
          budget_range: budget,
          timeline: timeline,
          problem_statement: problem.trim() || null,
          priority_label: priority,
          status: status,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to create prospective client');
      }

      const l = data.lead;
      const newLeadRow: LeadRow = {
        id: l.id,
        name: l.client_name,
        email: l.client_email,
        company: l.company_name,
        phone: l.phone,
        address: l.address ?? null,
        latitude: typeof l.latitude === 'number' ? l.latitude : null,
        longitude: typeof l.longitude === 'number' ? l.longitude : null,
        goals: l.goals,
        problem: l.problem_statement,
        budget: l.budget_range,
        timeline: l.timeline,
        status: l.status,
        statusLabel: ALL_STATUSES.find((s) => s.value === l.status)?.label || l.status,
        priority: priority,
        aiScore: priority === 'Hot' ? 85 : priority === 'Warm' ? 60 : 30,
        proposalSent: false,
        createdAt: l.created_at,
        age: 'just now',
      };

      onCreated(newLeadRow);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 border-b border-[var(--color-border,#2a2a2a)] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text,#f4f5f7)]">
              Add New Prospective Client
            </h3>
            <p className="text-xs text-[var(--color-muted,#888)] mt-0.5">
              Enter inquiry details, initial priority, and budget scope to begin triage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--color-muted,#888)] hover:text-white text-sm"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-md bg-red-500/10 border border-red-500/20 p-2.5 text-xs text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Prospect Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sarah Jenkins"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sarah@company.com"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Company / Organization
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Acme Labs Ltd"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Phone / WhatsApp
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+254 712 345678"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Budget Tier
              </label>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              >
                {BUDGET_TIERS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Target Timeline
              </label>
              <select
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              >
                {TIMELINE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              >
                <option value="Hot">🔥 Hot (High Value / Urgent)</option>
                <option value="Warm">⚡ Warm (Good Fit / Evaluating)</option>
                <option value="Cold">❄️ Cold (Early Inquiry / Unqualified)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                Initial Stage
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
              >
                <option value="new">New (Needs Triage)</option>
                <option value="scheduled">Discovery Call Scheduled</option>
                <option value="proposal_sent">Proposal Sent</option>
                <option value="negotiating">Negotiating</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
              Project Scope / Problem Statement
            </label>
            <textarea
              rows={3}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="Describe their requirements, business challenges, or desired deliverables..."
              className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-2 text-xs text-[var(--color-text,#f4f5f7)] placeholder-[var(--color-muted,#666)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-border,#2a2a2a)]">
            <button
              type="button"
              onClick={onClose}
              className="rounded px-3 py-1.5 text-xs text-[var(--color-muted,#888)] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-[var(--color-accent,#3b82f6)] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'Creating...' : 'Add Prospect'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type CsvImportPreviewState = {
  headerOnly: boolean;
  message?: string;
  mapping: LeadCsvMappingPlan;
  totalRows: number;
  validCount: number;
  duplicateEmailsInFile: number;
  skippedInvalid: number;
  preview: InsertTedoraLeadInput[];
  errors: Array<{ row: number; reason: string }>;
  detectedColumns: string[];
};

const MAPPABLE_FIELDS: Array<{ key: keyof LeadCsvMappingPlan; label: string }> = [
  { key: 'client_name', label: 'Name' },
  { key: 'first_name', label: 'First Name' },
  { key: 'last_name', label: 'Last Name' },
  { key: 'client_email', label: 'Email' },
  { key: 'company_name', label: 'Company' },
  { key: 'phone', label: 'Phone' },
  { key: 'budget_range', label: 'Budget' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'goals', label: 'Goals' },
  { key: 'problem_statement', label: 'Notes' },
  { key: 'status', label: 'Stage' },
];

function ImportCsvModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (newLeads: LeadRow[], summary: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CsvImportPreviewState | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runPreview = async (file: File, nextUseAi: boolean) => {
    setError(null);
    setAnalyzing(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('mode', 'preview');
      form.append('useAi', String(nextUseAi));

      const res = await fetch('/api/leads/import', {
        method: 'POST',
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setPreview({
          headerOnly: Boolean(data.headerOnly),
          message: typeof data.message === 'string' ? data.message : undefined,
          mapping: data.mapping,
          totalRows: Number(data.totalRows ?? 0),
          validCount: Number(data.validCount ?? 0),
          duplicateEmailsInFile: Number(data.duplicateEmailsInFile ?? 0),
          skippedInvalid: Number(data.skippedInvalid ?? 0),
          preview: Array.isArray(data.preview) ? data.preview : [],
          errors: Array.isArray(data.errors) ? data.errors : [],
          detectedColumns: Array.isArray(data.detectedColumns) ? data.detectedColumns : [],
        });
        return;
      }
      throw new Error(data?.error || 'Preview failed');
    } catch {
      // Fallback cleanly to in-browser heuristic parsing if preview request fails
      const text = await file.text();
      const local = parseLeadsCsv(text);
      setPreview({
        headerOnly: local.headerOnly,
        message: local.headerOnly
          ? 'This CSV file contains column headers but 0 lead rows. Export a CSV with at least one lead row and try again.'
          : undefined,
        mapping: local.mapping,
        totalRows: local.totalRows,
        validCount: local.leads.length,
        duplicateEmailsInFile: local.duplicateEmailsInFile,
        skippedInvalid: local.skipped.length,
        preview: local.leads.slice(0, 8),
        errors: local.skipped.slice(0, 20),
        detectedColumns: local.detectedColumns,
      });
      if (!local.headerOnly && local.leads.length === 0) {
        setError('No valid leads found. Ensure each row has an email, name, company, or phone.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFile = async (file: File | null) => {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      setPreview(null);
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setError(`File exceeds ${Math.round(MAX_CSV_BYTES / (1024 * 1024))} MB limit.`);
      return;
    }
    setSelectedFile(file);
    await runPreview(file, useAi);
  };

  const handleToggleAi = (next: boolean) => {
    setUseAi(next);
    if (selectedFile) {
      void runPreview(selectedFile, next);
    }
  };

  const downloadSample = () => {
    const blob = new Blob([LEADS_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leads-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !preview || preview.validCount === 0) return;

    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', selectedFile);
      form.append('skipDuplicates', String(skipDuplicates));
      form.append('useAi', String(useAi));

      const res = await fetch('/api/leads/import', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to import CSV leads');
      }

      const importedRows: LeadRow[] = (Array.isArray(data.leads) ? data.leads : []).map((l: any) => ({
        id: String(l.id),
        name: String(l.client_name ?? 'Prospect'),
        email: String(l.client_email ?? ''),
        company: l.company_name ?? null,
        phone: l.phone ?? null,
        address: l.address ?? null,
        latitude: typeof l.latitude === 'number' ? l.latitude : null,
        longitude: typeof l.longitude === 'number' ? l.longitude : null,
        goals: l.goals ?? null,
        problem: l.problem_statement ?? null,
        budget: l.budget_range ?? null,
        timeline: l.timeline ?? null,
        status: String(l.status ?? 'new'),
        statusLabel: ALL_STATUSES.find((s) => s.value === l.status)?.label || String(l.status ?? 'New'),
        priority: 'New',
        aiScore: 0,
        proposalSent: Boolean(l.proposal_sent),
        createdAt: String(l.created_at ?? new Date().toISOString()),
        age: 'just now',
      }));

      const parts = [
        `Imported ${data.importedCount ?? importedRows.length} lead${(data.importedCount ?? importedRows.length) === 1 ? '' : 's'}`,
      ];
      if (data.mapping?.source === 'ai') parts.push('AI mapped');
      const dupes = Number(data.skippedExisting ?? 0) + Number(data.duplicateEmailsInFile ?? 0);
      if (dupes > 0) parts.push(`${dupes} duplicate${dupes === 1 ? '' : 's'} skipped`);
      if (Number(data.skippedInvalid ?? 0) > 0) {
        parts.push(`${data.skippedInvalid} invalid row${data.skippedInvalid === 1 ? '' : 's'} skipped`);
      }

      onImported(importedRows, parts.join(' · '));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const blankFields = preview
    ? MAPPABLE_FIELDS.filter((f) => !preview.mapping[f.key]).map((f) => f.label)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-xl border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 border-b border-[var(--color-border,#2a2a2a)] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text,#f4f5f7)]">
              Upload CSV Lead List
            </h3>
            <p className="text-xs text-[var(--color-muted,#888)] mt-0.5">
              Smart AI Agent maps your CSV headers into lead fields automatically, preserves extra outreach context, and leaves uncaptured fields blank.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--color-muted,#888)] hover:text-white text-sm"
            aria-label="Close CSV upload modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="rounded-md bg-red-500/10 border border-red-500/20 p-2.5 text-xs text-red-400">
              {error}
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0] ?? null;
              void handleFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-lg border border-dashed p-5 text-center transition-colors ${
              dragging
                ? 'border-[var(--color-accent,#3b82f6)] bg-blue-500/10'
                : 'border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] hover:border-[var(--color-muted,#666)]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-xs font-medium text-[var(--color-text,#f4f5f7)]">
              {selectedFile ? selectedFile.name : 'Click to choose a .csv file or drag and drop'}
            </p>
            <p className="mt-1 text-[11px] text-[var(--color-muted,#888)]">
              {selectedFile
                ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB`
                : 'Any CRM / outreach CSV · Up to 2,000 rows · 5 MB max'}
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 text-[var(--color-text,#f4f5f7)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useAi}
                onChange={(e) => handleToggleAi(e.target.checked)}
                className="rounded border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)]"
              />
              <span>Smart AI Agent mapping (fills relevant CSV columns &amp; leaves uncaptured fields blank)</span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-[var(--color-muted,#888)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)]"
                />
                <span>Skip leads whose email already exists in database</span>
              </label>
              <button
                type="button"
                onClick={downloadSample}
                className="text-[11px] font-medium text-blue-400 hover:underline"
              >
                Download sample CSV
              </button>
            </div>
          </div>

          {analyzing && (
            <div className="rounded-md border border-blue-500/25 bg-blue-500/10 px-3 py-2 text-xs text-blue-300">
              {useAi ? 'AI Agent analyzing CSV columns...' : 'Analyzing CSV columns...'}
            </div>
          )}

          {!analyzing && preview && (
            <div className="space-y-3">
              {preview.headerOnly && (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300 space-y-1">
                  <div className="font-medium">No lead rows found in this CSV</div>
                  <p className="text-amber-200/90">
                    {preview.message ||
                      'This file only contains column headers and 0 data rows. Export a CSV with at least one lead row and try again.'}
                  </p>
                </div>
              )}

              <div className="rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] p-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                      preview.mapping.source === 'ai'
                        ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                        : 'bg-zinc-500/15 text-zinc-300 border border-zinc-500/30'
                    }`}
                  >
                    {preview.mapping.source === 'ai' ? 'AI Agent Mapped' : 'Heuristic Mapped'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium text-emerald-400">
                      {preview.validCount} ready to import
                    </span>
                    {preview.duplicateEmailsInFile > 0 && (
                      <span className="text-amber-400">
                        {preview.duplicateEmailsInFile} duplicate{preview.duplicateEmailsInFile === 1 ? '' : 's'} in file
                      </span>
                    )}
                    {preview.skippedInvalid > 0 && (
                      <span className="text-red-400">
                        {preview.skippedInvalid} skipped
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-[var(--color-muted,#888)]">
                  {preview.mapping.summary}
                </p>
                {preview.mapping.context_columns.length > 0 && (
                  <p className="text-[11px] text-[var(--color-muted,#888)]">
                    <span className="text-[var(--color-text,#f4f5f7)]">Captured context:</span>{' '}
                    {preview.mapping.context_columns.join(', ')}
                  </p>
                )}
                {blankFields.length > 0 && (
                  <p className="text-[11px] text-[var(--color-muted,#888)]">
                    <span className="text-[var(--color-text,#f4f5f7)]">Left blank (uncaptured):</span>{' '}
                    {blankFields.join(', ')}
                  </p>
                )}
              </div>

              {preview.preview.length > 0 && (
                <div className="overflow-x-auto rounded-md border border-[var(--color-border,#2a2a2a)]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] text-[10px] uppercase tracking-wider text-[var(--color-muted,#888)]">
                        <th className="px-2.5 py-2 font-medium">Name</th>
                        <th className="px-2.5 py-2 font-medium">Email</th>
                        <th className="px-2.5 py-2 font-medium">Company</th>
                        <th className="px-2.5 py-2 font-medium">Stage</th>
                        <th className="px-2.5 py-2 font-medium">Notes / Context</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border,#2a2a2a)]">
                      {preview.preview.slice(0, 5).map((lead, idx) => (
                        <tr key={`${lead.client_email || lead.client_name}-${idx}`}>
                          <td className="px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]">{lead.client_name}</td>
                          <td className="px-2.5 py-1.5 text-[var(--color-muted,#888)]">{lead.client_email || '—'}</td>
                          <td className="px-2.5 py-1.5 text-[var(--color-muted,#888)]">{lead.company_name || '—'}</td>
                          <td className="px-2.5 py-1.5 text-[var(--color-muted,#888)]">
                            {ALL_STATUSES.find((s) => s.value === lead.status)?.label || lead.status || 'New'}
                          </td>
                          <td className="px-2.5 py-1.5 max-w-[220px] truncate text-[var(--color-muted,#888)]">
                            {lead.problem_statement || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {preview.validCount > 5 && (
                    <div className="px-2.5 py-1.5 text-[11px] text-[var(--color-muted,#888)] border-t border-[var(--color-border,#2a2a2a)]">
                      Showing first 5 of {preview.validCount} leads
                    </div>
                  )}
                </div>
              )}

              {preview.errors.length > 0 && (
                <div className="rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] p-2.5 text-[11px] text-[var(--color-muted,#888)] space-y-1">
                  <div className="font-medium text-red-400">Skipped rows (first 5):</div>
                  {preview.errors.slice(0, 5).map((s, idx) => (
                    <div key={`${s.row}-${idx}`}>
                      Row {s.row}: {s.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-border,#2a2a2a)]">
            <button
              type="button"
              onClick={onClose}
              className="rounded px-3 py-1.5 text-xs text-[var(--color-muted,#888)] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || analyzing || !preview || preview.validCount === 0}
              className="rounded bg-[var(--color-accent,#3b82f6)] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
            >
              {busy
                ? 'Importing...'
                : `Import ${preview?.validCount ? `${preview.validCount} ` : ''}Leads`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SprintApplicationRowItem({
  app,
  isExpanded,
  onToggle,
  onUpdate,
  onOpenWhatsApp,
}: {
  app: SprintApplicationRow;
  isExpanded: boolean;
  onToggle: () => void;
  onUpdate: (updates: Partial<SprintApplicationRow>) => void;
  onOpenWhatsApp: (target: WhatsAppProspectContext) => void;
}) {
  const [adminNotes, setAdminNotes] = useState(app.adminNotes || '');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesResult, setNotesResult] = useState<string | null>(null);

  const cleanPhone = app.whatsappNumber.replace(/[^0-9]/g, '');
  const waUrl = `https://wa.me/${cleanPhone}`;

  const handleStatusChange = async (newStatus: string) => {
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: app.id, type: 'sprint', status: newStatus }),
      });
      if (res.ok) {
        onUpdate({ status: newStatus });
      }
    } catch (err) {
      console.error('Failed to update sprint application status:', err);
    }
  };

  const handleWaStatusChange = async (newWaStatus: string) => {
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: app.id, type: 'sprint', whatsapp_group_status: newWaStatus }),
      });
      if (res.ok) {
        onUpdate({ whatsappGroupStatus: newWaStatus });
      }
    } catch (err) {
      console.error('Failed to update whatsapp group status:', err);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setNotesResult(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: app.id,
          type: 'sprint',
          admin_notes: adminNotes.trim() || null,
        }),
      });
      if (res.ok) {
        onUpdate({ adminNotes: adminNotes.trim() || null });
        setNotesResult('Saved');
        setTimeout(() => setNotesResult(null), 2500);
      } else {
        setNotesResult('Failed to save');
      }
    } catch {
      setNotesResult('Network error');
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <>
      <tr
        className="border-b border-[var(--color-border,#2a2a2a)] hover:bg-[var(--color-hover,#1a1a1a)] cursor-pointer transition-colors"
        onClick={onToggle}
      >
        <td className="px-3 py-2.5">
          <div className="font-medium text-[var(--color-text,#f4f5f7)] flex items-center gap-1.5">
            <span>{app.fullName}</span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
              Sprint
            </span>
          </div>
          <div className="text-xs text-[var(--color-muted,#888)] flex items-center gap-2 mt-0.5">
            <a
              href={`mailto:${app.email}`}
              onClick={(e) => e.stopPropagation()}
              className="hover:text-blue-400 hover:underline"
            >
              {app.email}
            </a>
            <span>·</span>
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              title="Draft personalized WhatsApp message with AI"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onOpenWhatsApp({
                  kind: 'sprint',
                  name: app.fullName,
                  phone: app.whatsappNumber,
                  email: app.email,
                  goals: app.primaryGoal,
                  primaryTrack: app.primaryTrack,
                  skillLevel: app.skillLevel,
                  status: app.status,
                });
              }}
              className="text-emerald-400 hover:underline inline-flex items-center gap-1"
            >
              <span>💬 {app.whatsappNumber}</span>
            </a>
          </div>
        </td>
        <td className="px-3 py-2.5">
          <span className="inline-block rounded-md bg-[var(--surface-2,#18191d)] border border-[var(--color-border,#2a2a2a)] px-2 py-0.5 text-xs font-medium text-[var(--color-text,#f4f5f7)]">
            {app.primaryTrack}
          </span>
        </td>
        <td className="px-3 py-2.5 text-xs text-[var(--color-muted,#ccc)]">
          <div className="font-medium text-[var(--color-text,#f4f5f7)]">{app.skillLevel}</div>
          <div className="text-[11px] text-[var(--color-muted,#888)]">{app.weeklyAvailability}</div>
        </td>
        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
          <select
            value={app.status}
            onChange={(e) => void handleStatusChange(e.target.value)}
            className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-xs font-medium cursor-pointer"
            style={{
              color: SPRINT_STATUS_COLOR[app.status] ?? '#6b7280',
            }}
          >
            {SPRINT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </td>
        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
          <select
            value={app.whatsappGroupStatus}
            onChange={(e) => void handleWaStatusChange(e.target.value)}
            className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-xs font-medium cursor-pointer"
            style={{
              color: WA_GROUP_STATUS_COLOR[app.whatsappGroupStatus] ?? '#6b7280',
            }}
          >
            {WA_GROUP_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </td>
        <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-muted,#888)]">
          {app.age}
        </td>
      </tr>

      {isExpanded && (
        <tr className="border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#15161a)]">
          <td colSpan={6} className="px-5 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
                  Candidate Profile & Goals
                </div>
                <Detail label="Primary Learning Goal" value={app.primaryGoal || 'Not specified'} />
                <Detail label="Engineering Track" value={app.primaryTrack} />
                <Detail label="Skill Level" value={app.skillLevel} />
                <Detail label="Weekly Commitment" value={app.weeklyAvailability} />
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenWhatsApp({
                        kind: 'sprint',
                        name: app.fullName,
                        phone: app.whatsappNumber,
                        email: app.email,
                        goals: app.primaryGoal,
                        primaryTrack: app.primaryTrack,
                        skillLevel: app.skillLevel,
                        status: app.status,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 text-xs font-medium hover:bg-emerald-600/30 transition-colors"
                  >
                    <span>Message via WhatsApp</span>
                  </button>
                  <a
                    href={`mailto:${app.email}?subject=Tedora%20Sprint%20Cohort%20Application%20-%20${encodeURIComponent(app.primaryTrack)}`}
                    className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] transition-colors"
                  >
                    <span>✉️ Send Email</span>
                  </a>
                </div>
              </div>

              <div className="space-y-3 md:border-l md:border-[var(--color-border,#2a2a2a)] md:pl-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
                  Admin Notes & Actions
                </div>
                <textarea
                  rows={4}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Private notes (interview score, background check, cohort team assignment)..."
                  className="w-full rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] px-3 py-2 text-xs text-[var(--color-text,#f4f5f7)] placeholder-[var(--color-muted,#666)]"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={() => void handleSaveNotes()}
                    className="rounded bg-[var(--surface,#18191d)] border border-[var(--color-border,#2a2a2a)] px-3 py-1 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] disabled:opacity-50"
                  >
                    {savingNotes ? 'Saving...' : 'Save Notes'}
                  </button>
                  {notesResult && (
                    <span className="text-xs text-emerald-400 font-medium">{notesResult}</span>
                  )}
                </div>

                <div className="pt-2 border-t border-[var(--color-border,#2a2a2a)]">
                  <div className="text-[11px] text-[var(--color-muted,#888)] uppercase mb-1.5">
                    Quick Pipeline Progress
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleStatusChange('reviewed')}
                      className="px-2 py-0.5 text-[11px] rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStatusChange('contacted')}
                      className="px-2 py-0.5 text-[11px] rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20"
                    >
                      Mark Contacted
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStatusChange('invited')}
                      className="px-2 py-0.5 text-[11px] rounded bg-pink-500/10 text-pink-400 border border-pink-500/20 hover:bg-pink-500/20"
                    >
                      Send Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStatusChange('enrolled')}
                      className="px-2 py-0.5 text-[11px] rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
                    >
                      Enroll in Cohort
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-[var(--color-muted,#888)]">{label}</dt>
      <dd className="mt-0.5 text-xs text-[var(--color-text,#f4f5f7)] whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
