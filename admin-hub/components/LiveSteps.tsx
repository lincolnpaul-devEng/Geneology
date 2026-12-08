'use client';

/**
 * Live step log for agent chats: every status, routing decision and tool call
 * shows up as it happens (running -> done/failed) and stays as a collapsible
 * log once the answer lands. Fed by lib/chat-stream.ts.
 */
import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Loader2, X } from 'lucide-react';
import type { LiveStep } from '@/lib/chat-stream';

const OUTCOME: Record<string, string> = {
  completed: 'Completed',
  blocked: 'Blocked',
  needs_input: 'Needs your input',
  needs_approval: 'Waiting for approval',
  incomplete: 'Stopped before finishing',
};

function fmt(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

export function LiveSteps({
  steps,
  running,
  startedAt,
  endedAt,
  outcome,
}: {
  steps: LiveStep[];
  running: boolean;
  startedAt: number;
  endedAt?: number;
  /** Final run status from the engine (completed, blocked, needs_input, needs_approval, incomplete). */
  outcome?: string;
}) {
  const [open, setOpen] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running]);
  // collapse once finished so the answer leads; the log stays one click away
  useEffect(() => {
    if (!running) setOpen(false);
  }, [running]);
  if (steps.length === 0 && !running) return null;

  const elapsed = fmt((running ? now : endedAt ?? now) - startedAt);
  const current = [...steps].reverse().find((s) => s.state === 'running');
  const failed = steps.some((s) => s.state === 'error');
  const head = running
    ? `${current?.label ?? 'Working'} · ${elapsed}`
    : `${OUTCOME[outcome ?? ''] ?? (failed ? 'Finished with errors' : 'Worked')} · ${elapsed} · ${steps.length} step${steps.length === 1 ? '' : 's'}`;

  return (
    <div className="my-1.5 text-[12px] leading-[18px] text-muted-foreground" data-testid="live-steps">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-1.5 text-left hover:text-foreground"
      >
        {open ? <ChevronDown className="size-3.5 shrink-0" aria-hidden /> : <ChevronRight className="size-3.5 shrink-0" aria-hidden />}
        <span className="min-w-0 truncate font-medium">{head}</span>
        {running && <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden />}
      </button>
      {open && (
        <ol className="mt-1 ml-[7px] space-y-1 border-l border-border pl-3" aria-live="polite">
          {steps.map((s) => (
            <li key={s.id} className="flex items-start gap-1.5">
              <span className="mt-[3px] shrink-0" aria-hidden>
                {s.state === 'running' ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : s.state === 'error' ? (
                  <X className="size-3 text-destructive" />
                ) : (
                  <Check className="size-3" />
                )}
              </span>
              <span className="min-w-0">
                <span className="text-foreground">{s.label}</span>
                {s.ms != null && <span className="ml-1 opacity-70">{fmt(s.ms)}</span>}
                {s.detail && <span className="block truncate opacity-70">{s.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
