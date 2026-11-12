'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, Plus, Save, Trash2 } from 'lucide-react';
import { GButton, GInput, GTag } from '@/components/g';

type Project = {
  id: string;
  name: string;
  slug: string | null;
  is_active: boolean;
  total?: number;
};

type DayRow = {
  id: string;
  project_id: string;
  day: string;
  count: number;
  note: string | null;
};

function todayKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Manage portfolio project contribution days shown on the public skyline.
 * Lives on /setup under Tedora portfolio.
 */
export function SetupProjectContributions() {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [days, setDays] = useState<DayRow[]>([]);
  const [daysLoading, setDaysLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const [day, setDay] = useState(todayKey);
  const [count, setCount] = useState('1');
  const [note, setNote] = useState('');
  const [savingDay, setSavingDay] = useState(false);

  const loadProjects = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/tedora/projects', { cache: 'no-store' });
      const json = await res.json();
      setConfigured(Boolean(json.configured));
      const next = (json.projects ?? []) as Project[];
      setProjects(next);
      if (!json.ok && json.error) setError(json.error);
      setSelectedId((cur) => cur ?? next[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDays = useCallback(async (projectId: string) => {
    setDaysLoading(true);
    try {
      const res = await fetch(`/api/tedora/contributions?projectId=${encodeURIComponent(projectId)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      setDays(json.rows ?? []);
      if (!json.ok && json.error) setError(json.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDaysLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (selectedId) void loadDays(selectedId);
    else setDays([]);
  }, [selectedId, loadDays]);

  async function create() {
    if (!newName.trim()) {
      setError('Give the project a name');
      return;
    }
    setCreating(true);
    setError(null);
    setFlash(null);
    try {
      const res = await fetch('/api/tedora/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim() }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Create failed');
        return;
      }
      setNewName('');
      setFlash(`Added ${json.project?.name}`);
      setSelectedId(json.project?.id ?? null);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(p: Project) {
    setError(null);
    try {
      const res = await fetch('/api/tedora/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id, is_active: !p.is_active }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Update failed');
        return;
      }
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function saveDay() {
    if (!selectedId) {
      setError('Select a project first');
      return;
    }
    const n = Number(count);
    if (!Number.isFinite(n) || n < 0) {
      setError('Count must be 0 or more');
      return;
    }
    setSavingDay(true);
    setError(null);
    setFlash(null);
    try {
      const res = await fetch('/api/tedora/contributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedId,
          day,
          count: Math.floor(n),
          note: note.trim() || null,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Save failed');
        return;
      }
      setFlash(`Saved ${day}`);
      setNote('');
      await loadDays(selectedId);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingDay(false);
    }
  }

  async function removeDay(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/tedora/contributions?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Delete failed');
        return;
      }
      if (selectedId) {
        await loadDays(selectedId);
        await loadProjects();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const selected = projects.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="kg-setting">
      <div className="kg-setting-head">
        <Activity size={16} strokeWidth={1.7} aria-hidden="true" />
        <span className="kg-setting-title">Project contributions</span>
        <GTag tone={configured ? (projects.length ? 'ok' : 'warn') : 'warn'} dot>
          {loading ? '…' : !configured ? 'Not linked' : `${projects.length} projects`}
        </GTag>
      </div>
      <p className="kg-body">
        Days you log here power the contribution skyline on tedoraltd.com. Add a project, then enter daily
        counts — the public site sums active projects into one year view.
      </p>

      <div className="kg-setting-actions" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <GInput
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New project name"
          aria-label="New project name"
          className="kg-keyinput-field"
          disabled={loading || !configured}
        />
        <GButton
          variant="ink"
          size="sm"
          onClick={create}
          busy={creating}
          disabled={loading || !configured || !newName.trim()}
        >
          <Plus size={12} strokeWidth={1.8} aria-hidden="true" />
          Add project
        </GButton>
      </div>

      {projects.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className="kg-body"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                width: '100%',
                textAlign: 'left',
                padding: '8px 10px',
                borderRadius: 8,
                border: selectedId === p.id ? '1px solid var(--accent, #d0fe16)' : '1px solid var(--border)',
                background: selectedId === p.id ? 'color-mix(in oklab, var(--accent) 10%, transparent)' : 'transparent',
                cursor: 'pointer',
              }}
            >
              <span>
                <strong>{p.name}</strong>
                <span className="kg-mono" style={{ marginLeft: 8 }}>
                  {p.total ?? 0} total
                </span>
              </span>
              <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                <GTag tone={p.is_active ? 'ok' : 'warn'} dot>
                  {p.is_active ? 'Live' : 'Hidden'}
                </GTag>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleActive(p);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      void toggleActive(p);
                    }
                  }}
                  style={{ fontSize: 11, textDecoration: 'underline', cursor: 'pointer' }}
                >
                  {p.is_active ? 'Hide' : 'Show'}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {selected ? (
        <>
          <p className="kg-body" style={{ marginBottom: 8 }}>
            Log a day for <strong>{selected.name}</strong>
          </p>
          <div className="kg-setting-actions" style={{ flexWrap: 'wrap', gap: 8 }}>
            <GInput
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              aria-label="Contribution date"
              className="kg-keyinput-field"
              disabled={!configured}
            />
            <GInput
              type="number"
              min={0}
              step={1}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              aria-label="Contribution count"
              className="kg-keyinput-field"
              style={{ maxWidth: 96 }}
              disabled={!configured}
            />
            <GInput
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              aria-label="Note"
              className="kg-keyinput-field"
              disabled={!configured}
            />
            <GButton variant="ink" size="sm" onClick={saveDay} busy={savingDay} disabled={!configured}>
              <Save size={12} strokeWidth={1.8} aria-hidden="true" />
              Save day
            </GButton>
          </div>

          <div style={{ marginTop: 12 }}>
            {daysLoading ? (
              <p className="kg-body">Loading days…</p>
            ) : days.length === 0 ? (
              <p className="kg-body">No days logged yet for this project.</p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {days.slice(0, 40).map((r) => (
                  <li
                    key={r.id}
                    className="kg-mono"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '4px 0',
                    }}
                  >
                    <span>
                      {String(r.day).slice(0, 10)} · {r.count}
                      {r.note ? ` — ${r.note}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => void removeDay(r.id)}
                      aria-label={`Delete ${r.day}`}
                      style={{
                        background: 'transparent',
                        border: 0,
                        cursor: 'pointer',
                        color: 'inherit',
                        opacity: 0.7,
                        display: 'inline-flex',
                      }}
                    >
                      <Trash2 size={13} strokeWidth={1.7} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}

      {flash ? <p className="kg-body">{flash}</p> : null}
      {error ? <p className="kg-err-line">{error}</p> : null}
    </div>
  );
}
