'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { LeadFinderProviderSummary } from '@/lib/connectors/lead-finder';
import type { LeadRow } from '@/lib/clients-view';
import type { DiscoveredLeadCandidate } from '@/lib/lead-finder/engine';
import { WhatsAppDraftModal } from '@/components/clients/WhatsAppDraftModal';
import type { WhatsAppProspectContext } from '@/lib/whatsapp-url';

const PRIORITY_BADGE: Record<'Hot' | 'Warm' | 'Cold', string> = {
  Hot: 'bg-red-500/15 text-red-400 border-red-500/30',
  Warm: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Cold: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
};

export function LeadFinderModal({
  onClose,
  onSaved,
  onOpenWhatsApp,
}: {
  onClose: () => void;
  onSaved: (newLeads: LeadRow[], summary: string) => void;
  onOpenWhatsApp?: (target: WhatsAppProspectContext) => void;
}) {
  const [localWaTarget, setLocalWaTarget] = useState<WhatsAppProspectContext | null>(null);
  const triggerWhatsApp = onOpenWhatsApp ?? setLocalWaTarget;
  const [providers, setProviders] = useState<LeadFinderProviderSummary | null>(null);
  const [icp, setIcp] = useState('');
  const [location, setLocation] = useState('');
  const [lookalikeUrl, setLookalikeUrl] = useState('');
  const [offer, setOffer] = useState('AI automation, web systems, and growth sprints');
  const [source, setSource] = useState<'auto' | 'firecrawl' | 'exa' | 'serper' | 'google_places'>('auto');
  const [limit, setLimit] = useState(10);

  const [discovering, setDiscovering] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [providersUsed, setProvidersUsed] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<DiscoveredLeadCandidate[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    fetch('/api/leads/discover')
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.ok && data.providers) {
          setProviders(data.providers);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectableCount = useMemo(
    () => (candidates ? candidates.filter((c) => selectedIds.has(c.id)).length : 0),
    [candidates, selectedIds],
  );

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (icp.trim().length < 3) {
      setError('Enter a target business description or ICP query.');
      return;
    }

    setDiscovering(true);
    setError(null);
    setWarnings([]);
    setProvidersUsed([]);
    try {
      const res = await fetch('/api/leads/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'discover',
          icp: icp.trim(),
          location: location.trim() || undefined,
          offer: offer.trim() || undefined,
          lookalikeUrl: lookalikeUrl.trim() || undefined,
          source,
          limit,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to discover leads');
      }
      const list = Array.isArray(data.candidates)
        ? (data.candidates as DiscoveredLeadCandidate[])
        : [];
      setCandidates(list);
      setProvidersUsed(Array.isArray(data.providersUsed) ? data.providersUsed : []);
      setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setSelectedIds(new Set(list.filter((c) => !c.alreadyInCrm).map((c) => c.id)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDiscovering(false);
    }
  };

  const toggleSelectAll = () => {
    if (!candidates) return;
    if (selectableCount === candidates.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(candidates.map((c) => c.id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSaveSelected = async () => {
    if (!candidates || selectableCount === 0) return;
    const chosen = candidates.filter((c) => selectedIds.has(c.id));
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/leads/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'save', candidates: chosen }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to save leads');
      }

      const intelByLeadId = new Map<string, { ai_score: number; priority_label: string }>();
      for (const item of Array.isArray(data.intelligence) ? data.intelligence : []) {
        intelByLeadId.set(String(item.lead_id), {
          ai_score: Number(item.ai_score ?? 50),
          priority_label: String(item.priority_label ?? 'Warm'),
        });
      }

      const savedRows: LeadRow[] = (Array.isArray(data.leads) ? data.leads : []).map((l: any) => {
        const intel = intelByLeadId.get(String(l.id));
        return {
          id: String(l.id),
          name: String(l.client_name ?? 'Prospect'),
          email: String(l.client_email ?? ''),
          company: l.company_name ?? null,
          phone: l.phone ?? null,
          address: l.address ?? null,
          latitude: typeof l.latitude === 'number' ? l.latitude : null,
          longitude: typeof l.longitude === 'number' ? l.longitude : null,
          goals: l.goals ?? null,
          problem: l.problem_statement ?? null,
          budget: l.budget_range ?? null,
          timeline: l.timeline ?? null,
          status: String(l.status ?? 'new'),
          statusLabel: 'New',
          priority: intel?.priority_label ?? 'Warm',
          aiScore: intel?.ai_score ?? 50,
          proposalSent: Boolean(l.proposal_sent),
          createdAt: String(l.created_at ?? new Date().toISOString()),
          age: 'just now',
        };
      });

      const count = Number(data.importedCount ?? savedRows.length);
      const skipped = Number(data.skippedExisting ?? 0);
      const summary = [
        `Saved ${count} AI-audited lead${count === 1 ? '' : 's'} to database`,
        skipped > 0 ? `${skipped} duplicate${skipped === 1 ? '' : 's'} skipped` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      onSaved(savedRows, summary);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl rounded-xl border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 border-b border-[var(--color-border,#2a2a2a)] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text,#f4f5f7)]">
              Autonomous Lead Finder &amp; Site Auditor
            </h3>
            <p className="text-xs text-[var(--color-muted,#888)] mt-0.5">
              Discovers ICP companies via Serper, Exa.ai, and Google Places, audits live websites for conversion pain &amp; contact info, verifies email MX records, and scores fit before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--color-muted,#888)] hover:text-white text-sm shrink-0"
            aria-label="Close lead finder modal"
          >
            x
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[84vh] overflow-y-auto">
          {providers && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[var(--color-muted,#888)] font-medium">Providers:</span>
                {[
                  { label: 'Firecrawl', ok: providers.firecrawl },
                  { label: 'Serper', ok: providers.serper },
                  { label: 'Exa.ai', ok: providers.exa },
                  { label: 'Google Places', ok: providers.googlePlaces },
                  { label: 'Hunter (optional)', ok: providers.hunter },
                ].map((p) => (
                  <span
                    key={p.label}
                    className={`rounded px-2 py-0.5 border ${
                      p.ok
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] text-[var(--color-muted,#888)]'
                    }`}
                  >
                    {p.label}: {p.ok ? 'Ready' : 'Not set'}
                  </span>
                ))}
              </div>
              {!providers.anyDiscoveryConfigured && (
                <Link
                  href="/integrations"
                  onClick={onClose}
                  className="text-blue-400 font-medium hover:underline"
                >
                  Add free API keys in Connections
                </Link>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-md bg-red-500/10 border border-red-500/20 p-2.5 text-xs text-red-400">
              {error}
            </div>
          )}

          <form onSubmit={handleDiscover} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                  ICP / Target Business *
                </label>
                <input
                  type="text"
                  required
                  value={icp}
                  onChange={(e) => setIcp(e.target.value)}
                  placeholder="e.g. Med spas and dental clinics running ads with outdated booking"
                  className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                  Location (Optional)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Austin, TX or Nairobi, Kenya"
                  className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                  Lookalike Client URL (Exa /findSimilar)
                </label>
                <input
                  type="url"
                  value={lookalikeUrl}
                  onChange={(e) => setLookalikeUrl(e.target.value)}
                  placeholder="https://your-best-client.com"
                  className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                  Your Offer (For AI Scoring)
                </label>
                <input
                  type="text"
                  value={offer}
                  onChange={(e) => setOffer(e.target.value)}
                  className="w-full mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-3 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                    Source
                  </label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as any)}
                    className="mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
                  >
                    <option value="auto">Auto (All Configured)</option>
                    <option value="firecrawl">Firecrawl (Web Search + Deep Scrape)</option>
                    <option value="serper">Serper (Search + Maps)</option>
                    <option value="exa">Exa.ai (Neural + Lookalikes)</option>
                    <option value="google_places">Google Places</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--color-muted,#888)] uppercase">
                    Max Leads
                  </label>
                  <select
                    value={limit}
                    onChange={(e) => setLimit(Number(e.target.value))}
                    className="mt-1 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1.5 text-xs text-[var(--color-text,#f4f5f7)]"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={discovering || (providers !== null && !providers.anyDiscoveryConfigured)}
                className="rounded-lg bg-[var(--color-accent,#3b82f6)] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
              >
                {discovering ? 'Discovering & Auditing Sites...' : 'Run AI Lead Discovery'}
              </button>
            </div>
          </form>

          {warnings.length > 0 && (
            <div className="rounded-md border border-amber-500/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-300 space-y-1">
              {warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          {candidates && (
            <div className="space-y-3 pt-2 border-t border-[var(--color-border,#2a2a2a)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-[var(--color-text,#f4f5f7)]">
                    Found {candidates.length} prospects
                  </span>
                  {providersUsed.length > 0 && (
                    <span className="text-[11px] text-[var(--color-muted,#888)]">
                      via {providersUsed.join(', ')}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-[11px] text-blue-400 hover:underline"
                >
                  {selectableCount === candidates.length ? 'Deselect all' : 'Select all'}
                </button>
              </div>

              {candidates.length === 0 ? (
                <div className="rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] p-6 text-center text-xs text-[var(--color-muted,#888)]">
                  No matching companies returned for that query. Try broadening the ICP or location.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border border-[var(--color-border,#2a2a2a)]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] text-[10px] uppercase tracking-wider text-[var(--color-muted,#888)]">
                        <th className="px-2.5 py-2 w-8">Pick</th>
                        <th className="px-2.5 py-2 font-medium">Company &amp; Site</th>
                        <th className="px-2.5 py-2 font-medium">Verified Contact</th>
                        <th className="px-2.5 py-2 font-medium">AI Fit</th>
                        <th className="px-2.5 py-2 font-medium">Audit &amp; Pain Signals</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border,#2a2a2a)]">
                      {candidates.map((c) => {
                        const checked = selectedIds.has(c.id);
                        return (
                          <tr key={c.id} className="align-top hover:bg-white/[0.02]">
                            <td className="px-2.5 py-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleRow(c.id)}
                                className="rounded border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)]"
                              />
                            </td>
                            <td className="px-2.5 py-2.5 space-y-1 min-w-[170px]">
                              <div className="font-medium text-[var(--color-text,#f4f5f7)] flex items-center gap-1.5 flex-wrap">
                                <span>{c.companyName}</span>
                                {c.alreadyInCrm && (
                                  <span className="rounded px-1.5 py-0.5 text-[10px] bg-zinc-500/20 text-zinc-300">
                                    In CRM
                                  </span>
                                )}
                              </div>
                              {c.website && (
                                <a
                                  href={c.website}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block text-[11px] text-blue-400 hover:underline truncate max-w-[200px]"
                                >
                                  {c.domain || c.website}
                                </a>
                              )}
                              <div className="text-[10px] text-[var(--color-muted,#888)]">
                                {c.source.replace('_', ' ')}
                                {c.rating != null ? ` · ${c.rating}/5 (${c.reviewCount ?? 0})` : ''}
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 space-y-1 min-w-[160px]">
                              {c.email ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[var(--color-text,#f4f5f7)] break-all">
                                    {c.email}
                                  </span>
                                  {c.emailStatus === 'verified_mx' && (
                                    <span className="rounded px-1 py-0.5 text-[9px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                      MX Verified
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[var(--color-muted,#666)]">No email</span>
                              )}
                              {c.phone && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    triggerWhatsApp({
                                      kind: 'prospect',
                                      name: c.contactName || c.companyName,
                                      company: c.companyName,
                                      phone: c.phone!,
                                      email: c.email,
                                      problem: c.problemStatement,
                                      address: c.address,
                                      priority: c.priority,
                                    });
                                  }}
                                  title="Draft personalized WhatsApp message with AI"
                                  className="text-[11px] text-emerald-400 hover:underline text-left"
                                >
                                  {c.phone} · WhatsApp
                                </button>
                              )}
                              {c.linkedinUrl && (
                                <a
                                  href={c.linkedinUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block text-[10px] text-blue-400 hover:underline"
                                >
                                  LinkedIn
                                </a>
                              )}
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold tabular-nums text-[var(--color-text,#f4f5f7)]">
                                  {c.aiScore}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_BADGE[c.priority]}`}
                                >
                                  {c.priority}
                                </span>
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 space-y-1 min-w-[230px]">
                              <p className="text-[11px] text-[var(--color-text,#f4f5f7)] leading-snug">
                                {c.problemStatement}
                              </p>
                              {(c.techStack.length > 0 || c.adSignals.length > 0) && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {c.techStack.map((t) => (
                                    <span
                                      key={t}
                                      className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-[var(--color-muted,#aaa)]"
                                    >
                                      {t}
                                    </span>
                                  ))}
                                  {c.adSignals.map((a) => (
                                    <span
                                      key={a}
                                      className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[10px] text-purple-300"
                                    >
                                      {a}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded px-3 py-1.5 text-xs text-[var(--color-muted,#888)] hover:text-white"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSaveSelected}
                  disabled={saving || selectableCount === 0}
                  className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : `Save ${selectableCount} Selected Lead${selectableCount === 1 ? '' : 's'} to Database`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {!onOpenWhatsApp && (
        <WhatsAppDraftModal target={localWaTarget} onClose={() => setLocalWaTarget(null)} />
      )}
    </div>
  );
}
