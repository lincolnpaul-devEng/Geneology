'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  LeadFinderAutopilotSnapshot,
  LeadFinderCampaignRecord,
  LeadFinderSourceOption,
  SequenceModeOption,
} from '@/lib/lead-finder/autopilot';
import type { WhatsAppProspectContext } from '@/lib/whatsapp-url';

type FormState = {
  id?: number;
  name: string;
  icp: string;
  locationsText: string;
  offer: string;
  lookalikeText: string;
  source: LeadFinderSourceOption;
  daily_target: number;
  min_ai_score: number;
  require_reachable: boolean;
  require_verified_email: boolean;
  auto_enroll_sequence: boolean;
  sequence_mode: SequenceModeOption;
};

const EMPTY_FORM: FormState = {
  name: '',
  icp: '',
  locationsText: 'Nairobi, Mombasa, Kisumu, Kampala',
  offer: 'AI automation, web systems, and growth sprints',
  lookalikeText: '',
  source: 'auto',
  daily_target: 5,
  min_ai_score: 68,
  require_reachable: true,
  require_verified_email: false,
  auto_enroll_sequence: true,
  sequence_mode: 'copilot',
};

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Recently';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const REJECT_LABELS: Record<string, string> = {
  already_in_crm: 'Duplicate',
  suppressed_dnc: 'DNC / Bounced',
  unreachable: 'Unreachable',
  unverified_email: 'Unverified MX',
  low_score: 'Low score',
  weak_signals: 'Weak signals',
};

