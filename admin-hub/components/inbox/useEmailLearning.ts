'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  EmailLearningSnapshot,
  EmailRuleCategory,
  EmailRuleScope,
  EmailRuleStatus,
} from '@/lib/email-learning';

const EMPTY_SNAPSHOT: EmailLearningSnapshot = {
  totalDrafts: 0,
  sentAsIs: 0,
  sentEdited: 0,
  approvalRate: 0,
  avgEditRatio: 0,
  activeRules: 0,
  totalExamples: 0,
  rules: [],
  examples: [],
};

export const CATEGORY_OPTIONS: { value: EmailRuleCategory; label: string }[] = [
  { value: 'tone', label: 'Tone' },
  { value: 'length', label: 'Length' },
  { value: 'cta', label: 'Call to action' },
  { value: 'pricing', label: 'Pricing' },
  { value: 'factual', label: 'Factual accuracy' },
  { value: 'greeting', label: 'Greeting' },
  { value: 'formatting', label: 'Formatting' },
  { value: 'personalization', label: 'Personalization' },
  { value: 'general', label: 'General' },
];

export const SCOPE_OPTIONS: { value: EmailRuleScope; label: string }[] = [
  { value: 'global', label: 'All emails' },
  { value: 'reply', label: 'Replies' },
  { value: 'outreach', label: 'Cold outreach' },
];

export function useEmailLearning() {
  const [snapshot, setSnapshot] = useState<EmailLearningSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ruleText, setRuleText] = useState('');
  const [category, setCategory] = useState<EmailRuleCategory>('tone');
  const [scope, setScope] = useState<EmailRuleScope>('global');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/email/learning', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as Partial<EmailLearningSnapshot> & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ? String(data.error) : 'Could not load learning rules');
        return;
      }
      setSnapshot({
        totalDrafts: data.totalDrafts ?? 0,
        sentAsIs: data.sentAsIs ?? 0,
        sentEdited: data.sentEdited ?? 0,
        approvalRate: data.approvalRate ?? 0,
        avgEditRatio: data.avgEditRatio ?? 0,
        activeRules: data.activeRules ?? 0,
        totalExamples: data.totalExamples ?? 0,
        rules: Array.isArray(data.rules) ? data.rules : [],
        examples: Array.isArray(data.examples) ? data.examples : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load learning rules');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addRule = useCallback(async () => {
    const clean = ruleText.trim();
    if (clean.length < 4) {
      setError('Enter a rule of at least 4 characters');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/email/learning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ruleText: clean, category, scope }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ? String(data.error) : 'Could not save rule');
        return;
      }
      setRuleText('');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save rule');
    } finally {
      setSaving(false);
    }
  }, [ruleText, category, scope, refresh]);

  const toggleRuleStatus = useCallback(
    async (id: number, currentStatus: EmailRuleStatus) => {
      const nextStatus: EmailRuleStatus = currentStatus === 'active' ? 'paused' : 'active';
      setBusyId(id);
      setError(null);
      try {
        const res = await fetch('/api/email/learning', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, status: nextStatus }),
        });
        if (!res.ok) {
          setError('Could not update rule status');
          return;
        }
        await refresh();
      } finally {
        setBusyId(null);
      }
    },
    [refresh],
  );

  const removeRule = useCallback(
    async (id: number) => {
      setBusyId(id);
      setError(null);
      try {
        const res = await fetch(`/api/email/learning?id=${id}`, { method: 'DELETE' });
        if (!res.ok) {
          setError('Could not delete rule');
          return;
        }
        await refresh();
      } finally {
        setBusyId(null);
      }
    },
    [refresh],
  );

  return {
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
  };
}
