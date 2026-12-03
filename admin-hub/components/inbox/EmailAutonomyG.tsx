'use client';

import { Play, RefreshCw, Sparkles } from 'lucide-react';
import {
  GButton,
  GCard,
  GEmpty,
  GErrorLine,
  GField,
  GInput,
  GSectionHeader,
  GSegmented,
  GStat,
  GTag,
} from '@/components/g';
import { relativeTime } from '@/lib/inbox';
import { useEmailAutonomy } from './useEmailAutonomy';

export function EmailAutonomyG({ nowISO }: { nowISO: string }) {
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
    <div className="wg-learn-wrap">
      <div className="wg-learn-stats">
        <GCard className="wg-learn-statcard">
          <GStat value={stats.hotThreads} label="Hot prospects" source="Replies classified as Hot buying interest" />
        </GCard>
        <GCard className="wg-learn-statcard">
          <GStat value={stats.bookingLinksSent} label="Links sent" source="Interested prospects who received a booking link" />
        </GCard>
        <GCard className="wg-learn-statcard">
          <GStat value={stats.replyScheduledCount} label="Queued sends" source="Drafted replies and follow-ups awaiting dispatch" />
        </GCard>
        <GCard className="wg-learn-statcard">
          <GStat value={stats.notInterestedThreads} label="Not interested" source="Auto-paused threads suppressed from follow-ups" />
        </GCard>
      </div>

      <GCard className="wg-learn-card">
        <GSectionHeader
          size={22}
          title="Autonomous outreach and booking"
          caption="Booking links only send when a prospect replies with genuine interest (Hot)"
          action={
            <div className="wg-head-actions">
              <GButton size="sm" onClick={() => void runTickNow()} busy={runningTick}>
                <Play size={13} strokeWidth={1.75} aria-hidden /> Run cycle now
              </GButton>
              <GButton size="sm" onClick={() => void runEvalNow()} busy={runningEval}>
                <Sparkles size={13} strokeWidth={1.75} aria-hidden /> Weekly self-eval
              </GButton>
              <GButton size="sm" onClick={() => void refresh()} busy={loading}>
                <RefreshCw size={13} strokeWidth={1.75} aria-hidden /> Refresh
              </GButton>
            </div>
          }
        />
        {error && <GErrorLine align="left">{error}</GErrorLine>}
        {notice && <p className="wg-cap">{notice}</p>}

        <div className="wg-learn-form">
          <GField label="Dispatch mode">
            <GSegmented<'copilot' | 'autopilot'>
              label="Dispatch mode"
              size="compact"
              value={config.mode}
              onChange={(mode) => void updateConfig({ mode })}
              options={[
                { value: 'copilot', label: 'Copilot (approve sends)' },
                { value: 'autopilot', label: 'Autopilot (auto-send)' },
              ]}
            />
          </GField>
          <GField label="Interested-only booking" className="wg-learn-grow">
            <GSegmented<'on' | 'off'>
              label="Interested-only auto-booking"
              size="compact"
              value={config.autoBook ? 'on' : 'off'}
              onChange={(v) => void updateConfig({ autoBook: v === 'on' })}
              options={[
                { value: 'on', label: 'Send link only to Hot' },
                { value: 'off', label: 'Draft link for review' },
              ]}
            />
          </GField>
          <GField label="Booking link URL" className="wg-learn-grow">
            <GInput
              value={bookingUrlDraft}
              onChange={(e) => setBookingUrlDraft(e.target.value)}
              placeholder="https://calendly.com/your-link"
            />
          </GField>
          <GField label="Daily cap">
            <GInput
              value={dailyCapDraft}
              onChange={(e) => setDailyCapDraft(e.target.value)}
              placeholder="20"
            />
          </GField>
          <div className="wg-learn-submit">
            <GButton
              variant="ink"
              busy={savingConfig}
              onClick={() =>
                void updateConfig({
                  bookingUrl: bookingUrlDraft.trim(),
                  dailyCap: Number.parseInt(dailyCapDraft, 10) || 20,
                })
              }
            >
              Save settings
            </GButton>
          </div>
        </div>
        <p className="wg-cap">
          Sent today: {stats.sentToday}/{config.dailyCap}
          {snapshot.lastCronTick ? ` · Last scheduler tick ${relativeTime(snapshot.lastCronTick, now)}` : ''}
        </p>
      </GCard>

      <GCard className="wg-learn-card">
        <GSectionHeader
          size={22}
          title="Enroll prospect in sequence"
          caption="Starts a multi-step human follow-up sequence (0, 3, 7, 14 days); pauses automatically on reply or opt-out"
        />
        <div className="wg-learn-form">
          <GField label="Prospect email" className="wg-learn-grow">
            <GInput
              value={enrollEmail}
              onChange={(e) => setEnrollEmail(e.target.value)}
              placeholder="founder@company.com"
            />
          </GField>
          <GField label="Contact name">
            <GInput
              value={enrollName}
              onChange={(e) => setEnrollName(e.target.value)}
              placeholder="Full name"
            />
          </GField>
          <GField label="Subject angle" className="wg-learn-grow">
            <GInput
              value={enrollSubject}
              onChange={(e) => setEnrollSubject(e.target.value)}
              placeholder="Quick question on client intake"
            />
          </GField>
          <div className="wg-learn-submit">
            <GButton variant="ink" busy={enrolling} disabled={!enrollEmail.trim()} onClick={() => void enrollLead()}>
              Enroll lead
            </GButton>
          </div>
        </div>
      </GCard>

      <div className="wg-learn-grid">
        <GCard className="wg-learn-card">
          <GSectionHeader
            size={22}
            title={`Active and queued sequences (${sequences.length})`}
            caption="Queued sends and automated follow-ups scheduled by the cron worker"
          />
          {sequences.length === 0 ? (
            <GEmpty
              inline
              title="No active sequences yet"
              body="Enroll a prospect above, or run a cycle after an interested lead replies."
            />
          ) : (
            <ul className="wg-learn-list">
              {sequences.map((s) => (
                <li key={s.id} className="wg-learn-item">
                  <div className="wg-learn-item-top">
                    <span className="wg-tags">
                      <GTag tone={s.status === 'active' ? 'accent' : s.status === 'replied' ? 'ok' : 'neutral'} size="xs">
                        {s.status}
                      </GTag>
                      <GTag size="xs">
                        Step {s.current_step}/{s.max_steps}
                      </GTag>
                      <GTag size="xs">{s.angle_tag}</GTag>
                      {s.pending_includes_booking_link && (
                        <GTag tone="ok" size="xs">
                          Includes booking link
                        </GTag>
                      )}
                    </span>
                    <span className="wg-tags">
                      {s.status === 'active' && s.pending_body && (
                        <GButton
                          size="compact"
                          variant="ink"
                          disabled={busySeqId === s.id}
                          onClick={() => void actOnSequence(s.id, 'approve')}
                        >
                          Approve & send
                        </GButton>
                      )}
                      {s.status === 'active' ? (
                        <GButton size="compact" disabled={busySeqId === s.id} onClick={() => void actOnSequence(s.id, 'pause')}>
                          Pause
                        </GButton>
                      ) : s.status === 'paused' ? (
                        <GButton size="compact" disabled={busySeqId === s.id} onClick={() => void actOnSequence(s.id, 'resume')}>
                          Resume
                        </GButton>
                      ) : null}
                    </span>
                  </div>
                  <p className="wg-learn-rule">
                    {s.contact_name ? `${s.contact_name} (${s.contact_email})` : s.contact_email}
                  </p>
                  <div className="wg-learn-diff">
                    {s.pending_subject && <p className="wg-cap">Subject: {s.pending_subject}</p>}
                    {s.pending_body && <p className="wg-cap">{s.pending_body.slice(0, 240)}</p>}
                    {s.pause_reason && <p className="wg-cap">Note: {s.pause_reason}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </GCard>

        <GCard className="wg-learn-card">
          <GSectionHeader
            size={22}
            title={`Weekly self-evaluations (${evaluations.length})`}
            caption="Autonomous reviews of reply rates, Hot interest, and human edit distance"
          />
          {evaluations.length === 0 ? (
            <GEmpty
              inline
              title="No self-evaluations yet"
              body="Runs automatically every Monday morning or when you click Weekly self-eval."
            />
          ) : (
            <ul className="wg-learn-list">
              {evaluations.map((ev) => (
                <li key={ev.id} className="wg-learn-item">
                  <div className="wg-learn-item-top">
                    <span className="wg-tags">
                      <GTag size="xs">{ev.emails_sent} sent</GTag>
                      <GTag tone="ok" size="xs">
                        {ev.interested_count} Hot
                      </GTag>
                      <GTag size="xs">{ev.booking_links_sent} links</GTag>
                      <GTag size="xs">{ev.draft_approval_rate}% approved</GTag>
                    </span>
                    <span className="wg-cap">{relativeTime(ev.created_at, now)}</span>
                  </div>
                  <p className="wg-learn-rule">{ev.summary}</p>
                  {ev.recommendations.length > 0 && (
                    <div className="wg-learn-diff">
                      {ev.recommendations.map((rec, i) => (
                        <p key={i} className="wg-cap">
                          Next: {rec}
                        </p>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </GCard>
      </div>
    </div>
  );
}
