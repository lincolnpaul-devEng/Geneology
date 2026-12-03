'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AutonomyConfig, AutonomySnapshot } from '@/lib/email-autonomy';

const EMPTY_SNAPSHOT: AutonomySnapshot = {
  config: {
    mode: 'copilot',
    dailyCap: 20,
    autoBook: true,
    bookingUrl: '',
  },
  bookingSource: 'none',
  stats: {
    hotThreads: 0,
    notInterestedThreads: 0,
    bookingLinksSent: 0,
    replyScheduledCount: 0,
    activeSequences: 0,
    sentToday: 0,
  },
  sequences: [],
  evaluations: [],
  lastCronTick: null,
};

export function useEmailAutonomy() {
  const [snapshot, setSnapshot] = useState<AutonomySnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [runningTick, setRunningTick] = useState(false);
  const [runningEval, setRunningEval] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [busySeqId, setBusySeqId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [bookingUrlDraft, setBookingUrlDraft] = useState('');
  const [dailyCapDraft, setDailyCapDraft] = useState('20');
  const [enrollEmail, setEnrollEmail] = useState('');
  const [enrollName, setEnrollName] = useState('');
  const [enrollSubject, setEnrollSubject] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/email/autonomy', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as Partial<AutonomySnapshot> & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ? String(data.error) : 'Could not load email autonomy status');
        return;
      }
      const cfg = data.config ?? EMPTY_SNAPSHOT.config;
      setSnapshot({
        config: cfg,
        bookingSource: data.bookingSource ?? 'none',
        stats: data.stats ?? EMPTY_SNAPSHOT.stats,
        sequences: Array.isArray(data.sequences) ? data.sequences : [],
        evaluations: Array.isArray(data.evaluations) ? data.evaluations : [],
        lastCronTick: data.lastCronTick ?? null,
      });
      setBookingUrlDraft(cfg.bookingUrl ?? '');
      setDailyCapDraft(String(cfg.dailyCap ?? 20));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load autonomy state');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const updateConfig = useCallback(
    async (patch: Partial<AutonomyConfig>) => {
      setSavingConfig(true);
      setError(null);
      setNotice(null);
      try {
        const res = await fetch('/api/email/autonomy', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          setError(data.error ? String(data.error) : 'Could not save autonomy settings');
          return;
        }
        setNotice('Autonomy settings saved');
        await refresh();
      } finally {
        setSavingConfig(false);
      }
    },
    [refresh],
  );

  const runTickNow = useCallback(async () => {
    setRunningTick(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/email/autonomy/tick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ? String(data.error) : 'Cycle run failed');
        return;
      }
      setNotice(
        `Cycle complete: scanned ${data.syncResult?.scanned ?? 0} replies, sent ${data.sent ?? 0}, queued ${data.queued ?? 0}`,
      );
      await refresh();
    } finally {
      setRunningTick(false);
    }
  }, [refresh]);

  const runEvalNow = useCallback(async () => {
    setRunningEval(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/email/autonomy/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ windowDays: 7 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ? String(data.error) : 'Self-evaluation failed');
        return;
      }
      setNotice('Weekly self-evaluation completed');
      await refresh();
    } finally {
      setRunningEval(false);
    }
  }, [refresh]);

  const enrollLead = useCallback(async () => {
    const email = enrollEmail.trim();
    if (!email) {
      setError('Enter a prospect email address');
      return;
    }
    setEnrolling(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/email/autonomy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enroll',
          contactEmail: email,
          contactName: enrollName.trim() || undefined,
          subjectSeed: enrollSubject.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ? String(data.error) : 'Could not enroll prospect');
        return;
      }
      setEnrollEmail('');
      setEnrollName('');
      setEnrollSubject('');
      setNotice(`Enrolled ${email} into outreach sequence`);
      await refresh();
    } finally {
      setEnrolling(false);
    }
  }, [enrollEmail, enrollName, enrollSubject, refresh]);

  const actOnSequence = useCallback(
    async (sequenceId: number, action: 'approve' | 'pause' | 'resume' | 'discard') => {
      setBusySeqId(sequenceId);
      setError(null);
      setNotice(null);
      try {
        const res = await fetch('/api/email/autonomy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, sequenceId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          setError(data.error ? String(data.error) : `Could not ${action} sequence`);
          return;
        }
        setNotice(
          action === 'approve'
            ? `Sent sequence email${data.bookingLinkIncluded ? ' (with booking link)' : ''}`
            : `Sequence ${action}d`,
        );
        await refresh();
      } finally {
        setBusySeqId(null);
      }
    },
    [refresh],
  );

  return {
    snapshot,
    loading,
    runningTick,
    runningEval,
    savingConfig,
    busySeqId,
    error,
    notice,
    bookingUrlDraft,
    setBookingUrlDraft,
    dailyCapDraft,
    setDailyCapDraft,
    enrollEmail,
    setEnrollEmail,
    enrollName,
    setEnrollName,
    enrollSubject,
    setEnrollSubject,
    enrolling,
    refresh,
    updateConfig,
    runTickNow,
    runEvalNow,
    enrollLead,
    actOnSequence,
  };
}
