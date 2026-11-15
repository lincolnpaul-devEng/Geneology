'use client';

import { useState } from 'react';
import type { LeadRow, SprintApplicationRow } from '@/lib/clients-view';

const STATUS_COLOR: Record<string, string> = {
  New: 'var(--color-blue, #3b82f6)',
  Scheduled: 'var(--color-amber, #f59e0b)',
  'Proposal Sent': 'var(--color-purple, #8b5cf6)',
  Negotiating: 'var(--color-orange, #f97316)',
  Signed: 'var(--color-green, #22c55e)',
  Completed: 'var(--color-muted, #6b7280)',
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
  const [tab, setTab] = useState<'sprint' | 'website'>(
    initialSprintApps.length > 0 ? 'sprint' : 'website'
  );
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [sprintApps, setSprintApps] = useState<SprintApplicationRow[]>(initialSprintApps);
  const [expanded, setExpanded] = useState<string | null>(null);

  const updateLeadInState = (id: string, updates: Partial<LeadRow>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const updateSprintAppInState = (id: string, updates: Partial<SprintApplicationRow>) => {
    setSprintApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
    );
  };

  return (
    <section className="mt-8">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
              Inbound Leads & Cohort Applications
            </h2>
            <div className="flex items-center rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#141519)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('sprint')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all ${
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
                onClick={() => setTab('website')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all ${
                  tab === 'website'
                    ? 'bg-[var(--surface,#1f2026)] text-[var(--color-text,#f4f5f7)] shadow-sm'
                    : 'text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]'
                }`}
              >
                <span>Website Inquiries</span>
                <span className="rounded-full bg-blue-500/20 text-blue-400 px-1.5 py-0.2 text-[10px] tabular-nums font-semibold">
                  {leads.length}
                </span>
              </button>
            </div>
          </div>
          <p className="text-xs text-[var(--color-muted,#888)] mt-1.5">
            {tab === 'sprint'
              ? 'Cohort applicants from the Sprint intake form. Manage participant tracks, WhatsApp status, and enrollment pipeline.'
              : 'Direct inquiries from the main portfolio contact form. Manage proposals and qualify inbound deals.'}
          </p>
        </div>
        <span className="text-xs tabular-nums text-[var(--color-muted,#888)]">
          {tab === 'sprint' ? `${sprintApps.length} applicant(s)` : `${leads.length} inquiry(s)`}
        </span>
      </div>

      {tab === 'sprint' ? (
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
                        When candidates apply for the 6-week builder cohort on the sprint page, their applications, engineering tracks, weekly availability, and WhatsApp numbers will appear here immediately.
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
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border,#2a2a2a)] text-left text-xs uppercase tracking-wider text-[var(--color-muted,#888)] bg-[var(--surface-2,rgba(255,255,255,0.02))]">
                <th className="px-3 py-2.5 font-medium">Name & Contact</th>
                <th className="px-3 py-2.5 font-medium">Company</th>
                <th className="px-3 py-2.5 font-medium">Budget</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Priority (AI)</th>
                <th className="px-3 py-2.5 font-medium text-right">Age</th>
              </tr>
            </thead>
            <tbody>
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="mx-auto max-w-md flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full border border-[var(--color-border,#2a2a2a)] flex items-center justify-center mb-3 text-[var(--color-muted,#888)]">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect x="2" y="4" width="20" height="16" rx="2" />
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                      </div>
                      <div className="text-sm font-medium text-[var(--text,#f4f5f7)] mb-1">
                        No website inquiries yet
                      </div>
                      <p className="text-xs text-[var(--color-muted,#888)] leading-relaxed">
                        When potential clients submit inquiries from your portfolio website, their submissions appear here in real time.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <LeadTableRow
                    key={lead.id}
                    lead={lead}
                    isExpanded={expanded === lead.id}
                    onToggle={() => setExpanded(expanded === lead.id ? null : lead.id)}
                    onUpdate={(updates) => updateLeadInState(lead.id, updates)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SprintApplicationRowItem({
  app,
  isExpanded,
  onToggle,
  onUpdate,
}: {
  app: SprintApplicationRow;
  isExpanded: boolean;
  onToggle: () => void;
  onUpdate: (updates: Partial<SprintApplicationRow>) => void;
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
              onClick={(e) => e.stopPropagation()}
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
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 text-xs font-medium hover:bg-emerald-600/30 transition-colors"
                  >
                    <span>💬 Open WhatsApp Chat</span>
                  </a>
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

function LeadTableRow({
  lead,
  isExpanded,
  onToggle,
  onUpdate,
}: {
  lead: LeadRow;
  isExpanded: boolean;
  onToggle: () => void;
  onUpdate: (updates: Partial<LeadRow>) => void;
}) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState(`Re: Sprint inquiry for ${lead.company || lead.name}`);
  const [emailBody, setEmailBody] = useState(
    `Hi ${lead.name},\n\nThank you for reaching out regarding your project. I reviewed your problem statement:\n\n"${lead.problem ?? ''}"\n\nI would love to set up a quick 15-minute call to discuss how we can execute this sprint within your timeline and budget (${lead.budget ?? 'scope'}).\n\nBest regards,\nTedora Team`
  );
  const [emailSending, setEmailSending] = useState(false);
  const [emailResult, setEmailResult] = useState<string | null>(null);

  const [confirming, setConfirming] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(lead.status === 'signed');

  const [editingContact, setEditingContact] = useState(false);
  const [editPhone, setEditPhone] = useState(lead.phone || '');
  const [editCompany, setEditCompany] = useState(lead.company || '');
  const [savingContact, setSavingContact] = useState(false);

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
        }),
      });
      if (res.ok) {
        onUpdate({
          phone: editPhone.trim() || null,
          company: editCompany.trim() || null,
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
          setEmailResult('Email sent directly via connected Composio account.');
        } else if (data.mode === 'drafted') {
          setEmailResult('Email draft created and queued.');
        } else if (data.mode === 'mailto' && data.mailtoUrl) {
          window.open(data.mailtoUrl, '_blank');
          setEmailResult('Opened in mail client and logged to outreach history.');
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

  return (
    <>
      <tr
        className="border-b border-[var(--color-border,#2a2a2a)] hover:bg-[var(--color-hover,#1a1a1a)] cursor-pointer transition-colors"
        onClick={onToggle}
      >
        <td className="px-3 py-2.5">
          <div className="font-medium text-[var(--color-text,#f4f5f7)]">{lead.name}</div>
          <div className="text-xs text-[var(--color-muted,#888)] flex items-center gap-2 mt-0.5">
            <span>{lead.email}</span>
            {lead.phone && <span>· {lead.phone}</span>}
          </div>
        </td>
        <td className="px-3 py-2.5 text-[var(--color-muted,#ccc)]">
          {lead.company || '--'}
        </td>
        <td className="px-3 py-2.5 text-[var(--color-muted,#ccc)]">
          {lead.budget || '--'}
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
        <td className="px-3 py-2.5">
          <span
            className="inline-block rounded px-1.5 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: `${PRIORITY_COLOR[lead.priority] ?? '#6b7280'}20`,
              color: PRIORITY_COLOR[lead.priority] ?? '#6b7280',
            }}
          >
            {lead.priority} {lead.aiScore > 0 ? `(${lead.aiScore})` : ''}
          </span>
        </td>
        <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-muted,#888)]">
          {lead.age}
        </td>
      </tr>

      {isExpanded && (
        <tr className="border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#15161a)]">
          <td colSpan={6} className="px-5 py-4">
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
                    Inquiry Details
                  </div>
                  {lead.phone && <Detail label="Phone / WhatsApp" value={lead.phone} />}
                  {lead.timeline && <Detail label="Timeline" value={lead.timeline} />}
                  {lead.goals && <Detail label="Goals" value={lead.goals} />}
                  {lead.problem && <Detail label="Problem Statement" value={lead.problem} />}
                </div>

                <div className="space-y-3 border-l md:border-[var(--color-border,#2a2a2a)] md:pl-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
                    Client Actions & Operations
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEmailOpen(!emailOpen)}
                      className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] transition-colors"
                    >
                      {emailOpen ? 'Close Composer' : 'Compose Email'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingContact(!editingContact)}
                      className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] transition-colors"
                    >
                      {editingContact ? 'Cancel Edit' : 'Edit Contact'}
                    </button>

                    <button
                      type="button"
                      disabled={confirming || isConfirmed}
                      onClick={() => void handleConfirmToRoster()}
                      className="rounded bg-[var(--color-green,#22c55e)]/10 text-[var(--color-green,#22c55e)] border border-[var(--color-green,#22c55e)]/30 px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-green,#22c55e)]/20 transition-colors disabled:opacity-50"
                    >
                      {isConfirmed ? 'Confirmed on Roster' : confirming ? 'Confirming...' : 'Promote to Roster'}
                    </button>
                  </div>

                  {editingContact && (
                    <div className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-3 space-y-2 mt-2">
                      <div>
                        <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Phone / WhatsApp</label>
                        <input
                          type="text"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="+254 712 345678"
                          className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Company Name</label>
                        <input
                          type="text"
                          value={editCompany}
                          onChange={(e) => setEditCompany(e.target.value)}
                          placeholder="Acme Corp"
                          className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={savingContact}
                        onClick={() => void handleSaveContact()}
                        className="rounded bg-[var(--surface-2,#18191d)] border border-[var(--color-border,#2a2a2a)] px-3 py-1 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)]"
                      >
                        {savingContact ? 'Saving...' : 'Save Details'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {emailOpen && (
                <div className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-4 space-y-3 mt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--color-text,#f4f5f7)]">
                      Draft response to {lead.name} ({lead.email})
                    </span>
                    <button
                      type="button"
                      onClick={() => setEmailOpen(false)}
                      className="text-xs text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]"
                    >
                      Close
                    </button>
                  </div>

                  <div>
                    <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Subject</label>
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
                      rows={6}
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-2 text-xs text-[var(--color-text,#f4f5f7)] font-mono"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={emailSending}
                        onClick={() => void handleSendEmail('composio')}
                        className="rounded bg-[var(--color-accent,#3b82f6)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                      >
                        {emailSending ? 'Sending...' : 'Send via Connected Email'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendEmail('mailto')}
                        className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)]"
                      >
                        Open in Mail App
                      </button>
                    </div>

                    {emailResult && (
                      <span className="text-xs text-[var(--color-muted,#888)]">{emailResult}</span>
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

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-[var(--color-muted,#888)]">{label}</dt>
      <dd className="mt-0.5 text-xs text-[var(--color-text,#f4f5f7)] whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
