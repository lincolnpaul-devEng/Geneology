'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowRight, Archive, Bookmark, Clock, ExternalLink, MapPin, PenLine, Video } from 'lucide-react';
import type { CommsLeadRef } from '@/lib/comms';
import { clock, messagesFor, relativeTime, whatsappNumber, type InboxThread, type ThreadMessage } from '@/lib/inbox';
import { Avatar, Mono, SourcePill, TriagePill, sourceLabel } from './bits';
import { MediaBlock } from './Media';
import { MessageText } from './MessageText';
import { SetupLink } from '@/components/SetupLink';
import { setupHrefFor } from '@/lib/integrations-catalog';
import { WhatsAppDraftModal } from '@/components/clients/WhatsAppDraftModal';
import type { WhatsAppProspectContext } from '@/lib/whatsapp-url';

export type ReaderHandle = { focusReply: () => void };

export type SendLearningFeedback = {
  status?: 'sent_as_is' | 'sent_edited';
  rulesLearned?: number;
} | null | undefined;

export function formatSendWithLearningStatus(mode: unknown, learning: SendLearningFeedback): string {
  const base = mode === 'resend' ? 'Sent via Resend' : mode === 'composio' ? 'Sent via Gmail' : 'Sent';
  if (!learning) return base;
  if (learning.status === 'sent_edited' && typeof learning.rulesLearned === 'number' && learning.rulesLearned > 0) {
    return `${base} · Learned ${learning.rulesLearned} rule${learning.rulesLearned === 1 ? '' : 's'} from your edit`;
  }
  if (learning.status === 'sent_as_is') {
    return `${base} · Approved as drafted`;
  }
  return base;
}

export function formatDeliveryStatus(m: Pick<ThreadMessage, 'from' | 'provider' | 'deliveryStatus'>): string | null {
  if (m.from !== 'me' || !m.deliveryStatus) return null;
  switch (m.deliveryStatus) {
    case 'sent':
      return m.provider === 'resend' ? 'Sent via Resend' : 'Sent';
    case 'delivered':
      return 'Delivered';
    case 'opened':
      return 'Opened';
    case 'clicked':
      return 'Clicked';
    case 'bounced':
      return 'Bounced';
    case 'complained':
      return 'Complained';
    case 'failed':
      return 'Failed';
    default:
      return null;
  }
}

export type ExpleeBadge = {
  id: 'hot' | 'link_sent' | 'scheduled' | 'not_interested' | 'ooo';
  label: string;
  tone: 'warn' | 'ok' | 'accent' | 'neutral';
};

export type ExpleeStatusFilter = 'all' | 'hot' | 'got_reply' | 'link_sent' | 'scheduled' | 'not_interested';

export const EXPLEE_STATUS_FILTERS: { id: ExpleeStatusFilter; label: string }[] = [
  { id: 'all', label: 'All statuses' },
  { id: 'hot', label: 'Hot' },
  { id: 'got_reply', label: 'Got reply' },
  { id: 'link_sent', label: 'Link sent' },
  { id: 'scheduled', label: 'Reply scheduled' },
  { id: 'not_interested', label: 'Not Interested' },
];

export function expleeBadgesFor(t: {
  leadTemperature?: string | null;
  replyIntent?: string | null;
  bookingLinkSent?: boolean | null;
  nextActionStatus?: string | null;
}): ExpleeBadge[] {
  const badges: ExpleeBadge[] = [];
  if (t.leadTemperature === 'hot') {
    badges.push({ id: 'hot', label: 'Hot', tone: 'warn' });
  }
  if (t.replyIntent === 'not_interested' || t.replyIntent === 'unsubscribe') {
    badges.push({
      id: 'not_interested',
      label: t.replyIntent === 'unsubscribe' ? 'Unsubscribed' : 'Not Interested',
      tone: 'neutral',
    });
  } else if (t.replyIntent === 'out_of_office') {
    badges.push({ id: 'ooo', label: 'Out of office', tone: 'neutral' });
  }
  if (t.bookingLinkSent) {
    badges.push({ id: 'link_sent', label: 'Link sent', tone: 'ok' });
  }
  if (t.nextActionStatus === 'reply_scheduled' || t.nextActionStatus === 'followup_scheduled') {
    badges.push({ id: 'scheduled', label: 'Reply scheduled', tone: 'accent' });
  }
  return badges;
}

