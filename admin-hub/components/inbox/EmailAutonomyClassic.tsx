'use client';

import { Play, RefreshCw, Sparkles } from 'lucide-react';
import { relativeTime } from '@/lib/inbox';
import { useEmailAutonomy } from './useEmailAutonomy';

const CARD = 'rounded-lg-t border border-os-border bg-os-surface p-5';

export function EmailAutonomyClassic({ nowISO }: { nowISO: string }) {
  const now = new Date(nowISO);
  const {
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
  } = useEmailAutonomy();

  const { config, stats, sequences, evaluations } = snapshot;

  return (
    <div className="cf-learn-wrap flex flex-col gap-5 p-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">{stats.hotThreads}</div>
          <div className="mt-1 text-[12px] text-os-muted">Hot prospects</div>
        </div>
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">{stats.bookingLinksSent}</div>
          <div className="mt-1 text-[12px] text-os-muted">Links sent</div>
        </div>
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">{stats.replyScheduledCount}</div>
          <div className="mt-1 text-[12px] text-os-muted">Queued sends</div>
        </div>
        <div className={CARD}>
          <div className="text-[24px] font-medium tabular-nums text-os-text">{stats.notInterestedThreads}</div>
          <div className="mt-1 text-[12px] text-os-muted">Not interested</div>
        </div>
      </div>

      <section className={CARD}>
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-medium text-os-text">Autonomous outreach and booking</h2>
            <p className="text-[12.5px] text-os-muted">
              Booking links only send when a prospect replies with genuine interest (Hot)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="cf-btn" onClick={() => void runTickNow()} disabled={runningTick}>
              <Play size={13} strokeWidth={1.75} aria-hidden /> {runningTick ? 'Running...' : 'Run cycle now'}
            </button>
            <button type="button" className="cf-btn" onClick={() => void runEvalNow()} disabled={runningEval}>
              <Sparkles size={13} strokeWidth={1.75} aria-hidden /> {runningEval ? 'Evaluating...' : 'Weekly self-eval'}
            </button>
            <button type="button" className="cf-btn" onClick={() => void refresh()} disabled={loading}>
              <RefreshCw size={13} strokeWidth={1.75} aria-hidden /> Refresh
            </button>
          </div>
        </header>
        {error && <p className="mb-3 text-[12.5px] text-os-err">{error}</p>}
        {notice && <p className="mb-3 text-[12.5px] text-os-muted">{notice}</p>}

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-[12px] text-os-muted">
            Dispatch mode
            <select
              value={config.mode}
              onChange={(e) => void updateConfig({ mode: e.target.value as 'copilot' | 'autopilot' })}
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-2.5 text-[13px] text-os-text outline-none"
            >
              <option value="copilot">Copilot (approve sends)</option>
              <option value="autopilot">Autopilot (auto-send)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-os-muted">
            Interested-only booking
            <select
              value={config.autoBook ? 'on' : 'off'}
              onChange={(e) => void updateConfig({ autoBook: e.target.value === 'on' })}
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-2.5 text-[13px] text-os-text outline-none"
            >
              <option value="on">Send link only to Hot</option>
              <option value="off">Draft link for review</option>
            </select>
          </label>
          <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[12px] text-os-muted">
            Booking link URL
            <input
              type="text"
              value={bookingUrlDraft}
              onChange={(e) => setBookingUrlDraft(e.target.value)}
              placeholder="https://calendly.com/your-link"
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-3 text-[13px] text-os-text outline-none"
            />
          </label>
          <label className="flex w-24 flex-col gap-1 text-[12px] text-os-muted">
            Daily cap
            <input
              type="text"
              value={dailyCapDraft}
              onChange={(e) => setDailyCapDraft(e.target.value)}
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-3 text-[13px] text-os-text outline-none"
            />
          </label>
          <button
            type="button"
            className="cf-btn"
            disabled={savingConfig}
            onClick={() =>
              void updateConfig({
                bookingUrl: bookingUrlDraft.trim(),
                dailyCap: Number.parseInt(dailyCapDraft, 10) || 20,
              })
            }
          >
            {savingConfig ? 'Saving...' : 'Save settings'}
          </button>
        </div>
        <p className="mt-3 text-[12px] text-os-muted">
          Sent today: {stats.sentToday}/{config.dailyCap}
          {snapshot.lastCronTick ? ` · Last scheduler tick ${relativeTime(snapshot.lastCronTick, now)}` : ''}
        </p>
      </section>

      <section className={CARD}>
        <h3 className="mb-3 text-[14px] font-medium text-os-text">Enroll prospect in sequence</h3>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-[12px] text-os-muted">
            Prospect email
            <input
              type="email"
              value={enrollEmail}
              onChange={(e) => setEnrollEmail(e.target.value)}
              placeholder="founder@company.com"
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-3 text-[13px] text-os-text outline-none"
            />
          </label>
          <label className="flex min-w-[160px] flex-col gap-1 text-[12px] text-os-muted">
            Contact name
            <input
              type="text"
              value={enrollName}
              onChange={(e) => setEnrollName(e.target.value)}
              placeholder="Full name"
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-3 text-[13px] text-os-text outline-none"
            />
          </label>
          <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-[12px] text-os-muted">
            Subject angle
            <input
              type="text"
              value={enrollSubject}
              onChange={(e) => setEnrollSubject(e.target.value)}
              placeholder="Quick question on client intake"
              className="h-9 rounded-[8px] border border-os-border bg-os-bg px-3 text-[13px] text-os-text outline-none"
            />
          </label>
          <button type="button" className="cf-btn" disabled={enrolling || !enrollEmail.trim()} onClick={() => void enrollLead()}>
            {enrolling ? 'Enrolling...' : 'Enroll lead'}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className={CARD}>
          <header className="mb-3">
            <h3 className="text-[14px] font-medium text-os-text">
              Active and queued sequences ({sequences.length})
            </h3>
          </header>
          {sequences.length === 0 ? (
            <p className="text-[12.5px] text-os-muted">No active sequences yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {sequences.map((s) => (
                <li key={s.id} className="rounded-[10px] border border-os-border bg-os-bg p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-os-muted">
                      <span className="rounded border border-os-border px-1.5 py-0.5 text-os-text">{s.status}</span>
                      <span>
                        Step {s.current_step}/{s.max_steps}
                      </span>
                      <span>{s.angle_tag}</span>
                      {s.pending_includes_booking_link && (
                        <span className="rounded border border-os-border px-1.5 py-0.5 text-os-text">Includes booking link</span>
                      )}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {s.status === 'active' && s.pending_body && (
                        <button type="button" className="cf-btn" disabled={busySeqId === s.id} onClick={() => void actOnSequence(s.id, 'approve')}>
                          Approve & send
                        </button>
                      )}
                      {s.status === 'active' && (
                        <button type="button" className="cf-btn" disabled={busySeqId === s.id} onClick={() => void actOnSequence(s.id, 'pause')}>
                          Pause
                        </button>
                      )}
                      {s.status === 'paused' && (
                        <button type="button" className="cf-btn" disabled={busySeqId === s.id} onClick={() => void actOnSequence(s.id, 'resume')}>
                          Resume
                        </button>
                      )}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] text-os-text">
                    {s.contact_name ? `${s.contact_name} (${s.contact_email})` : s.contact_email}
                  </p>
                  {s.pending_subject && <p className="mt-1 text-[12px] text-os-muted">Subject: {s.pending_subject}</p>}
                  {s.pending_body && <p className="mt-1 text-[12px] text-os-muted">{s.pending_body.slice(0, 240)}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={CARD}>
          <header className="mb-3">
            <h3 className="text-[14px] font-medium text-os-text">
              Weekly self-evaluations ({evaluations.length})
            </h3>
          </header>
          {evaluations.length === 0 ? (
            <p className="text-[12.5px] text-os-muted">No self-evaluations yet. Click Weekly self-eval above.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {evaluations.map((ev) => (
                <li key={ev.id} className="rounded-[10px] border border-os-border bg-os-bg p-3">
                  <div className="flex items-center justify-between gap-2 text-[11.5px] text-os-muted">
                    <span>
                      {ev.emails_sent} sent · {ev.interested_count} Hot · {ev.booking_links_sent} links · {ev.draft_approval_rate}% approved
                    </span>
                    <span>{relativeTime(ev.created_at, now)}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] text-os-text">{ev.summary}</p>
                  {ev.recommendations.map((rec, i) => (
                    <p key={i} className="mt-1 text-[12px] text-os-muted">
                      Next: {rec}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
