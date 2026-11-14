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

export function LeadsTable({ leads }: { leads: LeadRow[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between mb-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
            Sprint Form Leads
          </h2>
          <p className="text-xs text-[var(--color-muted,#888)] mt-0.5">
            {leads.length === 0
              ? 'No leads yet. They will appear here when someone fills out the sprint form on your website.'
              : 'Inquiries and sprint requests submitted through your website.'}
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
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LeadTableRow({ lead, isExpanded, onToggle }: { lead: LeadRow; isExpanded: boolean; onToggle: () => void }) {
  return (
    <>
      <tr
        className="border-b border-[var(--color-border,#2a2a2a)] hover:bg-[var(--color-hover,#1a1a1a)] cursor-pointer transition-colors"
        onClick={onToggle}
      >
        <td className="px-3 py-2.5">
          <div className="font-medium">{lead.name}</div>
          <div className="text-xs text-[var(--color-muted,#888)]">{lead.email}</div>
        </td>
        <td className="px-3 py-2.5 text-[var(--color-muted,#ccc)]">
          {lead.company || '--'}
        </td>
        <td className="px-3 py-2.5 text-[var(--color-muted,#ccc)]">
          {lead.budget || '--'}
        </td>
        <td className="px-3 py-2.5">
          <span
            className="inline-block rounded px-1.5 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: `${STATUS_COLOR[lead.statusLabel] ?? '#6b7280'}20`,
              color: STATUS_COLOR[lead.statusLabel] ?? '#6b7280',
            }}
          >
            {lead.statusLabel}
          </span>
        </td>
        <td className="px-3 py-2.5">
          <span
            className="inline-block rounded px-1.5 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: `${PRIORITY_COLOR[lead.priority] ?? '#6b7280'}20`,
              color: PRIORITY_COLOR[lead.priority] ?? '#6b7280',
            }}
          >
            {lead.priority}
          </span>
        </td>
        <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-muted,#888)]">
          {lead.age}
        </td>
      </tr>
      {isExpanded && (
        <tr className="border-b border-[var(--color-border,#2a2a2a)] bg-[var(--color-hover,#111)]">
          <td colSpan={6} className="px-4 py-3">
            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm max-w-2xl">
              {lead.phone && (
                <Detail label="Phone" value={lead.phone} />
              )}
              {lead.timeline && (
                <Detail label="Timeline" value={lead.timeline} />
              )}
              {lead.goals && (
                <Detail label="Goals" value={lead.goals} />
              )}
              {lead.problem && (
                <Detail label="Problem" value={lead.problem} />
              )}
              {lead.aiScore > 0 && (
                <Detail label="AI Score" value={String(lead.aiScore)} />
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
    <div className="col-span-2 sm:col-span-1">
      <dt className="text-xs uppercase tracking-wider text-[var(--color-muted,#888)]">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
