'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { GripVertical, Hand, Menu, MoreHorizontal, PanelLeft, Pencil, ShoppingBag, Trash2 } from 'lucide-react';
import {
  shoppingApi,
  triggerRunExecution,
  useShoppingChat,
  type ShoppingProfileResponse,
} from '@/components/shopping/api';
import { ShoppingComposer } from '@/components/shopping/ShoppingComposer';
import { ShoppingLiveBrowser } from '@/components/shopping/ShoppingLiveBrowser';
import { MessageItem, type MessageActions } from '@/components/shopping/ShoppingMessages';
import { StatusBadge, StatusDot } from '@/components/shopping/ShoppingStatus';
import { useDialog } from '@/components/ui/use-dialog';
import type {
  ShoppingBrowserState,
  ShoppingChatViewData,
  ShoppingConversationStatus,
} from '@/lib/shopping/types';

const PROMPT_SUGGESTIONS = [
  'Find wireless headphones under $150 on Target',
  'Compare the best-rated air fryers across Amazon and Target',
  'Find a birthday gift for a 10-year-old, around $40',
  'Compare noise-canceling earbuds under $200 on Best Buy',
];

export function ShoppingChatView({
  conversationId,
  profile,
  desktopRailOpen,
  onToggleDesktopRail,
  onMutated,
  onOpenMobileRail,
}: {
  conversationId?: string;
  profile: ShoppingProfileResponse | null;
  desktopRailOpen?: boolean;
  onToggleDesktopRail?: () => void;
  onMutated: () => void;
  onOpenMobileRail?: () => void;
}) {
  const { chat, refresh } = useShoppingChat(conversationId);
  const router = useRouter();
  const [tab, setTab] = useState<'chat' | 'browser'>('chat');
  const [error, setError] = useState<string>();
  const [splitPct, setSplitPct] = useState(32);
  const containerRef = useRef<HTMLDivElement>(null);

  if (conversationId && chat === undefined) return <ChatSkeleton />;
  if (conversationId && chat === null) return <ConversationNotFound />;

  async function attempt(action: () => Promise<unknown>) {
    setError(undefined);
    try {
      await action();
      await refresh();
      onMutated();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  }

  const runId = chat?.latestRunId ?? undefined;
  const liveViewUrl = chat?.liveViewUrl ?? profile?.liveViewUrl ?? null;
  const currentUrl = chat?.currentUrl ?? profile?.currentUrl ?? null;
  const browser: ShoppingBrowserState = chat?.browser ?? (liveViewUrl ? 'idle' : 'asleep');
  const latestRun = chat?.messages.findLast((m) => m.runId === runId)?.run;

  const onSend = (text: string) =>
    attempt(async () => {
      const res = await shoppingApi.send({ conversationId: chat?.id, text });
      triggerRunExecution(res.runId);
      if (!chat) router.push(`/shopping/${res.conversationId}`);
    });

  const onTakeControl = () => {
    if (runId) void attempt(() => shoppingApi.takeControl(runId));
    setTab('browser');
  };

  const actions: MessageActions = {
    onTakeControl,
    onRetry: () =>
      chat &&
      void attempt(async () => {
        const res = await shoppingApi.retry(chat.id);
        triggerRunExecution(res.runId);
      }),
    onCheckout: () => setTab('browser'),
    onAddToCart: (product) =>
      void attempt(async () => {
        const res = await shoppingApi.addToCart(product.id);
        triggerRunExecution(res.runId);
      }),
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const onMove = (ev: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(22, Math.min(60, pct)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const chatPanel = (
    <ChatPanel
      chat={chat ?? undefined}
      browser={browser}
      profile={profile}
      error={error}
      actions={actions}
      onSend={onSend}
      onStop={() => runId && void attempt(() => shoppingApi.stopRun(runId))}
      onMutated={onMutated}
      onOpenMobileRail={onOpenMobileRail}
      desktopRailOpen={desktopRailOpen}
      onToggleDesktopRail={onToggleDesktopRail}
    />
  );

  const liveBrowser = (
    <ShoppingLiveBrowser
      state={browser}
      activity={latestRun?.status === 'running' ? latestRun.steps.at(-1)?.label : undefined}
      helpRequest={latestRun?.helpRequest}
      liveViewUrl={liveViewUrl}
      currentUrl={currentUrl}
      onTakeControl={onTakeControl}
      onHandBack={() =>
        runId &&
        void attempt(async () => {
          const res = await shoppingApi.handBack(runId);
          if (res.shouldExecute) triggerRunExecution(runId);
        })
      }
      onClose={() => void attempt(() => shoppingApi.closeBrowser())}
    />
  );

  return (
    <>
      {/* Desktop: resizable split */}
      <div ref={containerRef} className="hidden min-h-0 flex-1 lg:flex">
        <div style={{ width: `${splitPct}%` }} className="min-w-[300px] flex flex-col border-r border-os-border">
          {chatPanel}
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize chat and browser panels"
          onPointerDown={startResize}
          className="group relative flex w-2 shrink-0 cursor-col-resize items-center justify-center bg-os-bg2 transition-colors hover:bg-os-surface2"
        >
          <GripVertical className="h-3.5 w-3.5 text-os-dim group-hover:text-os-text" />
        </div>
        <div className="min-w-0 flex-1 flex flex-col">{liveBrowser}</div>
      </div>

      {/* Mobile and tablet: Chat / Browser tabs */}
      <div className="flex min-h-0 flex-1 flex-col lg:hidden">
        <div className="flex border-b border-os-border bg-os-bg2 p-1.5 gap-1">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`flex-1 rounded-sm-t py-1.5 text-xs font-medium transition-colors ${
              tab === 'chat' ? 'bg-os-surface2 text-os-text' : 'text-os-muted hover:text-os-text'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setTab('browser')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-sm-t py-1.5 text-xs font-medium transition-colors ${
              tab === 'browser' ? 'bg-os-surface2 text-os-text' : 'text-os-muted hover:text-os-text'
            }`}
          >
            Browser
            {(browser === 'agent' || browser === 'waiting') && (
              <StatusDot status={browser === 'agent' ? 'running' : 'paused'} />
            )}
          </button>
        </div>
        <div className={tab === 'chat' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>{chatPanel}</div>
        <div className={tab === 'browser' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          {liveBrowser}
        </div>
      </div>
    </>
  );
}

function ChatPanel({
  chat,
  browser,
  profile,
  error,
  actions,
  onSend,
  onStop,
  onMutated,
  onOpenMobileRail,
  desktopRailOpen,
  onToggleDesktopRail,
}: {
  chat?: ShoppingChatViewData;
  browser: ShoppingBrowserState;
  profile: ShoppingProfileResponse | null;
  error?: string;
  actions: MessageActions;
  onSend: (text: string) => Promise<boolean>;
  onStop: () => void;
  onMutated: () => void;
  onOpenMobileRail?: () => void;
  desktopRailOpen?: boolean;
  onToggleDesktopRail?: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = chat?.messages ?? [];
  const status: ShoppingConversationStatus = chat?.status ?? 'idle';
  const userInControl = browser === 'user';
  const products = new Map((chat?.products ?? []).map((p) => [p.id, p]));

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length, messages.at(-1)?.run?.steps.length]);

  return (
    <div className="flex h-full flex-col bg-os-surface">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-os-border px-3.5">
        {onOpenMobileRail && (
          <button
            type="button"
            onClick={onOpenMobileRail}
            aria-label="Open shopping conversations"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-sm-t text-os-muted hover:bg-os-surface2 hover:text-os-text md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}
        {onToggleDesktopRail && (
          <button
            type="button"
            onClick={onToggleDesktopRail}
            aria-label={desktopRailOpen ? 'Hide conversations' : 'Show conversations'}
            title={desktopRailOpen ? 'Hide conversations' : 'Show conversations'}
            className="hidden h-7 w-7 shrink-0 place-items-center rounded-sm-t text-os-muted hover:bg-os-surface2 hover:text-os-text md:grid"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        )}
        <h1 className="min-w-0 flex-1 truncate text-xs font-medium text-os-text">
          {chat?.title ?? 'New shopping chat'}
        </h1>
        {userInControl ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-os-accent/35 bg-os-accent/10 px-2.5 py-1 text-[11px] font-medium text-os-accent">
            <Hand className="h-3 w-3" />
            You are in control
          </span>
        ) : (
          <StatusBadge status={status} />
        )}
        {chat && (
          <ConversationMenu
            conversationId={chat.id}
            title={chat.title}
            onMutated={onMutated}
          />
        )}
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <EmptyState onPick={onSend} />
        ) : (
          <div className="mx-auto max-w-2xl space-y-5 px-4 py-5">
            {messages.map((message) => (
              <MessageItem
                key={message.id}
                message={message}
                products={products}
                isLatest={message.runId !== null && message.runId === chat?.latestRunId}
                actions={actions}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-2xl px-4 pb-4 pt-2">
        <ShoppingComposer
          running={status === 'running' && !userInControl}
          profile={profile}
          onSend={onSend}
          onStop={onStop}
        />
        {error && <p className="mt-2 px-1 text-xs text-os-err">{error}</p>}
      </div>
    </div>
  );
}

function ConversationMenu({
  conversationId,
  title,
  onMutated,
}: {
  conversationId: string;
  title: string;
  onMutated: () => void;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);
  const [name, setName] = useState(title);

  const renameDlg = useDialog({
    open: dialog === 'rename',
    onClose: () => setDialog(null),
    labelledBy: 'shopping-rename-title',
  });
  const deleteDlg = useDialog({
    open: dialog === 'delete',
    onClose: () => setDialog(null),
    labelledBy: 'shopping-delete-title',
  });

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="Conversation options"
        className="grid h-7 w-7 place-items-center rounded-sm-t text-os-muted hover:bg-os-surface2 hover:text-os-text"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-0 top-8 z-40 w-44 rounded-md-t border border-os-border-strong bg-os-surface p-1 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setName(title);
                setDialog('rename');
              }}
              className="flex w-full items-center gap-2 rounded-sm-t px-2.5 py-1.5 text-left text-xs text-os-text hover:bg-os-surface2"
            >
              <Pencil className="h-3.5 w-3.5 text-os-muted" />
              Rename
            </button>
            <div className="my-1 h-px bg-os-hairline" />
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setDialog('delete');
              }}
              className="flex w-full items-center gap-2 rounded-sm-t px-2.5 py-1.5 text-left text-xs text-os-err hover:bg-os-err/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete conversation
            </button>
          </div>
        </>
      )}

      {dialog === 'rename' && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-os-bg/75 p-4 backdrop-blur-sm">
          <div
            {...renameDlg.props}
            className="w-full max-w-sm rounded-md-t border border-os-border-strong bg-os-surface p-5 shadow-2xl"
          >
            <h2 id="shopping-rename-title" className="text-sm font-semibold text-os-text">
              Rename conversation
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!name.trim()) return;
                await shoppingApi.renameConversation(conversationId, name.trim());
                setDialog(null);
                onMutated();
              }}
              className="mt-4 space-y-4"
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                autoFocus
                aria-label="Conversation name"
                className="h-9 w-full rounded-sm-t border border-os-border-strong bg-os-bg2 px-3 text-xs text-os-text outline-none focus:border-os-accent"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  data-dialog-close
                  onClick={() => setDialog(null)}
                  className="rounded-sm-t border border-os-border px-3 py-1.5 text-xs text-os-muted hover:text-os-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="rounded-sm-t bg-os-accent px-3.5 py-1.5 text-xs font-medium text-os-ink disabled:opacity-40"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {dialog === 'delete' && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-os-bg/75 p-4 backdrop-blur-sm">
          <div
            {...deleteDlg.props}
            className="w-full max-w-sm rounded-md-t border border-os-border-strong bg-os-surface p-5 shadow-2xl"
          >
            <h2 id="shopping-delete-title" className="text-sm font-semibold text-os-text">
              Delete this conversation?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-os-muted">
              Its messages and product results are deleted permanently. Your persistent store cart is not affected.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                data-dialog-close
                onClick={() => setDialog(null)}
                className="rounded-sm-t border border-os-border px-3 py-1.5 text-xs text-os-muted hover:text-os-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setDialog(null);
                  router.push('/shopping');
                  await shoppingApi.deleteConversation(conversationId);
                  onMutated();
                }}
                className="rounded-sm-t bg-os-err px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
      <span className="mb-4 grid h-11 w-11 place-items-center rounded-full border border-os-border-strong bg-os-surface2 text-os-accent">
        <ShoppingBag className="h-5 w-5" />
      </span>
      <h2 className="text-xl font-semibold tracking-tight text-os-text sm:text-2xl">
        What are we shopping for?
      </h2>
      <p className="mt-2 max-w-sm text-xs leading-relaxed text-os-muted">
        Your AI shopping agent searches Target, Amazon, Walmart, Best Buy, and public stores in a live browser you can control anytime.
      </p>
      <div className="mt-7 grid w-full max-w-lg gap-2 sm:grid-cols-2">
        {PROMPT_SUGGESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPick(prompt)}
            className="rounded-md-t border border-os-border bg-os-surface2 px-3.5 py-2.5 text-left text-xs text-os-muted transition-colors hover:border-os-border-strong hover:text-os-text"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex flex-1 flex-col gap-4 p-5 lg:max-w-[32%] lg:border-r lg:border-os-border">
        <div className="h-4 w-44 animate-pulse rounded bg-os-surface2" />
        <div className="ml-auto h-9 w-2/3 animate-pulse rounded bg-os-surface2" />
        <div className="h-24 w-full animate-pulse rounded bg-os-surface2" />
        <div className="h-36 w-full animate-pulse rounded bg-os-surface2" />
      </div>
      <div className="hidden flex-1 p-3 lg:block">
        <div className="h-full w-full animate-pulse rounded bg-os-surface2" />
      </div>
    </div>
  );
}

function ConversationNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-base font-semibold text-os-text">Conversation not found</h1>
      <p className="max-w-sm text-xs text-os-muted">
        It may have been deleted, or the conversation URL is incorrect.
      </p>
      <Link
        href="/shopping"
        className="rounded-sm-t bg-os-accent px-3.5 py-2 text-xs font-medium text-os-ink"
      >
        Start a new chat
      </Link>
    </div>
  );
}
