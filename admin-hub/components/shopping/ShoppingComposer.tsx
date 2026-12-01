'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowUp, Plug, Square } from 'lucide-react';
import type { ShoppingProfileResponse } from '@/components/shopping/api';

type Props = {
  running: boolean;
  profile: ShoppingProfileResponse | null;
  onSend: (text: string) => Promise<boolean>;
  onStop: () => void;
  placeholder?: string;
};

function formatResetDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return 'next month';
  }
}

export function ShoppingComposer({
  running,
  profile,
  onSend,
  onStop,
  placeholder = 'Ask your agent to shop any store (e.g. Target, Amazon, Best Buy)…',
}: Props) {
  const [text, setText] = useState('');

  if (profile && !profile.configured) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md-t border border-os-warn/35 bg-os-warn/5 p-4 text-center sm:flex-row sm:text-left">
        <div className="flex-1">
          <p className="text-xs font-medium text-os-text">Browserbase API key required for live browsing</p>
          <p className="mt-0.5 text-[11.5px] text-os-muted">
            Add BROWSERBASE_API_KEY via Supabase secrets or the Connections board to wake the cloud browser.
          </p>
        </div>
        <Link
          href="/integrations#browserbase"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm-t bg-os-accent px-3 py-1.5 text-xs font-medium text-os-ink hover:bg-os-accent2"
        >
          <Plug className="h-3.5 w-3.5" />
          Connect Browserbase
        </Link>
      </div>
    );
  }

  if (profile && profile.used >= profile.limit) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-md-t border border-os-border bg-os-surface2 p-4 text-center sm:flex-row sm:text-left">
        <p className="flex-1 text-xs text-os-muted">
          You have used all {profile.limit} shopping runs for this cycle (resets{' '}
          {formatResetDate(profile.resetsAt)}). Raise the monthly cap in Shopping Settings anytime.
        </p>
      </div>
    );
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const value = text.trim();
    if (!value || running) return;
    setText('');
    if (!(await onSend(value))) setText(value);
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-end gap-2 rounded-md-t border border-os-border bg-os-surface2 p-2 pl-3.5 transition-colors focus-within:border-os-border-strong"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
        }}
        rows={1}
        placeholder={running ? 'Your agent is browsing live stores…' : placeholder}
        aria-label="Message your shopping agent"
        className="max-h-36 min-h-9 flex-1 resize-none bg-transparent py-2 text-sm text-os-text outline-none placeholder:text-os-dim"
      />
      {running ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop the agent"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-sm-t border border-os-border-strong bg-os-surface3 text-os-text transition-colors hover:bg-os-err/20 hover:text-os-err"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
        </button>
      ) : (
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Send"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-sm-t bg-os-accent text-os-ink transition-opacity disabled:opacity-40 hover:bg-os-accent2"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </form>
  );
}