export function expleeStatusMatches(t: InboxThread, filter: ExpleeStatusFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'hot':
      return t.leadTemperature === 'hot';
    case 'got_reply':
      return Boolean(t.replyIntent) || t.lastDirection === 'inbound';
    case 'link_sent':
      return Boolean(t.bookingLinkSent);
    case 'scheduled':
      return t.nextActionStatus === 'reply_scheduled' || t.nextActionStatus === 'followup_scheduled';
    case 'not_interested':
      return t.replyIntent === 'not_interested' || t.replyIntent === 'unsubscribe';
  }
}

export type ThreadHistoryState = {
  messages: ThreadMessage[] | null;
  loading: boolean;
  subject?: string;
  inReplyTo?: string;
  lead?: CommsLeadRef | null;
  leadTemperature?: string | null;
  replyIntent?: string | null;
  intentReason?: string | null;
  bookingLinkSent?: boolean;
  nextActionStatus?: string | null;
};

/**
 * Real history for the open chat or email thread, fetched on demand.
 */
export function useThreadHistory(thread: InboxThread | null): ThreadHistoryState {
  const [messages, setMessages] = useState<ThreadMessage[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [subject, setSubject] = useState<string | undefined>(undefined);
  const [inReplyTo, setInReplyTo] = useState<string | undefined>(undefined);
  const [lead, setLead] = useState<CommsLeadRef | null | undefined>(undefined);
  const [leadTemperature, setLeadTemperature] = useState<string | null | undefined>(undefined);
  const [replyIntent, setReplyIntent] = useState<string | null | undefined>(undefined);
  const [intentReason, setIntentReason] = useState<string | null | undefined>(undefined);
  const [bookingLinkSent, setBookingLinkSent] = useState<boolean | undefined>(undefined);
  const [nextActionStatus, setNextActionStatus] = useState<string | null | undefined>(undefined);

  const source = thread?.source;
  const jid = thread?.jid;
  const threadId = thread?.threadId;

  useEffect(() => {
    setSubject(undefined);
    setInReplyTo(undefined);
    setLead(undefined);
    setLeadTemperature(undefined);
    setReplyIntent(undefined);
    setIntentReason(undefined);
    setBookingLinkSent(undefined);
    setNextActionStatus(undefined);

    if (source === 'whatsapp' && jid) {
      let dead = false;
      setLoading(true);
      setMessages(null);
      fetch(`/api/whatsapp/thread?jid=${encodeURIComponent(jid)}&limit=80`)
        .then((r) => r.json())
        .then((b) => {
          if (!dead && b?.ok && Array.isArray(b.messages)) setMessages(b.messages as ThreadMessage[]);
        })
        .catch(() => undefined)
        .finally(() => {
          if (!dead) setLoading(false);
        });
      return () => {
        dead = true;
      };
    }

    if (source === 'email' && threadId) {
      let dead = false;
      setLoading(true);
      setMessages(null);
      fetch(`/api/gmail/thread?threadId=${encodeURIComponent(threadId)}`)
        .then((r) => r.json())
        .then((b) => {
          if (dead) return;
          if (b?.ok && Array.isArray(b.messages)) setMessages(b.messages as ThreadMessage[]);
          if (typeof b?.subject === 'string') setSubject(b.subject);
          if (typeof b?.inReplyTo === 'string') setInReplyTo(b.inReplyTo);
          if (b?.lead !== undefined) setLead(b.lead ?? null);
          if (b?.leadTemperature !== undefined) setLeadTemperature(b.leadTemperature);
          if (b?.replyIntent !== undefined) setReplyIntent(b.replyIntent);
          if (b?.intentReason !== undefined) setIntentReason(b.intentReason);
          if (typeof b?.bookingLinkSent === 'boolean') setBookingLinkSent(b.bookingLinkSent);
          if (b?.nextActionStatus !== undefined) setNextActionStatus(b.nextActionStatus);
        })
        .catch(() => undefined)
        .finally(() => {
          if (!dead) setLoading(false);
        });
      return () => {
        dead = true;
      };
    }

    setMessages(null);
    setLoading(false);
  }, [source, jid, threadId]);

  return {
    messages,
    loading,
    subject,
    inReplyTo,
    lead,
    leadTemperature,
    replyIntent,
    intentReason,
    bookingLinkSent,
    nextActionStatus,
  };
}

export function useHistory(jid: string | undefined): { messages: ThreadMessage[] | null; loading: boolean } {
  const [messages, setMessages] = useState<ThreadMessage[] | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!jid) {
      setMessages(null);
      return;
    }
    let dead = false;
    setLoading(true);
    setMessages(null);
    fetch(`/api/whatsapp/thread?jid=${encodeURIComponent(jid)}&limit=80`)
      .then((r) => r.json())
      .then((b) => {
        if (!dead && b?.ok && Array.isArray(b.messages)) setMessages(b.messages as ThreadMessage[]);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!dead) setLoading(false);
      });
    return () => {
      dead = true;
    };
  }, [jid]);
  return { messages, loading };
}

