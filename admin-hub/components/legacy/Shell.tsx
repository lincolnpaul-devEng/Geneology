'use client';

import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { BRAND } from '@/lib/brand';
import { useSideFootStatus, useSignOut } from '@/components/SideFootStatus';
import { OsMark } from './Marks';

/**
 * The FounderOS shell pieces the GladOS sidebar wears under Bennett Legacy
 * (FO chrome/Sidebar.svelte, SCAFFOLD §3.2). Only rendered when
 * data-ui='legacy', so GladOS and Classic keep their own DOM. The brand comes
 * from BRAND, never a hard-coded product name (SPEC AC-15). The foot's status
 * and sign-out state live in components/SideFootStatus (shared with the G
 * foot) — this file carries only the legacy look.
 */

/** Logo lockup: the mark, the product name, the operator subtitle. The rail shows the mark only (CSS). */
export function LegacySideHead() {
  return (
    <Link href="/" className="l-side-lockup" data-l="SideLockup" title={BRAND.name}>
      <OsMark size={34} className="l-side-mark" />
      <span className="l-side-word">
        <span className="l-side-name">{BRAND.name}</span>
        <span className="l-side-sub">Operator mode</span>
      </span>
    </Link>
  );
}

/**
 * Footer status strip: "ACTIVE n out of n" from the shared connector board,
 * then the registered company (the host when no company is known).
 */
export function LegacySideFoot() {
  const { host, company, live, allUp, someUp } = useSideFootStatus();
  const { out, signOut } = useSignOut();
  const label = live
    ? `${allUp ? 'ACTIVE' : someUp ? 'LIVE' : 'DOWN'}: ${live.up} out of ${live.total}`
    : 'Systems live: checking';
  const outLabel = out === 'busy' ? 'Signing out…' : out === 'error' ? 'Could not sign out' : 'Sign out';
  return (
    <div className="l-side-foot" data-l="SideFoot">
      {/* The dot is the rail's version of this line: green only when every
          system is up, quiet grey otherwise — the counts need words, and words
          need the labelled sidebar. */}
      <Link href="/integrations" className={`l-side-live ${allUp ? 'is-all-up' : ''}`} title={label} aria-label={label}>
        <span className={`l-side-dot${live ? (allUp ? ' is-up' : '') : ''}`} aria-hidden="true" />
        <span className="l-side-foot-text">
          {live ? (
            <>
              {allUp ? 'ACTIVE ' : someUp ? 'LIVE ' : 'DOWN '}
              {`${live.up} out of ${live.total}`}
            </>
          ) : (
            '-/- systems live'
          )}
        </span>
      </Link>
      <div className="l-side-host l-side-foot-text">{company ?? host ?? '…'}</div>
      <button
        className={`l-side-out${out === 'busy' ? ' is-busy' : ''}`}
        onClick={signOut}
        disabled={out === 'busy'}
        title="End the session and return to the welcome screen"
        aria-label={outLabel}
      >
        <LogOut size={13} strokeWidth={1.8} aria-hidden className="l-side-out-ico" />
        <span className="l-side-foot-text">{outLabel}</span>
      </button>
    </div>
  );
}

/** The brand mark in the topbar's right corner (FO Topbar). */
export function LegacyTopbarMark() {
  return <OsMark size={26} className="l-top-mark" />;
}