export function LeadAutopilotPanel({
  onLeadsSaved,
  onOpenWhatsApp,
}: {
  onLeadsSaved?: () => void;
  onOpenWhatsApp?: (target: WhatsAppProspectContext) => void;
}) {
  const [snapshot, setSnapshot] = useState<LeadFinderAutopilotSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);
  const [runningId, setRunningId] = useState<number | 'all' | null>(null);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/leads/autopilot', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setSnapshot(data as LeadFinderAutopilotSnapshot);
      } else {
        setError(data.error ? String(data.error) : 'Could not load Daily Auto-Finder');
      }
    } catch {
      setError('Network error loading Daily Auto-Finder');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const handleOpenCreate = () => {
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const handleEdit = (c: LeadFinderCampaignRecord) => {
    setForm({
      id: c.id,
      name: c.name,
      icp: c.icp,
      locationsText: (c.locations ?? []).join(', '),
      offer: c.offer,
      lookalikeText: (c.lookalike_urls ?? []).join(', '),
      source: c.source,
      daily_target: c.daily_target,
      min_ai_score: c.min_ai_score,
      require_reachable: c.require_reachable,
      require_verified_email: c.require_verified_email,
      auto_enroll_sequence: c.auto_enroll_sequence,
      sequence_mode: c.sequence_mode,
    });
    setShowForm(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setError(null);
    setNotice(null);

    const locations = form.locationsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const lookalike_urls = form.lookalikeText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch('/api/leads/autopilot', {
        method: form.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(form.id ? { id: form.id } : {}),
          name: form.name,
          icp: form.icp,
          locations,
          offer: form.offer,
          lookalike_urls,
          source: form.source,
          daily_target: form.daily_target,
          min_ai_score: form.min_ai_score,
          require_reachable: form.require_reachable,
          require_verified_email: form.require_verified_email,
          auto_enroll_sequence: form.auto_enroll_sequence,
          sequence_mode: form.sequence_mode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setShowForm(false);
        setForm(EMPTY_FORM);
        setNotice(form.id ? 'Updated daily hunt configuration.' : 'Created daily hunt playbook.');
        await loadSnapshot();
      } else {
        setError(data.error ? String(data.error) : 'Could not save hunt');
      }
    } catch {
      setError('Network error saving hunt');
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleEnabled = async (c: LeadFinderCampaignRecord) => {
    setError(null);
    try {
      const res = await fetch('/api/leads/autopilot', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, enabled: !c.enabled }),
      });
      if (res.ok) {
        await loadSnapshot();
      }
    } catch {
      setError('Could not toggle hunt state');
    }
  };

  const handleDelete = async (c: LeadFinderCampaignRecord) => {
    if (!window.confirm(`Delete daily hunt "${c.name}"?`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/leads/autopilot?id=${encodeURIComponent(String(c.id))}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await loadSnapshot();
      }
    } catch {
      setError('Could not delete hunt');
    }
  };

  const handleRunNow = async (campaignId?: number) => {
    setRunningId(campaignId ?? 'all');
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/leads/autopilot/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trigger: 'manual',
          ...(campaignId ? { campaignId } : { force: true }),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setNotice(
          `Completed ${data.ranCount} hunt(s): saved ${data.totalSaved} high-converting lead(s), enrolled ${data.totalEnrolled} into email sequences.`,
        );
        await loadSnapshot();
        if (data.totalSaved > 0) {
          onLeadsSaved?.();
        }
      } else {
        setError(data.error ? String(data.error) : 'Hunt execution failed');
      }
    } catch {
      setError('Network error running lead finder');
    } finally {
      setRunningId(null);
    }
  };

  const providers = snapshot?.providers;
  const winners = snapshot?.winnerProfile;
  const campaigns = snapshot?.campaigns ?? [];
  const runs = snapshot?.runs ?? [];

  return (
    <div className="space-y-4">
      {/* Header & Actions */}
      <div className="rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-blue-400" />
              <h3 className="text-sm font-semibold text-[var(--color-text,#f4f5f7)]">
                Daily Conversion Lead Auto-Finder
              </h3>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                pg_cron daily at 06:30 UTC
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--color-muted,#888)]">
              Automatically discovers live businesses, calibrates AI scoring from signed and hot CRM winners, filters out unreachable or low-fit leads, and routes verified prospects into outreach.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted,#aaa)] hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              disabled={runningId !== null || campaigns.length === 0}
              onClick={() => void handleRunNow()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{runningId === 'all' ? 'Running Hunts...' : 'Run All Hunts Now'}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent,#3b82f6)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Daily Hunt</span>
            </button>
          </div>
        </div>

        {/* Provider & Cron Strip */}
        <div className="mt-3 pt-3 border-t border-[var(--color-border,#2a2a2a)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--color-muted,#888)] mr-1">Discovery Stack:</span>
            {providers ? (
              [
                { name: 'Firecrawl', ok: providers.firecrawl },
                { name: 'Serper', ok: providers.serper },
                { name: 'Exa', ok: providers.exa },
                { name: 'Google Places', ok: providers.googlePlaces },
                { name: 'Hunter MX/Fallback', ok: providers.hunter },
              ].map((p) => (
                <span
                  key={p.name}
                  className={`rounded border px-1.5 py-0.5 ${
                    p.ok
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] text-[var(--color-muted,#777)]'
                  }`}
                >
                  {p.name}
                </span>
              ))
            ) : (
              <span className="text-[var(--color-muted,#888)]">Checking providers...</span>
            )}
            {providers && !providers.anyDiscoveryConfigured && (
              <Link href="/integrations" className="text-blue-400 hover:underline ml-1">
                Configure API keys
              </Link>
            )}
          </div>
          <span className="text-[var(--color-muted,#888)]">
            Last cron tick: {fmtTime(snapshot?.lastCronTick)}
          </span>
        </div>
      </div>

      {/* Winner Intelligence Strip */}
      {winners && (
        <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2">
            <TrendingUp className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[var(--color-text,#f4f5f7)]">
                Closed-Loop Conversion Calibration:
              </span>{' '}
              <span className="text-[var(--color-muted,#ccc)]">
                Learned from {winners.winnerCount} converting CRM lead(s) and {winners.hotReplyCount} hot/interested inbox replies.
                {winners.winningKeywords.length > 0 && ` Top themes: ${winners.winningKeywords.join(', ')}.`}
              </span>
            </div>
          </div>
          {winners.suppressedDomains.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" />
              {winners.suppressedDomains.length} DNC/bounced domain(s) auto-excluded
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Create / Edit Hunt Form */}
      {showForm && (
        <form
          onSubmit={(e) => void handleSaveForm(e)}
          className="rounded-lg border border-blue-500/30 bg-[var(--surface,#121316)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text,#f4f5f7)]">
              {form.id ? 'Edit Daily Hunt' : 'Create Daily High-Converting Hunt'}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-[var(--color-muted,#888)] hover:text-white"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Hunt Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="East Africa Private Clinics"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">
                Rotating Locations (comma separated)
              </label>
              <input
                value={form.locationsText}
                onChange={(e) => setForm({ ...form, locationsText: e.target.value })}
                placeholder="Nairobi, Mombasa, Kisumu, Kampala"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Target ICP</label>
              <input
                required
                value={form.icp}
                onChange={(e) => setForm({ ...form, icp: e.target.value })}
                placeholder="Dental clinics, logistics firms, or multi-location agencies without automated booking"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Offer / Value Prop</label>
              <input
                value={form.offer}
                onChange={(e) => setForm({ ...form, offer: e.target.value })}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">
                Lookalike Client URLs (optional, comma separated)
              </label>
              <input
                value={form.lookalikeText}
                onChange={(e) => setForm({ ...form, lookalikeText: e.target.value })}
                placeholder="https://bestclient.example"
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Source</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value as LeadFinderSourceOption })}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1.5 text-[var(--color-text,#f4f5f7)]"
              >
                <option value="auto">Auto (All Connected)</option>
                <option value="firecrawl">Firecrawl</option>
                <option value="serper">Serper Search & Places</option>
                <option value="exa">Exa Neural & Lookalikes</option>
                <option value="google_places">Google Places</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Daily Lead Cap</label>
              <input
                type="number"
                min={1}
                max={25}
                value={form.daily_target}
                onChange={(e) => setForm({ ...form, daily_target: Number(e.target.value) || 5 })}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Min AI Score (40-95)</label>
              <input
                type="number"
                min={40}
                max={95}
                value={form.min_ai_score}
                onChange={(e) => setForm({ ...form, min_ai_score: Number(e.target.value) || 68 })}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-[var(--color-text,#f4f5f7)]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[var(--color-muted,#888)] uppercase">Email Sequence Mode</label>
              <select
                value={form.sequence_mode}
                onChange={(e) => setForm({ ...form, sequence_mode: e.target.value as SequenceModeOption })}
                className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1.5 text-[var(--color-text,#f4f5f7)]"
              >
                <option value="copilot">Copilot (Draft for review)</option>
                <option value="autopilot">Autopilot (Auto-send Step 1)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-text,#f4f5f7)] pt-1">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.require_reachable}
                onChange={(e) => setForm({ ...form, require_reachable: e.target.checked })}
              />
              <span>Require reachable email or phone/WhatsApp</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.require_verified_email}
                onChange={(e) => setForm({ ...form, require_verified_email: e.target.checked })}
              />
              <span>Require MX-verified business email only</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.auto_enroll_sequence}
                onChange={(e) => setForm({ ...form, auto_enroll_sequence: e.target.checked })}
              />
              <span>Auto-enroll MX-verified leads into Explee sequences</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border,#2a2a2a)]">
            <button
              type="submit"
              disabled={savingForm}
              className="rounded-lg bg-[var(--color-accent,#3b82f6)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {savingForm ? 'Saving...' : form.id ? 'Save Changes' : 'Create Daily Hunt'}
            </button>
          </div>
        </form>
      )}

      {/* Active Daily Hunts */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
          Configured Daily Hunts ({campaigns.length})
        </h4>
        {campaigns.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-6 text-center text-xs text-[var(--color-muted,#888)]">
            No daily lead hunts configured yet. Click &quot;New Daily Hunt&quot; above to schedule automatic daily discovery.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--color-text,#f4f5f7)]">
                          {c.name}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            c.enabled
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400'
                          }`}
                        >
                          {c.enabled ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-muted,#bbb)]">{c.icp}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--color-muted,#888)]">
                    <span className="rounded bg-[var(--surface-2,#18191d)] px-2 py-0.5 border border-[var(--color-border,#2a2a2a)]">
                      Target: {c.daily_target}/day
                    </span>
                    <span className="rounded bg-[var(--surface-2,#18191d)] px-2 py-0.5 border border-[var(--color-border,#2a2a2a)]">
                      Score {c.min_ai_score}+
                    </span>
                    {c.locations.length > 0 && (
                      <span className="rounded bg-[var(--surface-2,#18191d)] px-2 py-0.5 border border-[var(--color-border,#2a2a2a)]">
                        Cities: {c.locations.join(', ')}
                      </span>
                    )}
                    {c.auto_enroll_sequence && (
                      <span className="rounded bg-purple-500/10 text-purple-300 px-2 py-0.5 border border-purple-500/20">
                        Auto-enroll ({c.sequence_mode})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border,#2a2a2a)] text-[11px]">
                  <span className="text-[var(--color-muted,#888)]">
                    Saved {c.total_saved} · Enrolled {c.total_enrolled} · Last {fmtTime(c.last_run_at)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={runningId !== null}
                      onClick={() => void handleRunNow(c.id)}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                    >
                      <Play className="h-3 w-3" />
                      <span>{runningId === c.id ? 'Running...' : 'Run Now'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleEnabled(c)}
                      title={c.enabled ? 'Pause hunt' : 'Resume hunt'}
                      className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] p-1 text-[var(--color-muted,#aaa)] hover:text-white"
                    >
                      {c.enabled ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(c)}
                      title="Edit hunt"
                      className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] p-1 text-[var(--color-muted,#aaa)] hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c)}
                      title="Delete hunt"
                      className="rounded border border-red-500/20 bg-red-500/10 p-1 text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daily Run History */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted,#888)]">
          Recent Autonomous Run Ledger
        </h4>
        <div className="overflow-x-auto rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)]">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,rgba(255,255,255,0.02))] text-left text-[11px] uppercase tracking-wider text-[var(--color-muted,#888)]">
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Hunt & Query</th>
                <th className="px-3 py-2 font-medium">Funnel Yield</th>
                <th className="px-3 py-2 font-medium">Quality Gate Filter</th>
                <th className="px-3 py-2 font-medium">Saved High-Intent Leads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border,#2a2a2a)]">
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[var(--color-muted,#888)]">
                    No autonomous lead hunts have run yet. Click &quot;Run Now&quot; on a configured hunt or wait for the daily 06:30 UTC cron schedule.
                  </td>
                </tr>
              ) : (
                runs.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="px-3 py-2.5 whitespace-nowrap text-[var(--color-muted,#aaa)]">
                      <div>{fmtTime(r.started_at)}</div>
                      <span className="text-[10px] uppercase tracking-wider text-[var(--color-muted,#777)]">
                        {r.trigger} · {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 min-w-[200px]">
                      <div className="font-medium text-[var(--color-text,#f4f5f7)]">{r.campaign_name}</div>
                      <div className="text-[11px] text-[var(--color-muted,#999)] mt-0.5">
                        {r.query_used}
                        {r.location_used ? ` · ${r.location_used}` : ''}
                      </div>
                      {r.error && <div className="text-[11px] text-red-400 mt-1">{r.error}</div>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap tabular-nums text-[var(--color-text,#f4f5f7)]">
                      <div>Discovered: {r.seeds_discovered}</div>
                      <div>Qualified: {r.passed_quality_gate}</div>
                      <div className="text-emerald-400 font-medium">
                        Saved: {r.saved_count} · Seq: {r.enrolled_count}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 min-w-[160px]">
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(r.rejected_reasons ?? {}).length === 0 ? (
                          <span className="text-[var(--color-muted,#666)]">No rejections</span>
                        ) : (
                          Object.entries(r.rejected_reasons).map(([k, count]) => (
                            <span
                              key={k}
                              className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted,#bbb)]"
                            >
                              {REJECT_LABELS[k] ?? k}: {count}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 min-w-[220px]">
                      {r.saved_leads && r.saved_leads.length > 0 ? (
                        <div className="space-y-1">
                          {r.saved_leads.slice(0, 5).map((sl) => (
                            <div key={sl.id} className="flex items-center justify-between gap-2">
                              <div className="truncate">
                                <span className="font-medium text-[var(--color-text,#f4f5f7)]">
                                  {sl.company || sl.name}
                                </span>{' '}
                                <span className="text-[10px] text-emerald-300">({sl.aiScore})</span>
                                {sl.enrolled && (
                                  <span className="ml-1 text-[10px] text-purple-300">Seq</span>
                                )}
                              </div>
                              {sl.phone && onOpenWhatsApp && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenWhatsApp({
                                      leadId: sl.id,
                                      kind: 'prospect',
                                      name: sl.name,
                                      company: sl.company,
                                      phone: sl.phone!,
                                      email: sl.email,
                                      priority: sl.priority,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300 hover:bg-emerald-500/20 shrink-0"
                                >
                                  <MessageSquare className="h-2.5 w-2.5" />
                                  <span>WA</span>
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[var(--color-muted,#666)]">None saved</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
