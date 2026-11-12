'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { INTRO, StatedLogo, T0, paletteFrom, sample } from './logoc';
import { STAGED_SPLASH_FLAG } from './StagedAuth';

/**
 * The post-login take (the html's sequence, carried over): after the sign-in
 * hands over, the mark forms itself over the dashboard under a modal-style
 * scrim — the shot you see through it: a semi-transparent dark layer, like
 * the backdrop under a dialog, and then dissolves. Nothing lies to the user
 * here — the splash is a stage transition, not a loading state: the console
 * is already interactive under it (pointer-events: none, no claim of work in
 * progress, no focus hijack). The scrim comes from --staged-scrim; against
 * the Monolith ground it mostly dims content, against Daylight it darkens
 * the whole page.
 *
 * StagedAuth raises the sessionStorage flag just before navigating away; this
 * component (mounted once in the root layout) reads the flag per ROUTE, not
 * per mount: the layout never remounts on an in-app handover. Two waits make
 * the take land over the console and only over the console:
 *
 *   - a ROUTE wait: the URL updates before the new page commits, so playing
 *     on the pathname alone would start the mark over the old screen — the
 *     welcome's black ground, what looks like a solid panel. The route wait
 *     arms only away from the welcome.
 *   - a CONSOLE wait: coached against the URL by the chrome only the console
 *     layout renders — the topbar (a bare /login renders without it). The
 *     take starts the frame the topbar is in the DOM: the dashboard is
 *     committed beneath the scrim while the mark is still forming.
 *
 * A stale flag can therefore never ambush a later load, and one that somehow
 * lands on the welcome itself dies there unplayed — the take belongs over
 * the console, never over the sign-in under it. With reduced motion the
 * splash does not play at all: the console has already opened, so the
 * animation would just spin for nothing.
 */
export function StagedSplash() {
  const el = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [run, setRun] = useState(false);
  const [armed, setArmed] = useState(false);
  const pathname = usePathname();

  // Route wait: eat the flag once, per route, away from the welcome.
  useEffect(() => {
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const presents = sessionStorage.getItem(STAGED_SPLASH_FLAG) === '1';
    sessionStorage.removeItem(STAGED_SPLASH_FLAG);
    if (presents && !reduce && pathname !== '/login') setArmed(true);
    // A bounce back to the welcome disarms: the take never plays over it.
    else if (pathname === '/login') setArmed(false);
  }, [pathname]);

  // Console wait: the topbar is the moment the console has committed.
  useEffect(() => {
    if (!armed) return;
    if (document.querySelector('.os-topbar')) {
      setRun(true);
      return;
    }
    const tick = window.setInterval(() => {
      if (!document.querySelector('.os-topbar')) return;
      window.clearInterval(tick);
      setRun(true);
    }, 80);
    return () => window.clearInterval(tick);
  }, [armed]);

  useEffect(() => {
    if (!run) return;
    const host = el.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const logo = new StatedLogo(canvas, 560, 640);
    const pal = paletteFrom(host);
    let raf = 0;
    let fadeTimer = 0;
    let fading = false;
    let dirty = true;

    const fit = () => {
      logo.resize(Math.min(window.innerWidth / 1000, window.innerHeight / 700, 1.18));
      dirty = true;
    };

    const startMs = performance.now() - (2.15 - T0) * 1000; // the first frame samples t=2.15

    const frame = () => {
      const t = T0 + (performance.now() - startMs) / 1000;
      if (dirty || t < 4.2) {
        logo.draw(sample(INTRO, t), 1, 1, pal);
        dirty = false;
      }
      // Keyframes settle at 4.2; a hair past it the take is complete — start
      // dissolving, stop drawing, and resolve React after the CSS fade.
      if (t >= 4.35 && !fading) {
        fading = true;
        host.classList.add('staged-splash-out');
        fadeTimer = window.setTimeout(() => setRun(false), 480);
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    window.addEventListener('resize', fit);
    fit();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(fadeTimer);
      window.removeEventListener('resize', fit);
    };
  }, [run]);

  if (!run) return null;
  return (
    <div className="staged-splash" ref={el} aria-hidden="true">
      <canvas className="staged-canvas staged-canvas-logo" ref={canvasRef} role="presentation" />
    </div>
  );
}
