'use client';

import type { ShoppingConversationStatus } from '@/lib/shopping/types';

const statusStyles: Record<
  Exclude<ShoppingConversationStatus, 'idle'>,
  { dotClass: string; label: string; badgeClass: string }
> = {
  running: {
    dotClass: 'bg-os-accent',
    label: 'Browsing',
    badgeClass: 'border-os-accent/30 bg-os-accent/10 text-os-accent',
  },
  paused: {
    dotClass: 'bg-os-warn',
    label: 'Needs you',
    badgeClass: 'border-os-warn/35 bg-os-warn/10 text-os-warn',
  },
  failed: {
    dotClass: 'bg-os-err',
    label: 'Failed',
    badgeClass: 'border-os-err/35 bg-os-err/10 text-os-err',
  },
};

export function StatusDot({
  status,
  className = '',
}: {
  status: ShoppingConversationStatus;
  className?: string;
}) {
  if (status === 'idle') return null;
  const { dotClass, label } = statusStyles[status];
  return (
    <span className={`relative flex h-2 w-2 shrink-0 ${className}`} aria-label={label}>
      {status === 'running' && (
        <span
          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${dotClass}`}
        />
      )}
      <span className={`relative inline-flex h-2 w-2 rounded-full ${dotClass}`} />
    </span>
  );
}

export function StatusBadge({ status }: { status: ShoppingConversationStatus }) {
  if (status === 'idle') return null;
  const { label, badgeClass } = statusStyles[status];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium ${badgeClass}`}
    >
      <StatusDot status={status} />
      {label}
    </span>
  );
}
