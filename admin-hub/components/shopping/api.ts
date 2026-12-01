'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLive } from '@/components/live/useLive';
import type {
  ShoppingChatViewData,
  ShoppingConversationListItem,
  ShoppingProfileUsage,
} from '@/lib/shopping/types';

export type ShoppingProfileResponse = ShoppingProfileUsage & {
  configured: boolean;
};

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok || body.ok === false) {
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return body;
}

export const shoppingApi = {
  profile: () => call<ShoppingProfileResponse>('/api/shopping/profile'),
  updateProfile: (monthlyRunLimit: number) =>
    call<ShoppingProfileResponse>('/api/shopping/profile', {
      method: 'PATCH',
      body: JSON.stringify({ monthlyRunLimit }),
    }),
  resetSession: () =>
    call<ShoppingProfileResponse>('/api/shopping/profile/reset-session', { method: 'POST' }),
  conversations: () =>
    call<{ conversations: ShoppingConversationListItem[] }>('/api/shopping/conversations'),
  conversation: (id: string) =>
    call<{ chat: ShoppingChatViewData }>(`/api/shopping/conversations/${encodeURIComponent(id)}`),
  send: (body: { conversationId?: string; text: string }) =>
    call<{ conversationId: string; runId: string }>('/api/shopping/conversations/send', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  renameConversation: (id: string, title: string) =>
    call<{ ok: true }>(`/api/shopping/conversations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (id: string) =>
    call<{ ok: true }>(`/api/shopping/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  stopRun: (runId: string) =>
    call<{ ok: true }>(`/api/shopping/runs/${encodeURIComponent(runId)}/stop`, { method: 'POST' }),
  takeControl: (runId: string) =>
    call<{ ok: true }>(`/api/shopping/runs/${encodeURIComponent(runId)}/take-control`, {
      method: 'POST',
    }),
  handBack: (runId: string) =>
    call<{ ok: true; shouldExecute: boolean }>(
      `/api/shopping/runs/${encodeURIComponent(runId)}/hand-back`,
      { method: 'POST' },
    ),
  retry: (conversationId: string) =>
    call<{ runId: string }>('/api/shopping/runs/retry', {
      method: 'POST',
      body: JSON.stringify({ conversationId }),
    }),
  addToCart: (productId: string) =>
    call<{ conversationId: string; runId: string }>('/api/shopping/runs/add-to-cart', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    }),
  closeBrowser: () => call<{ ok: true }>('/api/shopping/browser/close', { method: 'POST' }),
};

/** Fire-and-forget segment execution so the UI streams live steps via SSE/polling. */
export function triggerRunExecution(runId: string): void {
  void fetch(`/api/shopping/runs/${encodeURIComponent(runId)}/execute`, {
    method: 'POST',
    keepalive: true,
  }).catch(() => {});
}

export function useShoppingProfile() {
  const [profile, setProfile] = useState<ShoppingProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await shoppingApi.profile();
      setProfile(data);
    } catch {
      // ignore transient read error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useLive(['shopping:list'], () => {
    void refresh();
  });

  return { profile, loading, refresh };
}

export function useShoppingConversations() {
  const [conversations, setConversations] = useState<ShoppingConversationListItem[] | undefined>(
    undefined,
  );

  const refresh = useCallback(async () => {
    try {
      const res = await shoppingApi.conversations();
      setConversations(res.conversations);
    } catch {
      setConversations((cur) => cur ?? []);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useLive(['shopping:list'], (ev) => {
    const payload = ev.data as { conversations?: ShoppingConversationListItem[] } | null;
    if (payload?.conversations) setConversations(payload.conversations);
    else void refresh();
  });

  return { conversations, refresh };
}

export function useShoppingChat(conversationId?: string) {
  const [chat, setChat] = useState<ShoppingChatViewData | null | undefined>(
    conversationId ? undefined : null,
  );

  const refresh = useCallback(async () => {
    if (!conversationId) {
      setChat(null);
      return;
    }
    try {
      const res = await shoppingApi.conversation(conversationId);
      setChat(res.chat);
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes('not found')) {
        setChat(null);
      }
    }
  }, [conversationId]);

  useEffect(() => {
    setChat(conversationId ? undefined : null);
    void refresh();
  }, [conversationId, refresh]);

  useLive(
    conversationId ? [`shopping:conv:${conversationId}`] : [],
    (ev) => {
      if (ev.data === null) {
        setChat(null);
        return;
      }
      if (ev.data && typeof ev.data === 'object') {
        setChat(ev.data as ShoppingChatViewData);
      } else {
        void refresh();
      }
    },
    { enabled: Boolean(conversationId) },
  );

  // Fallback poll while active so serverless environments without sticky SSE stay smooth
  const active = chat?.status === 'running' || chat?.status === 'paused';
  useEffect(() => {
    if (!conversationId || !active) return;
    const t = setInterval(() => void refresh(), 2000);
    return () => clearInterval(t);
  }, [conversationId, active, refresh]);

  return { chat, refresh };
}
