'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Save } from 'lucide-react';
import { GButton, GInput, GTag } from '@/components/g';

function toLocalInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInputValue(local: string): string {
  const d = new Date(local);
  return d.toISOString();
}

function formatRemaining(iso: string | null): string {
  if (!iso) return 'Not set';
  const diff = Date.parse(iso) - Date.now();
  if (!Number.isFinite(diff)) return 'Invalid date';
  if (diff <= 0) return 'Opening reached (countdown shows 0)';
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  return `${days}d ${hours}h ${mins}m remaining`;
}

/**
 * Controls the portfolio "NEXT OPENING IN" countdown via Tedora Supabase
 * (`tedora_site_settings.next_opening_at`). Lives on /setup.
 */
export function SetupSiteOpening() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [iso, setIso] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/tedora/site-opening', { cache: 'no-store' });
        const json = await res.json();
        if (cancelled) return;
        setConfigured(Boolean(json.configured));
        setIso(json.nextOpeningAt ?? null);
        setDraft(toLocalInputValue(json.nextOpeningAt ?? null));
        if (!json.ok && json.error) setError(json.error);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = useMemo(() => formatRemaining(iso), [iso, tick]);

  async function save() {
    if (!draft) {
      setError('Pick a date and time first');
      return;
    }
    setSaving(true);
    setError(null);
    setSavedFlash(false);
    try {
      const res = await fetch('/api/tedora/site-opening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nextOpeningAt: fromLocalInputValue(draft) }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Save failed');
        return;
      }
      setIso(json.nextOpeningAt);
      setDraft(toLocalInputValue(json.nextOpeningAt));
      setSavedFlash(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="kg-setting">
      <div className="kg-setting-head">
        <CalendarClock size={16} strokeWidth={1.7} aria-hidden="true" />
        <span className="kg-setting-title">Portfolio countdown</span>
        <GTag tone={configured ? (iso ? 'ok' : 'warn') : 'warn'} dot>
          {loading ? '…' : !configured ? 'Not linked' : iso ? 'Live' : 'Unset'}
        </GTag>
      </div>
      <p className="kg-body">
        Sets the live <strong>NEXT OPENING IN</strong> timer on tedoraltd.com. Change the deadline here; the site
        updates on the next page load.
      </p>
      <p className="kg-mono" data-mono-ok="">
        {remaining}
      </p>
      <div className="kg-setting-actions" style={{ flexWrap: 'wrap', gap: 8 }}>
        <GInput
          type="datetime-local"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Next opening date and time"
          className="kg-keyinput-field"
          disabled={loading || !configured}
        />
        <GButton variant="ink" size="sm" onClick={save} busy={saving} disabled={loading || !configured || !draft}>
          <Save size={12} strokeWidth={1.8} aria-hidden="true" />
          Save
        </GButton>
      </div>
      {savedFlash ? <p className="kg-body">Saved — portfolio countdown is live.</p> : null}
      {error ? <p className="kg-err-line">{error}</p> : null}
    </div>
  );
}

/** Classic /setup tree (non-GladOS). */
export function SetupSiteOpeningClassic() {
  return <SetupSiteOpening />;
}
