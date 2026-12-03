'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw, Send } from 'lucide-react';
import {
  GButton,
  GChip,
  GErrorLine,
  GField,
  GInput,
  GSheet,
  GTag,
  GTextarea,
} from '@/components/g';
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

export function WhatsAppDraftSheetG({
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

  const angles = target?.kind === 'sprint' ? SPRINT_ANGLES : PROSPECT_ANGLES;
  const normalizedPhone = useMemo(
    () => (target ? normalizeWhatsAppPhone(target.phone) : null),
    [target],
  );
  const waHref = useMemo(
    () => (target ? buildWhatsAppUrl(target.phone, text) : null),
    [target, text],
  );

  const handleOpenWhatsApp = () => {
    if (!target) return;
    const clean = text.trim();
    const url = buildWhatsAppUrl(target.phone, clean);
    if (!url) {
      setError('Invalid phone number for WhatsApp link');
      return;
    }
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
    if (!target) return;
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
    <GSheet
      open={Boolean(target)}
      onClose={onClose}
      width={560}
      title={target ? `WhatsApp for ${target.name || target.company || target.phone}` : 'WhatsApp Draft'}
      caption={
        target
          ? [target.company, normalizedPhone ? `+${normalizedPhone}` : target.phone]
              .filter(Boolean)
              .join(' · ')
          : undefined
      }
      footer={
        target ? (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <GButton size="sm" disabled={!text.trim()} onClick={() => void handleCopy()}>
              {copied ? <Check size={13} strokeWidth={1.75} aria-hidden /> : <Copy size={13} strokeWidth={1.75} aria-hidden />}
              {copied ? 'Copied' : 'Copy'}
            </GButton>
            <div className="flex flex-wrap items-center gap-2">
              {canSendDirect && (
                <GButton
                  size="sm"
                  busy={sendingApi}
                  disabled={sendingApi || drafting || !text.trim() || !normalizedPhone}
                  onClick={() => void handleSendDirect()}
                >
                  <Send size={13} strokeWidth={1.75} aria-hidden />
                  {sendingApi ? 'Sending...' : 'Send via API'}
                </GButton>
              )}
              <GButton
                size="sm"
                variant="ink"
                disabled={!waHref || drafting}
                onClick={handleOpenWhatsApp}
              >
                <ExternalLink size={13} strokeWidth={1.75} aria-hidden />
                Open in WhatsApp
              </GButton>
            </div>
          </div>
        ) : undefined
      }
    >
      {target && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {angles.map((a) => (
                <GChip
                  key={a.id}
                  size="compact"
                  pressed={angle === a.id}
                  disabled={drafting}
                  onPressedChange={() => {
                    setAngle(a.id);
                    void runDraft(target, a.id, instruction);
                  }}
                >
                  {a.label}
                </GChip>
              ))}
            </div>
            <GTag tone={usedFallback ? 'outline' : 'ok'} size="xs">
              {statusPill}
            </GTag>
          </div>

          <GField label="Custom tweak (optional)">
            <div className="flex items-center gap-2">
              <GInput
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void runDraft(target, angle, instruction);
                  }
                }}
                placeholder="Ask about timeline or mention a specific detail"
              />
              <GButton
                size="sm"
                busy={drafting}
                disabled={drafting}
                onClick={() => void runDraft(target, angle, instruction)}
              >
                <RefreshCw size={13} strokeWidth={1.75} aria-hidden />
                {drafting ? 'Drafting' : 'Regenerate'}
              </GButton>
            </div>
          </GField>

          <GField
            label="Message preview (tweak before opening WhatsApp)"
            hint={`${text.length} characters`}
          >
            <GTextarea
              rows={5}
              maxLines={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={drafting ? 'Agent is writing a tailored WhatsApp message...' : 'Write or edit WhatsApp message...'}
              aria-label="WhatsApp draft message"
            />
          </GField>

          {error && <GErrorLine align="left">{error}</GErrorLine>}
          {statusNote && (
            <div>
              <GTag tone="ok">{statusNote}</GTag>
            </div>
          )}
        </div>
      )}
    </GSheet>
  );
}
