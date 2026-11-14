'use client';

import { useState } from 'react';
import type { LeadRow } from '@/lib/clients-view';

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

export function LeadsTable({ leads: initialLeads }: { leads: LeadRow[] }) {
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [expanded, setExpanded] = useState<string | null>(null);

  const updateLeadInState = (id: string, updates: Partial<LeadRow>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between mb-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
            Sprint Form Leads & Client Management
          </h2>
          <p className="text-xs text-[var(--color-muted,#888)] mt-0.5">
            {leads.length === 0
              ? 'No leads yet. Inquiries captured from your website will appear here in real time.'
              : 'Direct inquiries and sprint requests. Manage contacts, send emails, or promote to the client roster.'}
          </p>
        </div>
        <span className="text-xs tabular-nums text-[var(--color-muted,#888)]">
          {leads.length} lead{leads.length !== 1 ? 's' : ''}
        </span>
      </div>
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
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    </div>
                    <div className="text-sm font-medium text-[var(--text,#f4f5f7)] mb-1">
                      No sprint form leads yet
                    </div>
                    <p className="text-xs text-[var(--color-muted,#888)] leading-relaxed">
                      When potential clients fill out the sprint form on tedoraltd.com, their submissions appear here in real time. Each lead displays contact details, budget tier, project goals, problem statement, and an automated AI qualification score.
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
    </section>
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
              {/* Top details and contact card */}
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
                      {emailOpen ? 'Close Composer' : 'Send Email'}
                    </button>

                    <button
                      type="button"
                      disabled={confirming || isConfirmed}
                      onClick={() => void handleConfirmToRoster()}
                      className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] disabled:opacity-50 transition-colors"
                    >
                      {isConfirmed
                        ? 'Confirmed on Client Roster'
                        : confirming
                        ? 'Adding...'
                        : 'Add to Client Roster'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingContact(!editingContact)}
                      className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)] transition-colors"
                    >
                      {editingContact ? 'Cancel' : 'Edit Contact'}
                    </button>
                  </div>

                  {editingContact && (
                    <div className="mt-3 p-3 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] space-y-2">
                      <div>
                        <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Phone</label>
                        <input
                          type="text"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="+254..."
                          className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Company</label>
                        <input
                          type="text"
                          value={editCompany}
                          onChange={(e) => setEditCompany(e.target.value)}
                          placeholder="Company name"
                          className="w-full mt-0.5 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={savingContact}
                        onClick={() => void handleSaveContact()}
                        className="rounded bg-[var(--color-accent,#3b82f6)] px-3 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                      >
                        {savingContact ? 'Saving...' : 'Save Details'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Email composer panel */}
              {emailOpen && (
                <div className="mt-2 p-4 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
                      Compose Email to {lead.name} ({lead.email})
                    </span>
                    <div className="flex gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setEmailSubject(`Re: Sprint inquiry for ${lead.company || lead.name}`);
                          setEmailBody(
                            `Hi ${lead.name},\n\nThank you for reaching out regarding your project. I reviewed your problem statement:\n\n"${lead.problem ?? ''}"\n\nI would love to set up a quick 15-minute call to discuss how we can execute this sprint within your timeline and budget (${lead.budget ?? 'scope'}).\n\nBest regards,\nTedora Team`
                          );
                        }}
                        className="text-[11px] text-[var(--color-muted,#888)] hover:underline"
                      >
                        Reset Template
                      </button>
                    </div>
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
