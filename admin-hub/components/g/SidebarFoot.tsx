'use client';

import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { useSideFootStatus, useSignOut } from '@/components/SideFootStatus';

/**
 * The G tree's sidebar foot: the same console truth as the legacy foot
 * (systems live · host · sign out) rendered in the G language — glass lines,
 * --g tokens, the lamp green only when every system is up (components/
 * SideFootStatus reads the endpoints; this carries only the look). Until the
 * counts arrive they keep the dash; nothing at the bottom invents a number,
 * and in the rail the words drop and the controls stay.
 */
export function GSidebarFoot() {
  const { host, company, live, allUp, someUp, title } = useSideFootStatus();
  const { out, signOut } = useSignOut();
  const outLabel = out === 'busy' ? 'Signing out…' : out === 'error' ? 'Could not sign out' : 'Sign out';
  return (
    <div className="g-side-foot" data-g="GSideFoot">
      <Link href="/integrations" className="g-side-live" title={title} aria-label={title}>
        <span aria-hidden className={`g-side-dot${live ? (allUp ? ' is-up' : '') : ''}`} />
        <span className="g-side-foot-text">{live ? `${allUp ? 'ACTIVE' : someUp ? 'LIVE' : 'DOWN'}: ${live.up} out of ${live.total}` : '-/- systems live'}</span>
      </Link>
      <div className="g-side-host g-side-foot-text">{company ?? host ?? '…'}</div>
      <button type="button" className="g-side-out" onClick={signOut} disabled={out === 'busy'} title="End the session and return to the welcome screen" aria-label={outLabel}>
        <LogOut size={15} strokeWidth={1.75} aria-hidden className="g-side-out-ico" />
        <span className="g-side-foot-text">{outLabel}</span>
      </button>
    </div>
  );
}
