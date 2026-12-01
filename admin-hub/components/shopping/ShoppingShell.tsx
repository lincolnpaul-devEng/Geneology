'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PanelLeftClose, Plug, Plus, RotateCcw, Settings, ShoppingBag, X } from 'lucide-react';
import {
  shoppingApi,
  useShoppingConversations,
  useShoppingProfile,
} from '@/components/shopping/api';
import { ShoppingChatView } from '@/components/shopping/ShoppingChatView';
import { StatusDot } from '@/components/shopping/ShoppingStatus';
import { useDialog } from '@/components/ui/use-dialog';

const GROUPS = ['Today', 'Yesterday', 'Previous 7 days', 'Older'] as const;

function groupOf(ts: number): (typeof GROUPS)[number] {
  const today = new Date().setHours(0, 0, 0, 0);
  const day = 24 * 60 * 60 * 1000;
  if (ts >= today) return 'Today';
  if (ts >= today - day) return 'Yesterday';
  if (ts >= today - 7 * day) return 'Previous 7 days';
  return 'Older';
}

export function ShoppingShell({ conversationId }: { conversationId?: string }) {
  const { conversations, refresh: refreshList } = useShoppingConversations();
  const { profile, refresh: refreshProfile } = useShoppingProfile();
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [desktopRailOpen, setDesktopRailOpen] = useState(!conversationId);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    setDesktopRailOpen(!conversationId);
  }, [conversationId]);

  const handleMutated = () => {
    void refreshList();
    void refreshProfile();
  };

  const railContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-os-bg2">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-os-border px-3.5">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-tight text-os-text">
          <ShoppingBag className="h-4 w-4 text-os-accent" />
          Shopping Agent
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Shopping settings"
            className="grid h-7 w-7 place-items-center rounded-sm-t text-os-muted hover:bg-os-surface2 hover:text-os-text"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDesktopRailOpen(false)}
            aria-label="Hide shopping conversations"
            className="hidden h-7 w-7 place-items-center rounded-sm-t text-os-muted hover:bg-os-surface2 hover:text-os-text md:grid"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="p-2.5">
        <Link
          href="/shopping"
          onClick={onNavigate}
          className="flex h-8 w-full items-center gap-2 rounded-sm-t border border-os-border-strong bg-os-surface px-2.5 text-xs font-medium text-os-text transition-colors hover:border-os-accent hover:text-os-accent"
        >
          <Plus className="h-3.5 w-3.5" />
          New chat
        </Link>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 pb-4" aria-label="Shopping conversations">
        {conversations === undefined ? (
          <div className="space-y-2 px-1 pt-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-5 animate-pulse rounded bg-os-surface2" />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-1.5 pt-2 text-xs text-os-dim">
            Your shopping threads will appear here.
          </p>
        ) : (
          GROUPS.map((group) => {
            const items = conversations.filter((c) => groupOf(c.lastMessageAt) === group);
            if (items.length === 0) return null;
            return (
              <div key={group}>
                <p className="px-1.5 pb-1 text-[10.5px] font-mono uppercase tracking-wider text-os-dim">
                  {group}
                </p>
                <ul className="space-y-0.5">
                  {items.map((conv) => {
                    const active = conv.id === conversationId;
                    return (
                      <li key={conv.id}>
                        <Link
                          href={`/shopping/${conv.id}`}
                          onClick={onNavigate}
                          className={`flex items-center gap-2 rounded-sm-t px-2 py-1.5 text-xs transition-colors ${
                            active
                              ? 'bg-os-surface2 font-medium text-os-text'
                              : 'text-os-muted hover:bg-os-surface2 hover:text-os-text'
                          }`}
                        >
                          <span className="min-w-0 flex-1 truncate">{conv.title}</span>
                          <StatusDot status={conv.status} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </nav>

      <div className="border-t border-os-border p-3 space-y-2">
        {profile && (
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-os-muted">
              <span>Monthly runs</span>
              <span>
                {profile.used} / {profile.limit}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-os-surface2">
              <div
                className="h-full bg-os-accent transition-all"
                style={{ width: `${Math.min(100, (profile.used / Math.max(1, profile.limit)) * 100)}%` }}
              />
            </div>
          </div>
        )}
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-os-dim">
            {profile?.configured ? 'Browserbase connected' : 'Browserbase not configured'}
          </span>
          <Link
            href="/integrations#browserbase"
            className="text-os-accent hover:underline"
          >
            Keys
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-[52px] z-10 flex overflow-hidden border-t border-os-border bg-os-surface md:left-[var(--sidebar-w,232px)]"
      style={{ right: 'var(--conductor-w, 0px)' }}
    >
      {/* Desktop rail (collapsible; hidden when active conversation opens) */}
      {desktopRailOpen && (
        <aside className="hidden w-56 shrink-0 border-r border-os-border md:block">
          {railContent()}
        </aside>
      )}

      {/* Mobile slide-over rail */}
      {mobileRailOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-72 border-r border-os-border bg-os-bg2">
            <div className="flex justify-end border-b border-os-border p-2">
              <button
                type="button"
                onClick={() => setMobileRailOpen(false)}
                aria-label="Close navigation"
                className="grid h-7 w-7 place-items-center text-os-muted hover:text-os-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {railContent(() => setMobileRailOpen(false))}
          </div>
          <div className="flex-1 bg-os-bg/60" onClick={() => setMobileRailOpen(false)} />
        </div>
      )}

      <ShoppingChatView
        conversationId={conversationId}
        profile={profile}
        desktopRailOpen={desktopRailOpen}
        onToggleDesktopRail={() => setDesktopRailOpen((v) => !v)}
        onMutated={handleMutated}
        onOpenMobileRail={() => setMobileRailOpen(true)}
      />

      {settingsOpen && (
        <ShoppingSettingsModal
          profile={profile}
          onClose={() => setSettingsOpen(false)}
          onUpdated={handleMutated}
        />
      )}
    </div>
  );
}

function ShoppingSettingsModal({
  profile,
  onClose,
  onUpdated,
}: {
  profile: ReturnType<typeof useShoppingProfile>['profile'];
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [limit, setLimit] = useState(String(profile?.limit ?? 500));
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const dlg = useDialog({
    open: true,
    onClose,
    labelledBy: 'shopping-settings-title',
  });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-os-bg/75 p-4 backdrop-blur-sm">
      <div
        {...dlg.props}
        className="w-full max-w-md rounded-md-t border border-os-border-strong bg-os-surface p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="shopping-settings-title" className="text-sm font-semibold text-os-text">
            Shopping Agent Settings
          </h2>
          <button
            type="button"
            data-dialog-close
            onClick={onClose}
            aria-label="Close settings"
            className="grid h-7 w-7 place-items-center rounded-sm-t text-os-muted hover:text-os-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-sm-t border border-os-border bg-os-bg2 p-3 text-xs">
            <p className="font-medium text-os-text">Telemetry this cycle</p>
            <dl className="mt-2 grid grid-cols-3 gap-2 font-mono text-[11px] text-os-muted">
              <div>
                <dt className="text-os-dim">Runs</dt>
                <dd className="mt-0.5 text-os-text">
                  {profile?.used ?? 0} / {profile?.limit ?? 500}
                </dd>
              </div>
              <div>
                <dt className="text-os-dim">Browser</dt>
                <dd className="mt-0.5 text-os-text">
                  {Math.round((profile?.totalBrowserSeconds ?? 0) / 60)}m
                </dd>
              </div>
              <div>
                <dt className="text-os-dim">Tokens</dt>
                <dd className="mt-0.5 text-os-text">
                  {((profile?.totalTokensIn ?? 0) + (profile?.totalTokensOut ?? 0)).toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const parsed = Number(limit);
              if (!Number.isInteger(parsed) || parsed < 1) {
                setMsg('Enter a whole number of at least 1.');
                return;
              }
              setSaving(true);
              setMsg(null);
              try {
                await shoppingApi.updateProfile(parsed);
                onUpdated();
                setMsg('Saved monthly run limit.');
              } catch (err) {
                setMsg(err instanceof Error ? err.message : 'Failed to save');
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-2"
          >
            <label className="block text-xs font-medium text-os-text">
              Monthly run cap
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={10000}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="h-8 flex-1 rounded-sm-t border border-os-border-strong bg-os-bg2 px-2.5 text-xs text-os-text outline-none focus:border-os-accent"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-sm-t bg-os-accent px-3 py-1.5 text-xs font-medium text-os-ink disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </form>

          <div className="rounded-sm-t border border-os-border bg-os-bg2 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-os-text">Persistent Browserbase session</p>
                <p className="mt-0.5 text-[11px] text-os-dim">
                  {profile?.hasContext
                    ? 'Active browser profile saves your carts and cookies across chats.'
                    : 'No saved browser profile yet.'}
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-sm-t border border-os-border-strong px-2.5 py-1 text-[11px] text-os-text hover:border-os-err hover:text-os-err"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset session
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    await shoppingApi.resetSession();
                    setConfirmReset(false);
                    onUpdated();
                    setMsg('Cleared persistent Browserbase context & closed active session.');
                  }}
                  className="shrink-0 rounded-sm-t bg-os-err px-2.5 py-1 text-[11px] font-medium text-white"
                >
                  Confirm reset
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-os-hairline pt-3">
            <Link
              href="/integrations#browserbase"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs text-os-accent hover:underline"
            >
              <Plug className="h-3.5 w-3.5" />
              Configure BROWSERBASE_API_KEY
            </Link>
            {msg && <span className="text-[11px] text-os-muted">{msg}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
