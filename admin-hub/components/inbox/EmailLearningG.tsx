'use client';

import { RefreshCw, Trash2 } from 'lucide-react';
import {
  GButton,
  GCard,
  GEmpty,
  GErrorLine,
  GField,
  GInput,
  GSectionHeader,
  GSelect,
  GStat,
  GTag,
} from '@/components/g';
import type { EmailRuleCategory, EmailRuleScope } from '@/lib/email-learning';
import { relativeTime } from '@/lib/inbox';
import { CATEGORY_OPTIONS, SCOPE_OPTIONS, useEmailLearning } from './useEmailLearning';

export function EmailLearningG({ nowISO }: { nowISO: string }) {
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
    <div className="wg-learn-wrap">
      <div className="wg-learn-stats">
        <GCard className="wg-learn-statcard">
          <GStat
            value={snapshot.activeRules}
            label="Active rules"
            source="Learned preferences applied to every AI draft"
          />
        </GCard>
        <GCard className="wg-learn-statcard">
          <GStat
            value={snapshot.totalDrafts}
            label="Drafts tracked"
            source="Total AI email drafts recorded for review"
          />
        </GCard>
        <GCard className="wg-learn-statcard">
          <GStat
            value={`${snapshot.approvalRate}%`}
            label="Sent as drafted"
            source="Share of finalized drafts approved with minimal or no edits"
          />
        </GCard>
        <GCard className="wg-learn-statcard">
          <GStat
            value={`${Math.round(snapshot.avgEditRatio * 100)}%`}
            label="Avg edit distance"
            source="Average share of words changed before sending"
          />
        </GCard>
      </div>

      <GCard className="wg-learn-card">
        <GSectionHeader
          size={22}
          title="Teach your email voice"
          caption="Rules added here or learned from your edits guide every future draft"
          action={
            <GButton size="sm" onClick={() => void refresh()} busy={loading}>
              <RefreshCw size={13} strokeWidth={1.75} aria-hidden /> Refresh
            </GButton>
          }
        />
        {error && <GErrorLine align="left">{error}</GErrorLine>}
        <div className="wg-learn-form">
          <GField label="Writing preference" className="wg-learn-grow">
            <GInput
              value={ruleText}
              onChange={(e) => setRuleText(e.target.value)}
              placeholder="e.g. Never drop a booking link before the lead asks for a call"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void addRule();
                }
              }}
            />
          </GField>
          <GField label="Category">
            <GSelect
              value={category}
              onChange={(e) => setCategory(e.target.value as EmailRuleCategory)}
              options={CATEGORY_OPTIONS}
            />
          </GField>
          <GField label="Scope">
            <GSelect
              value={scope}
              onChange={(e) => setScope(e.target.value as EmailRuleScope)}
              options={SCOPE_OPTIONS}
            />
          </GField>
          <div className="wg-learn-submit">
            <GButton variant="ink" onClick={() => void addRule()} busy={saving} disabled={!ruleText.trim()}>
              Add rule
            </GButton>
          </div>
        </div>
      </GCard>

      <div className="wg-learn-grid">
        <GCard className="wg-learn-card">
          <GSectionHeader
            size={22}
            title={`Learned rules (${snapshot.rules.length})`}
            caption="Reinforced automatically whenever you edit an AI draft before sending"
          />
          {snapshot.rules.length === 0 ? (
            <GEmpty
              inline
              title="No learned rules yet"
              body="Edit an AI draft in the inbox and send it, or add a rule above to teach your writing style."
            />
          ) : (
            <ul className="wg-learn-list">
              {snapshot.rules.map((r) => (
                <li key={r.id} className="wg-learn-item">
                  <div className="wg-learn-item-top">
                    <span className="wg-tags">
                      <GTag tone={r.status === 'active' ? 'ok' : 'neutral'} size="xs">
                        {r.status === 'active' ? 'Active' : r.status === 'paused' ? 'Paused' : 'Candidate'}
                      </GTag>
                      <GTag size="xs">{r.category}</GTag>
                      <GTag size="xs">{r.scope}</GTag>
                      <GTag size="xs" tone="accent">
                        {r.occurrences}x
                      </GTag>
                      <GTag size="xs">{r.source === 'manual' ? 'Manual' : 'From edit'}</GTag>
                    </span>
                    <span className="wg-tags">
                      <GButton
                        size="compact"
                        disabled={busyId === r.id}
                        onClick={() => void toggleRuleStatus(r.id, r.status)}
                      >
                        {r.status === 'active' ? 'Pause' : 'Activate'}
                      </GButton>
                      <GButton
                        size="compact"
                        disabled={busyId === r.id}
                        aria-label={`Delete rule ${r.id}`}
                        onClick={() => void removeRule(r.id)}
                      >
                        <Trash2 size={12} strokeWidth={1.75} aria-hidden />
                      </GButton>
                    </span>
                  </div>
                  <p className="wg-learn-rule">{r.rule_text}</p>
                  {(r.before_example || r.after_example) && (
                    <div className="wg-learn-diff">
                      {r.before_example && <p className="wg-cap">Avoided: {r.before_example}</p>}
                      {r.after_example && <p className="wg-cap">Preferred: {r.after_example}</p>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </GCard>

        <GCard className="wg-learn-card">
          <GSectionHeader
            size={22}
            title={`Recent corrections (${snapshot.examples.length})`}
            caption="Side-by-side diffs captured when you corrected a draft"
          />
          {snapshot.examples.length === 0 ? (
            <GEmpty
              inline
              title="No edit examples yet"
              body="Generate an AI draft in Threads, tweak it to match your voice, and click Send."
            />
          ) : (
            <ul className="wg-learn-list">
              {snapshot.examples.map((ex) => (
                <li key={ex.id} className="wg-learn-item">
                  <div className="wg-learn-item-top">
                    <span className="wg-tags">
                      <GTag size="xs">{ex.category}</GTag>
                      <GTag size="xs">{Math.round(ex.edit_ratio * 100)}% edited</GTag>
                    </span>
                    <span className="wg-cap">{relativeTime(ex.created_at, now)}</span>
                  </div>
                  <p className="wg-learn-rule">{ex.lesson_summary}</p>
                  <div className="wg-learn-diff">
                    <p className="wg-cap">AI Draft: {ex.original_body.slice(0, 200)}</p>
                    <p className="wg-cap">Sent Final: {ex.human_final.slice(0, 220)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </GCard>
      </div>
    </div>
  );
}
