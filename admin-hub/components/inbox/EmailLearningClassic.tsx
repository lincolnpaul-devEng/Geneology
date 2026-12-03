'use client';

import { RefreshCw, Trash2 } from 'lucide-react';
import type { EmailRuleCategory, EmailRuleScope } from '@/lib/email-learning';
import { relativeTime } from '@/lib/inbox';
import { CATEGORY_OPTIONS, SCOPE_OPTIONS, useEmailLearning } from './useEmailLearning';

const CARD = 'rounded-lg-t border border-os-border bg-os-surface p-5';

export function EmailLearningClassic({ nowISO }: { nowISO: string }) {
  const now = new Date(nowISO);
  const {
    snapshot,
    loading,
    busyId,
    saving,
    error,
    ruleText,
    setRuleText,
    category,
    setCategory,
    scope,
    setScope,
    refresh,
    addRule,
    toggleRuleStatus,
    removeRule,
  } = useEmailLearning();

  return (
    <div className="cf-learn-wrap flex flex-col gap-5 p-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">{snapshot.activeRules}</div>
          <div className="mt-1 text-[12px] text-os-muted">Active rules</div>
        </div>
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">{snapshot.totalDrafts}</div>
          <div className="mt-1 text-[12px] text-os-muted">Drafts tracked</div>
        </div>
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">{snapshot.approvalRate}%</div>
          <div className="mt-1 text-[12px] text-os-muted">Sent as drafted</div>
        </div>
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">
            {Math.round(snapshot.avgEditRatio * 100)}%
          </div>
          <div className="mt-1 text-[12px] text-os-muted">Avg edit distance</div>
        </div>
      </div>

      <section className={CARD}>
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-medium text-os-text">Teach your email voice</h2>
            <p className="text-[12.5px] text-os-muted">
              Rules added here or learned from your edits guide every future draft
            </p>
          </div>
          <button type="button" className="cf-btn" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw size={13} strokeWidth={1.75} aria-hidden /> Refresh
          </button>
        </header>
        {error && <p className="mb-3 text-[12.5px] text-os-err">{error}</p>}
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[240px] flex-1 flex-col gap-1 text-[12px] text-os-muted">
            Writing preference
            <input
              type="text"
              value={ruleText}
              onChange={(e) => setRuleText(e.target.value)}
              placeholder="e.g. Never drop a booking link before the lead asks for a call"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void addRule();
                }
              }}
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-3 text-[13px] text-os-text outline-none focus:border-os-accent"
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-os-muted">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as EmailRuleCategory)}
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-2.5 text-[13px] text-os-text outline-none"
            >
              {CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-os-muted">
            Scope
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as EmailRuleScope)}
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-2.5 text-[13px] text-os-text outline-none"
            >
              {SCOPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="cf-btn"
            onClick={() => void addRule()}
            disabled={saving || !ruleText.trim()}
          >
            {saving ? 'Saving...' : 'Add rule'}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className={CARD}>
          <header className="mb-3">
            <h3 className="text-[14px] font-medium text-os-text">
              Learned rules ({snapshot.rules.length})
            </h3>
            <p className="text-[12px] text-os-muted">
              Reinforced automatically whenever you edit an AI draft before sending
            </p>
          </header>
          {snapshot.rules.length === 0 ? (
            <p className="text-[12.5px] text-os-muted">
              No learned rules yet. Edit an AI draft in Threads and send it, or add one above.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {snapshot.rules.map((r) => (
                <li key={r.id} className="rounded-[10px] border border-os-border bg-os-bg p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-os-muted">
                      <span className="rounded px-1.5 py-0.5 border border-os-border text-os-text">
                        {r.status}
                      </span>
                      <span>{r.category}</span>
                      <span>{r.scope}</span>
                      <span>{r.occurrences}x</span>
                      <span>{r.source === 'manual' ? 'Manual' : 'From edit'}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="cf-btn"
                        disabled={busyId === r.id}
                        onClick={() => void toggleRuleStatus(r.id, r.status)}
                      >
                        {r.status === 'active' ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        className="cf-btn"
                        disabled={busyId === r.id}
                        aria-label={`Delete rule ${r.id}`}
                        onClick={() => void removeRule(r.id)}
                      >
                        <Trash2 size={12} strokeWidth={1.75} aria-hidden />
                      </button>
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] text-os-text">{r.rule_text}</p>
                  {(r.before_example || r.after_example) && (
                    <div className="mt-2 flex flex-col gap-1 text-[11.5px] text-os-muted">
                      {r.before_example && <p>Avoided: {r.before_example}</p>}
                      {r.after_example && <p>Preferred: {r.after_example}</p>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={CARD}>
          <header className="mb-3">
            <h3 className="text-[14px] font-medium text-os-text">
              Recent corrections ({snapshot.examples.length})
            </h3>
            <p className="text-[12px] text-os-muted">
              Side-by-side diffs captured when you corrected a draft
            </p>
          </header>
          {snapshot.examples.length === 0 ? (
            <p className="text-[12.5px] text-os-muted">
              No edit examples yet. Generate an AI draft in Threads, tweak it, and click Send.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {snapshot.examples.map((ex) => (
                <li key={ex.id} className="rounded-[10px] border border-os-border bg-os-bg p-3">
                  <div className="flex items-center justify-between gap-2 text-[11.5px] text-os-muted">
                    <span>
                      {ex.category} · {Math.round(ex.edit_ratio * 100)}% edited
                    </span>
                    <span>{relativeTime(ex.created_at, now)}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-medium text-os-text">{ex.lesson_summary}</p>
                  <p className="mt-1.5 text-[12px] text-os-muted">AI Draft: {ex.original_body.slice(0, 200)}</p>
                  <p className="mt-1 text-[12px] text-os-muted">Sent Final: {ex.human_final.slice(0, 220)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
