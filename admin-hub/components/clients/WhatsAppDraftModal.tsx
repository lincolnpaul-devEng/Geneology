'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, MessageSquare, RefreshCw, Send, X } from 'lucide-react';
import {
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  type WhatsAppProspectAngle,
  type WhatsAppProspectContext,
} from '@/lib/whatsapp-url';

type AngleOption = { id: WhatsAppProspectAngle; label: string };

const PROSPECT_ANGLES: AngleOption[] = [
  { id: 'intro', label: 'Intro' },
  { id: 'shorter', label: 'Shorter' },
  { id: 'question', label: 'Ask a question' },
  { id: 'followup', label: 'Follow-up' },
];

const SPRINT_ANGLES: AngleOption[] = [
  { id: 'sprint_welcome', label: 'Welcome' },
  { id: 'shorter', label: 'Shorter' },
  { id: 'question', label: 'Ask a question' },
  { id: 'followup', label: 'Follow-up' },
];

export function WhatsAppDraftModal({
  target,
  onClose,
  onSent,
}: {
  target: WhatsAppProspectContext | null;
  onClose: () => void;
  onSent?: (info: { mode: 'wa_me' | 'api'; text: string }) => void;
}) {
  const [angle, setAngle] = useState<WhatsAppProspectAngle>('intro');
  const [instruction, setInstruction] = useState('');
  const [text, setText] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [sendingApi, setSendingApi] = useState(false);
  const [draftId, setDraftId] = useState<number | null>(null);
  const [rulesCount, setRulesCount] = useState(0);
  const [usedFallback, setUsedFallback] = useState(false);
  const [canSendDirect, setCanSendDirect] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const runDraft = useCallback(
    async (
      ctx: WhatsAppProspectContext,
      nextAngle: WhatsAppProspectAngle,
      nextInstruction: string,
    ) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setDrafting(true);
      setError(null);
      setStatusNote(null);

      try {
        const res = await fetch('/api/whatsapp/draft-prospect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            ...ctx,
            angle: nextAngle,
            instruction: nextInstruction.trim() || undefined,
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (ctrl.signal.aborted) return;

        if (res.ok && body.ok && typeof body.draft === 'string') {
          setText(body.draft);
          setDraftId(typeof body.draftId === 'number' ? body.draftId : null);
          setRulesCount(typeof body.rulesAppliedCount === 'number' ? body.rulesAppliedCount : 0);
          setUsedFallback(Boolean(body.usedFallback));
          setCanSendDirect(Boolean(body.canSendDirect));
        } else {
          setError(body.error ? String(body.error) : 'Could not draft WhatsApp message');
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setError('Could not reach drafting agent');
      } finally {
        if (!ctrl.signal.aborted) setDrafting(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!target) {
      abortRef.current?.abort();
      return;
    }
    const defaultAngle: WhatsAppProspectAngle =
      target.angle ?? (target.kind === 'sprint' ? 'sprint_welcome' : 'intro');
    setAngle(defaultAngle);
    setInstruction(target.instruction ?? '');
    setText('');
    setDraftId(null);
    setRulesCount(0);
    setUsedFallback(false);
    setStatusNote(null);
    setError(null);
    setCopied(false);
    void runDraft(target, defaultAngle, target.instruction ?? '');

    return () => {
      abortRef.current?.abort();
    };
  }, [target, runDraft]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  const angles = target?.kind === 'sprint' ? SPRINT_ANGLES : PROSPECT_ANGLES;
  const normalizedPhone = useMemo(
    () => (target ? normalizeWhatsAppPhone(target.phone) : null),
    [target],
  );
  const waHref = useMemo(
    () => (target ? buildWhatsAppUrl(target.phone, text) : null),
    [target, text],
  );

  if (!target) return null;

  const handleOpenWhatsApp = () => {
    const clean = text.trim();
    const url = buildWhatsAppUrl(target.phone, clean);
    if (!url) {
      setError('Invalid phone number for WhatsApp link');
      return;
    }
    // Open synchronously in click handler to avoid popup blockers
    window.open(url, '_blank', 'noopener,noreferrer');

    if (clean) {
      void fetch('/api/whatsapp/log-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: target.phone,
          text: clean,
          mode: 'wa_me',
          draftId,
          leadId: target.leadId ?? null,
          email: target.email ?? null,
          name: target.name ?? null,
        }),
      }).catch(() => {});
    }
    onSent?.({ mode: 'wa_me', text: clean });
    setStatusNote('Opened WhatsApp with your message appended');
  };

  const handleSendDirect = async () => {
    const clean = text.trim();
    if (!clean) return;
    setSendingApi(true);
    setError(null);
    try {
      const res = await fetch('/api/whatsapp/log-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: target.phone,
          text: clean,
          mode: 'api',
          draftId,
          leadId: target.leadId ?? null,
          email: target.email ?? null,
          name: target.name ?? null,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.ok) {
        onSent?.({ mode: 'api', text: clean });
        setStatusNote('Sent directly via WhatsApp Business API');
      } else {
        setError(body.error ? String(body.error) : 'WhatsApp API send failed');
      }
    } catch {
      setError('Network error sending WhatsApp message');
    } finally {
      setSendingApi(false);
    }
  };

  const handleCopy = async () => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusNote('Copy failed; select text manually');
    }
  };

  const statusPill = drafting
    ? 'Drafting message...'
    : usedFallback
      ? 'Template ready'
      : rulesCount > 0
        ? `AI drafted · ${rulesCount} learned rule${rulesCount === 1 ? '' : 's'}`
        : 'AI drafted';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`WhatsApp message for ${target.name || target.company || target.phone}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border,#2a2a2a)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-semibold text-[var(--color-text,#f4f5f7)] truncate">
                WhatsApp Message for {target.name || target.company || target.phone}
              </h3>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted,#888)]">
              {target.company && <span>{target.company}</span>}
              {target.company && <span>·</span>}
              <span className="text-emerald-400">
                {normalizedPhone ? `+${normalizedPhone}` : target.phone}
              </span>
              <span>·</span>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                {statusPill}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp composer"
            className="rounded p-1 text-[var(--color-muted,#888)] hover:bg-[var(--surface-2,#1e2028)] hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {angles.map((a) => {
              const active = angle === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={drafting}
                  onClick={() => {
                    setAngle(a.id);
                    void runDraft(target, a.id, instruction);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                    active
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] text-[var(--color-muted,#aaa)] hover:text-white'
                  } disabled:opacity-50`}
                >
                  {a.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void runDraft(target, angle, instruction);
                }
              }}
              placeholder="Optional tweak instruction (e.g. ask about timeline or mention Kenya office)"
              className="flex-1 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)] placeholder-[var(--color-muted,#666)]"
            />
            <button
              type="button"
              disabled={drafting}
              onClick={() => void runDraft(target, angle, instruction)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${drafting ? 'animate-spin' : ''}`} />
              <span>{drafting ? 'Drafting' : 'Regenerate'}</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] uppercase tracking-wider text-[var(--color-muted,#888)]">
                Message Preview (tweak before opening WhatsApp)
              </label>
              <span className="text-[11px] tabular-nums text-[var(--color-muted,#888)]">
                {text.length} chars
              </span>
            </div>
            <textarea
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={drafting ? 'Agent is writing a tailored WhatsApp message...' : 'Write or edit WhatsApp message...'}
              className="w-full rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-2.5 text-xs leading-relaxed text-[var(--color-text,#f4f5f7)] placeholder-[var(--color-muted,#666)] focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}
          {statusNote && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {statusNote}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border,#2a2a2a)]">
            <button
              type="button"
              disabled={!text.trim()}
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {canSendDirect && (
                <button
                  type="button"
                  disabled={sendingApi || drafting || !text.trim() || !normalizedPhone}
                  onClick={() => void handleSendDirect()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--color-hover,#24252a)] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{sendingApi ? 'Sending...' : 'Send via Business API'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={!waHref || drafting}
                onClick={handleOpenWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors disabled:opacity-40"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open in WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
