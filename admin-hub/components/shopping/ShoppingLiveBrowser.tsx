'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Hand,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  RotateCw,
  X,
} from 'lucide-react';
import type { ShoppingBrowserState } from '@/lib/shopping/types';

type Props = {
  state: ShoppingBrowserState;
  activity?: string;
  helpRequest?: string | null;
  liveViewUrl?: string | null;
  currentUrl?: string | null;
  onTakeControl: () => void;
  onHandBack: () => void;
  onClose: () => void;
};

function hostFromUrl(raw?: string | null): string {
  if (!raw) return 'Cloud browser · Multi-site ready';
  try {
    return new URL(raw).hostname.replace(/^www\./, '');
  } catch {
    return raw;
  }
}

/**
 * Browserbase live view panel. Read-only while the agent drives; interactive
 * when the operator takes control (sign-in, address, payment, CAPTCHAs).
 */
export function ShoppingLiveBrowser({
  state,
  activity,
  helpRequest,
  liveViewUrl,
  currentUrl,
  onTakeControl,
  onHandBack,
  onClose,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  return (
    <>
      {expanded && (
        <div
          className="fixed inset-0 z-40 bg-os-bg/80 backdrop-blur-sm"
          onClick={() => setExpanded(false)}
          aria-hidden="true"
        />
      )}
      <div
        className={
          expanded
            ? 'fixed inset-2 z-50 flex flex-col overflow-hidden rounded-lg-t border border-os-border-strong bg-os-bg2 shadow-2xl'
            : 'flex h-full flex-col bg-os-bg2'
        }
      >
        <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-os-border px-2.5">
          <div className="hidden items-center gap-1.5 text-os-dim 2xl:flex">
            <ArrowLeft className="h-3.5 w-3.5" />
            <ArrowRight className="h-3.5 w-3.5" />
            <RotateCw className="h-3 w-3" />
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-sm-t border border-os-border bg-os-surface px-2.5 py-1 text-[11.5px] font-mono text-os-muted">
            <Lock className="h-3 w-3 shrink-0 text-os-dim" />
            <span className="truncate">{hostFromUrl(currentUrl)}</span>
          </div>

          <StateBadge state={state} />

          {(state === 'agent' || state === 'waiting') && (
            <button
              type="button"
              onClick={onTakeControl}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm-t border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                state === 'waiting'
                  ? 'border-os-accent bg-os-accent text-os-ink hover:bg-os-accent2'
                  : 'border-os-border-strong bg-os-surface2 text-os-text hover:bg-os-surface3'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              Take control
            </button>
          )}

          {state === 'user' && (
            <button
              type="button"
              onClick={onHandBack}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm-t bg-os-accent px-2.5 py-1 text-[11.5px] font-medium text-os-ink transition-colors hover:bg-os-accent2"
            >
              <Bot className="h-3.5 w-3.5" />
              Hand back
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Exit fullscreen browser' : 'Expand browser'}
            title={expanded ? 'Exit fullscreen (Esc)' : 'Expand browser'}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm-t text-os-muted transition-colors hover:bg-os-surface2 hover:text-os-text"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>

          {state !== 'asleep' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close browser"
              title="Close browser"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm-t px-2 py-1 text-[11.5px] text-os-muted transition-colors hover:bg-os-surface2 hover:text-os-text"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">Close</span>
            </button>
          )}
        </div>

        <div className="relative flex-1 overflow-hidden bg-os-bg">
          {/* Controller indicator ring */}
          <div
            className={`pointer-events-none absolute inset-0 z-20 transition-shadow ${
              state === 'user'
                ? 'ring-2 ring-inset ring-os-accent'
                : state === 'waiting'
                  ? 'ring-2 ring-inset ring-os-warn/70'
                  : ''
            }`}
          />

          {state !== 'asleep' &&
            (liveViewUrl ? (
              <iframe
                src={liveViewUrl}
                title="Live cloud browser"
                sandbox="allow-same-origin allow-scripts"
                allow="clipboard-read; clipboard-write"
                className={`h-full w-full border-0 ${state === 'agent' ? 'pointer-events-none' : ''}`}
              />
            ) : (
              <div className="h-full w-full animate-pulse bg-os-surface" />
            ))}

          {state === 'agent' && (
            <>
              <div className="absolute inset-0 z-10 cursor-not-allowed" />
              {activity && (
                <div className="absolute inset-x-4 bottom-4 z-10 flex items-center gap-2.5 rounded-md-t border border-os-border-strong bg-os-surface/95 px-3.5 py-2 text-xs shadow-lg backdrop-blur-md">
                  <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-os-accent" />
                  <span className="truncate text-os-text">{activity}</span>
                </div>
              )}
            </>
          )}

          {state === 'user' && (
            <div className="pointer-events-none absolute bottom-3 right-3 z-10 flex items-center gap-2 rounded-full border border-os-accent/40 bg-os-surface/95 px-3 py-1 text-[11px] text-os-text shadow-lg backdrop-blur-md">
              <Hand className="h-3 w-3 text-os-accent" />
              You are in control. Your agent is paused.
            </div>
          )}

          {state === 'waiting' && (
            <Overlay
              icon={<Hand className="h-5 w-5 text-os-warn" />}
              title="Your agent needs you"
              body={`${
                helpRequest ?? 'Take control to continue.'
              } You type directly into the store browser so credentials stay private.`}
              action={
                <button
                  type="button"
                  onClick={onTakeControl}
                  className="inline-flex items-center gap-1.5 rounded-sm-t bg-os-accent px-3.5 py-2 text-xs font-medium text-os-ink hover:bg-os-accent2"
                >
                  <Hand className="h-3.5 w-3.5" />
                  Take control
                </button>
              }
            />
          )}

          {state === 'asleep' && (
            <Overlay
              icon={<Moon className="h-5 w-5 text-os-muted" />}
              title="Browser is asleep"
              body="It wakes up with your next message. Your persistent cart and store sessions carry over."
            />
          )}
        </div>
      </div>
    </>
  );
}

function StateBadge({ state }: { state: ShoppingBrowserState }) {
  const styles: Record<ShoppingBrowserState, { label: string; cls: string; dot: string }> = {
    agent: { label: 'Live', cls: 'bg-os-err/15 text-os-err border-os-err/30', dot: 'bg-os-err animate-pulse' },
    waiting: { label: 'Paused', cls: 'bg-os-warn/15 text-os-warn border-os-warn/30', dot: 'bg-os-warn' },
    user: { label: 'You', cls: 'bg-os-accent/15 text-os-accent border-os-accent/35', dot: 'bg-os-accent' },
    idle: { label: 'Open', cls: 'bg-os-surface2 text-os-text border-os-border', dot: 'bg-os-ok' },
    asleep: { label: 'Asleep', cls: 'bg-os-surface text-os-dim border-os-border', dot: 'bg-os-dim' },
  };
  const { label, cls, dot } = styles[state];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function Overlay({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-os-bg/80 p-6 backdrop-blur-sm">
      <div className="max-w-xs text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-os-border-strong bg-os-surface2">
          {icon}
        </span>
        <p className="mt-4 text-sm font-medium text-os-text">{title}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-os-muted">{body}</p>
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}