const QUICK: { label: string; text: string }[] = [
  { label: '/draft reply', text: 'Thanks for this. ' },
  { label: '/confirm time', text: 'Confirmed on my end. ' },
  { label: '/ask for details', text: 'Can you send over the details so I can review? ' },
  { label: '/next steps', text: 'Next step on our side: ' },
];

/** Right column: the whole exchange and the reply bar. The derived-triage
    explainer that used to sit above the messages was removed — the queue a
    thread is in is not worth a panel of its own. */
export const InboxReader = forwardRef<
  ReaderHandle,
  {
    thread: InboxThread | null;
    /** A WhatsApp Business number is connected, so sending is possible at all. */
    whatsappSendReady: boolean;
    bodies: Record<string, ThreadMessage[]>;
    nowISO: string;
    done: boolean;
    onDone: () => void;
    onSnooze: () => void;
  }
>(function InboxReader({ thread, bodies, nowISO, whatsappSendReady, done, onDone, onSnooze }, ref) {
  const now = new Date(nowISO);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentMessages, setSentMessages] = useState<ThreadMessage[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<number | null>(null);
  const [waModalTarget, setWaModalTarget] = useState<WhatsAppProspectContext | null>(null);
  useImperativeHandle(ref, () => ({ focusReply: () => inputRef.current?.focus() }), []);
  // A draft belongs to one thread — never carry it into the next one.
  const threadKey = thread?.key ?? null;
  useEffect(() => {
    setDraft('');
    setStatus(null);
    setSentMessages([]);
    setActiveDraftId(null);
    setWaModalTarget(null);
  }, [threadKey]);
  // Called before the empty-state return so the hook order never changes.
  const {
    messages: history,
    loading: historyLoading,
    subject: loadedSubject,
    inReplyTo,
    lead: loadedLead,
    leadTemperature: loadedTemp,
    replyIntent: loadedIntent,
    intentReason: loadedReason,
    bookingLinkSent: loadedBookingSent,
    nextActionStatus: loadedNextAction,
  } = useThreadHistory(thread);

  if (!thread) {
    return (
      <section className="ib-col ib-reader ib-reader-empty">
        <div>
          <p className="ib-empty-title">Pick a thread</p>
          <p className="ib-empty-sub">
            <kbd>j</kbd> <kbd>k</kbd> move · <kbd>r</kbd> reply · <kbd>e</kbd> done · <kbd>/</kbd> search
          </p>
        </div>
      </section>
    );
  }

  const t = thread;
  const baseShown = history && history.length ? history : messagesFor(t, bodies);
  const shown = sentMessages.length > 0 ? [...baseShown, ...sentMessages] : baseShown;
  const activeLead = loadedLead ?? t.lead ?? null;
  const badges = expleeBadgesFor({
    leadTemperature: loadedTemp ?? t.leadTemperature,
    replyIntent: loadedIntent ?? t.replyIntent,
    bookingLinkSent: loadedBookingSent ?? t.bookingLinkSent,
    nextActionStatus: loadedNextAction ?? t.nextActionStatus,
  });
  const intentReason = loadedReason ?? t.intentReason;
  const emailSubject = loadedSubject || t.preview;
  const replySubject = /^re:/i.test(emailSubject) ? emailSubject : `Re: ${emailSubject}`;

  async function generateAiDraft() {
    if (t.source === 'whatsapp') {
      const phone = whatsappNumber(t.jid);
      if (!phone) {
        setStatus('No phone number available for this WhatsApp chat');
        return;
      }
      setDrafting(true);
      setStatus('Drafting WhatsApp reply with AI...');
      try {
        const res = await fetch('/api/whatsapp/draft-prospect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'inbox_reply',
            phone,
            name: t.sender,
            company: activeLead?.company ?? null,
            leadId: activeLead?.id ?? undefined,
            messages: baseShown,
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && body.ok && typeof body.draft === 'string') {
          setDraft(body.draft);
          setActiveDraftId(typeof body.draftId === 'number' ? body.draftId : null);
          const appliedCount = typeof body.rulesAppliedCount === 'number' ? body.rulesAppliedCount : 0;
          setStatus(
            appliedCount > 0
              ? `AI draft ready · ${appliedCount} learned rule${appliedCount === 1 ? '' : 's'} applied`
              : 'AI draft ready for review',
          );
          inputRef.current?.focus();
        } else {
          setStatus(body.error ? String(body.error) : 'Could not draft reply');
        }
      } catch {
        setStatus('Could not reach drafting agent');
      } finally {
        setDrafting(false);
      }
      return;
    }

    if (t.source !== 'email' || !t.replyTo) {
      setStatus('No reply address on this email');
      return;
    }
    setDrafting(true);
    setStatus('Drafting reply with AI...');
    try {
      const res = await fetch('/api/inbox/draft-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: t.threadId,
          to: t.replyTo,
          senderName: t.sender,
          subject: emailSubject,
          messages: baseShown,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.ok && typeof body.draft === 'string') {
        setDraft(body.draft);
        setActiveDraftId(typeof body.draftId === 'number' ? body.draftId : null);
        const appliedCount = typeof body.rulesAppliedCount === 'number' ? body.rulesAppliedCount : 0;
        setStatus(
          appliedCount > 0
            ? `AI draft ready · ${appliedCount} learned rule${appliedCount === 1 ? '' : 's'} applied`
            : 'AI draft ready for review',
        );
        inputRef.current?.focus();
      } else {
        setStatus(body.error ? String(body.error) : 'Could not draft reply');
      }
    } catch {
      setStatus('Could not reach drafting agent');
    } finally {
      setDrafting(false);
    }
  }

  async function saveEmailDraft() {
    const text = draft.trim();
    if (!text) return;
    if (!t.replyTo) return setStatus('no reply address on this message');
    setSending(true);
    setStatus('Saving to Gmail Drafts...');
    try {
      const res = await fetch('/api/comms/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'email',
          account: t.account,
          to: t.replyTo,
          subject: replySubject,
          text,
          threadId: t.threadId,
          inReplyTo,
          saveDraftOnly: true,
        }),
      }).catch(() => null);
      const body = res ? await res.json().catch(() => ({})) : {};
      setStatus(res?.ok && body.ok ? 'Saved to Gmail Drafts' : body.error ? String(body.error) : 'Could not save draft');
    } finally {
      setSending(false);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text) return;
    setStatus(null);
    setSending(true);
    try {
      if (t.source === 'slack' && t.context) {
        const res = await fetch('/api/comms/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'slack', channel: t.context.replace(/^#/, ''), text }),
        }).catch(() => null);
        const body = res ? await res.json().catch(() => ({})) : {};
        setStatus(body.detail ?? (res?.ok ? 'sent' : 'failed'));
        if (res?.ok) {
          setSentMessages((prev) => [...prev, { from: 'me', author: 'You', text, ts: new Date().toISOString() }]);
          setDraft('');
        }
        return;
      }
      if (t.source === 'email') {
        if (!t.replyTo) return setStatus('no reply address on this message');
        const res = await fetch('/api/comms/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'email',
            account: t.account,
            to: t.replyTo,
            subject: replySubject,
            text,
            threadId: t.threadId,
            inReplyTo,
            draftId: activeDraftId ?? undefined,
          }),
        }).catch(() => null);
        const body = res ? await res.json().catch(() => ({})) : {};
        if (res?.ok && body.ok) {
          setStatus(formatSendWithLearningStatus(body.mode, body.learning));
          setActiveDraftId(null);
          setSentMessages((prev) => [
            ...prev,
            {
              from: 'me',
              author: 'You',
              text,
              ts: new Date().toISOString(),
              provider: body.mode === 'resend' ? 'resend' : body.mode === 'composio' ? 'gmail' : undefined,
              deliveryStatus: 'sent',
            },
          ]);
          setDraft('');
          return;
        }
        window.location.href = `mailto:${t.replyTo}?subject=${encodeURIComponent(replySubject)}&body=${encodeURIComponent(text)}`;
        setStatus(body.error ? 'Email send unavailable, opened a draft in Mail' : 'opened a draft in Mail');
        return;
      }
      if (t.source === 'whatsapp') {
        const res = await fetch('/api/comms/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'whatsapp', jid: t.jid, text }),
        }).catch(() => null);
        const body = res ? await res.json().catch(() => ({})) : {};
        if (res?.ok && body.ok) {
          setStatus('sent');
          setSentMessages((prev) => [...prev, { from: 'me', author: 'You', text, ts: new Date().toISOString() }]);
          setDraft('');
          return;
        }
        setStatus(body.error ? String(body.error) : 'could not send');
        return;
      }
    } finally {
      setSending(false);
    }
  }

  // Why WhatsApp cannot be replied to, if it cannot. Reading comes from the
  // read-only desktop store, so sending is a separate connection entirely —
  // an unconfigured install is pointed at setup rather than told to go and
  // paste the message into WhatsApp itself.
  const waBlock =
    t.source !== 'whatsapp'
      ? null
      : !whatsappSendReady
        ? {
            title: 'Sending is not set up yet',
            body: 'This console reads WhatsApp from the desktop app on this Mac, which cannot send. Connect a WhatsApp Business number to reply from here.',
          }
        : !whatsappNumber(t.jid)
          ? {
              title: 'This chat cannot be replied to from here',
              body: 'The Business API can only message a phone number. This is a group or a linked id, so it has none.',
            }
          : null;
  const canReply = t.source !== 'calendar' && !waBlock;

  return (
    <section className="ib-col ib-reader">
      <header className="ib-reader-h">
        <Avatar name={t.sender} source={t.source} size={40} src={t.avatarUrl} />
        <div className="ib-reader-who">
          <div className="ib-reader-name">
            {t.sender}
            <SourcePill source={t.source} />
            <TriagePill triage={done ? 'done' : t.triage} />
            {activeLead && (
              <span className="ib-filter-chip" title={`CRM Lead · ${activeLead.status}`}>
                Lead · {activeLead.company || activeLead.name}
              </span>
            )}
            {badges.map((b) => (
              <span key={b.id} className="ib-filter-chip" title={intentReason || b.label}>
                {b.label}
              </span>
            ))}
          </div>
          <div className="ib-reader-sub">
            {t.context}
            {t.replyTo && (
              <>
                {' · '}
                <Mono>{t.replyTo}</Mono>
              </>
            )}
            {t.account && (
              <>
                {' · via '}
                <Mono>{t.account}</Mono>
              </>
            )}
          </div>
        </div>
        <div className="ib-reader-actions">
          {canReply && (
            <button className="ib-btn" onClick={onSnooze} title="Hide for 24 hours (saved on this browser)">
              <Clock strokeWidth={1.8} /> Snooze
            </button>
          )}
          <button className={`ib-btn ${done ? 'is-on' : ''}`} onClick={onDone} title="Mark done (e)">
            <Archive strokeWidth={1.8} /> {done ? 'Done' : 'Mark done'}
          </button>
          {t.event?.joinUrl && (
            <a className="ib-btn ib-btn-dark" href={t.event.joinUrl} target="_blank" rel="noreferrer">
              <Video strokeWidth={1.8} /> Join
            </a>
          )}
        </div>
      </header>

      <div className="ib-reader-body">
        {t.source === 'calendar' && t.event ? (
          <div className="ib-event">
            <div className="ib-event-row">
              <Mono className="ib-label">When</Mono>
              <span>
                {new Date(t.ts).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                {' · '}
                <Mono>
                  {t.event.allDay ? 'All day' : `${clock(t.ts)}${t.event.end ? ` – ${clock(t.event.end)}` : ''}`}
                </Mono>
              </span>
            </div>
            <div className="ib-event-row">
              <Mono className="ib-label">Calendar</Mono>
              <span>
                <span className="ib-cal-swatch" style={{ background: t.event.color }} />
                {t.context}
              </span>
            </div>
            {t.event.location && (
              <div className="ib-event-row">
                <Mono className="ib-label">Where</Mono>
                <span>
                  <MapPin strokeWidth={1.8} className="ib-inline-ic" />
                  {t.event.location}
                </span>
              </div>
            )}
            {t.event.joinUrl && (
              <div className="ib-event-row">
                <Mono className="ib-label">Link</Mono>
                <a href={t.event.joinUrl} target="_blank" rel="noreferrer" className="ib-link">
                  {t.event.joinUrl} <ExternalLink strokeWidth={1.8} className="ib-inline-ic" />
                </a>
              </div>
            )}
          </div>
        ) : (
          <div className="ib-thread">
            {historyLoading && <p className="ib-thread-note">Loading this conversation…</p>}
            {shown.map((m, i) => {
              const deliveryLabel = formatDeliveryStatus(m);
              return (
                <div key={i} className={`ib-msg ${m.from === 'me' ? 'is-me' : ''}`}>
                  {m.from === 'them' && <Avatar name={t.sender} source={t.source} size={28} src={t.avatarUrl} />}
                  <div className="ib-msg-body">
                    <Mono className="ib-msg-meta">
                      {m.from === 'me' ? 'You' : m.author || t.sender} · {clock(m.ts)} · {relativeTime(m.ts, now)}
                      {deliveryLabel ? ` · ${deliveryLabel}` : ''}
                    </Mono>
                    {m.media && <MediaBlock media={m.media} />}
                    {m.text && <div className="ib-bubble"><MessageText text={m.text} /></div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {waBlock && (
        <footer className="ib-reply ib-reply-blocked">
          <div className="ib-setup-note">
            <p className="ib-setup-title">{waBlock.title}</p>
            <p className="ib-setup-body">{waBlock.body}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {whatsappNumber(t.jid) && (
              <button
                type="button"
                className="ib-quick-chip"
                onClick={() =>
                  setWaModalTarget({
                    kind: 'inbox_reply',
                    phone: whatsappNumber(t.jid)!,
                    name: t.sender,
                    company: activeLead?.company ?? null,
                    leadId: activeLead?.id,
                    messages: baseShown,
                  })
                }
              >
                <PenLine strokeWidth={1.8} style={{ width: 12, height: 12, marginRight: 4, display: 'inline' }} />
                <Mono>AI Draft &amp; Open in WhatsApp</Mono>
              </button>
            )}
            <SetupLink href={setupHrefFor('whatsapp')} label="Set up WhatsApp" />
          </div>
        </footer>
      )}

      {canReply && (
        <footer className="ib-reply">
          <div className="ib-quick">
            {((t.source === 'email' && t.replyTo) || (t.source === 'whatsapp' && Boolean(whatsappNumber(t.jid)))) && (
              <>
                <button
                  className="ib-quick-chip"
                  disabled={drafting || sending}
                  onClick={() => void generateAiDraft()}
                  title="Have AI read this message and write a reply draft for you to review"
                >
                  <PenLine strokeWidth={1.8} style={{ width: 12, height: 12, marginRight: 4, display: 'inline' }} />
                  <Mono>{drafting ? 'Drafting...' : 'AI Draft Reply'}</Mono>
                </button>
                {t.source === 'email' && draft.trim() && (
                  <button
                    className="ib-quick-chip"
                    disabled={drafting || sending}
                    onClick={() => void saveEmailDraft()}
                    title="Save current text as a Gmail Draft without sending"
                  >
                    <Bookmark strokeWidth={1.8} style={{ width: 12, height: 12, marginRight: 4, display: 'inline' }} />
                    <Mono>Save Gmail Draft</Mono>
                  </button>
                )}
              </>
            )}
            {QUICK.map((q) => (
              <button
                key={q.label}
                className="ib-quick-chip"
                onClick={() => {
                  setDraft((d) => (d ? d : q.text));
                  inputRef.current?.focus();
                }}
              >
                <Mono>{q.label}</Mono>
              </button>
            ))}
          </div>
          <div className="ib-ask">
            <textarea
              ref={inputRef}
              rows={draft.includes('\n') || draft.length > 100 ? 5 : 2}
              value={draft}
              placeholder={
                t.source === 'email'
                  ? `Review or write reply to ${t.sender} (${replySubject})`
                  : `Reply to ${t.sender} on ${sourceLabel(t.source)}`
              }
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void send();
                }
              }}
            />
            <button
              className="ib-send"
              disabled={sending || drafting || !draft.trim()}
              onClick={() => void send()}
              title="Send (⌘↵)"
              aria-label="Send"
            >
              <ArrowRight strokeWidth={2} />
            </button>
          </div>
          <div className="ib-reply-foot">
            <Mono>⌘↵ to send</Mono>
            {status && <Mono className="ib-status">{status}</Mono>}
          </div>
        </footer>
      )}

      <WhatsAppDraftModal target={waModalTarget} onClose={() => setWaModalTarget(null)} />
    </section>
  );
});
