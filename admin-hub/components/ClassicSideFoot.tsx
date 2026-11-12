'use client';

import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { useSideFootStatus, useSignOut } from '@/components/SideFootStatus';

/**
 * The Classic tree's sidebar foot: the same console truth as the legacy and G
 * feet (systems live · host · sign out) in the Classic language — muted rows
 * on the base tokens. Until the counts arrive they keep the dash; nothing at
 * the bottom invents a number, and in the rail the words drop and the
 * controls stay.
 */
export function ClassicSideFoot() {
  const { host, company, live, allUp, someUp, title } = useSideFootStatus();
  const { out, signOut } = useSignOut();
  const outLabel = out === 'busy' ? 'Signing out…' : out === 'error' ? 'Could not sign out' : 'Sign out';
  return (
    <div className="c-side-foot">
      <Link href="/integrations" className={`c-side-live${allUp ? ' is-all-up' : ''}`} title={title} aria-label={title}>
        <span aria-hidden className={`c-side-dot${live ? (allUp ? ' is-up' : '') : ''}`} />
        <span className="c-side-foot-text">{live ? `${allUp ? 'ACTIVE' : someUp ? 'LIVE' : 'DOWN'}: ${live.up} out of ${live.total}` : '-/- systems live'}</span>
      </Link>
      <div className="c-side-host c-side-foot-text">{company ?? host ?? '…'}</div>
      <button type="button" className="c-side-out" onClick={signOut} disabled={out === 'busy'} title="End the session and return to the welcome screen" aria-label={outLabel}>
        <LogOut size={14} strokeWidth={1.7} aria-hidden className="c-side-out-ico" />
        <span className="c-side-foot-text">{outLabel}</span>
      </button>
    </div>
  );
}
