/**
 * The live topic catalog: what the SSE route can stream, where each snapshot
 * comes from and how often it re-reads while someone listens. One shared bus
 * per process — the pollers are long-lived, so the store handle is too
 * (SQLite singleton, one Postgres pool).
 *
 * Topics: `rail` + `chat:<agentId>` for /chats, `funnel` for /funnel, `board`
 * + `conductor` for /agents. Everything reads through the same dataStore seam
 * the routes use, so a pushed frame and a reload never disagree.
 */
import type { DataStore } from '@/lib/data-store';
import { dataStore } from '@/lib/data-store';
import { buildThread, railRows } from '@/lib/chats-view';
import { funnelResponseBody } from '@/lib/funnel-data';
import { buildBoardLivePayload } from '@/founderos/lib/board-live-server';
import { paperclipCockpitThread } from '@/founderos/lib/connectors/paperclip';
import {
  DEFAULT_OPERATOR_ID,
  getConversationView,
  listConversationsView,
} from '@/lib/shopping/service';
import { makeLiveBus, type LiveBus, type TopicHandler } from '@/lib/realtime/bus';

const CHAT_CADENCE_MS = 2_000;
const RAIL_CADENCE_MS = 5_000;
const BOARD_CADENCE_MS = 4_000;
const FUNNEL_CADENCE_MS = 30_000;

const BLANK_URL = 'http://localhost/live';

function chatHandler(agentId: string, db: DataStore): TopicHandler {
  return {
    cadenceMs: CHAT_CADENCE_MS,
    snapshot: async () => {
      const view = await buildThread(db, agentId, BLANK_URL);
      if (!view) return { sig: 'gone', data: null };
      const { mode: _m, sample: _s, ...thread } = view;
      const last = thread.messages[thread.messages.length - 1];
      return { sig: `${thread.messages.length}:${last?.id ?? ''}:${thread.projectName ?? ''}`, data: thread };
    },
  };
}

export function liveHub(): { bus: LiveBus; known: (topic: string) => boolean } {
  const db = dataStore();
  const chatHandlers = new Map<string, TopicHandler>();
  const statics: Record<string, TopicHandler> = {
    rail: {
      cadenceMs: RAIL_CADENCE_MS,
      snapshot: async () => {
        const rail = await railRows(db, BLANK_URL);
        return {
          sig: rail.threads.map((t) => `${t.agentId}:${t.messageCount}:${t.lastAt ?? ''}`).join('|'),
          data: { threads: rail.threads, roster: rail.roster },
        };
      },
    },
    funnel: {
      cadenceMs: FUNNEL_CADENCE_MS,
      snapshot: async () => {
        const body = await funnelResponseBody(new Date());
        return {
          sig: `${body.source}:${body.journeys.length}:${body.archived.length}:${body.journeys.map((j) => `${j.id}:${j.status}:${j.likelihood ?? ''}`).join('|')}`,
          data: body,
        };
      },
    },
    board: {
      cadenceMs: BOARD_CADENCE_MS,
      snapshot: async () => {
        const payload = await buildBoardLivePayload();
        return {
          sig: `${payload.connected}:${payload.agents.map((a) => a.status).join('')}:${payload.issues.length}:${payload.runs.length}:${payload.runs[0]?.id ?? ''}`,
          data: payload,
        };
      },
    },
    conductor: {
      cadenceMs: BOARD_CADENCE_MS,
      snapshot: async () => {
        const messages = await paperclipCockpitThread(50);
        return { sig: `${messages.length}:${messages.at(-1)?.id ?? ''}`, data: { messages } };
      },
    },
    dashboard: {
      cadenceMs: 2_000,
      snapshot: async () => {
        const [tasks, runs, messages] = await Promise.all([
          db.agentTasks.all().catch(() => []),
          db.agentRuns.recent(5).catch(() => []),
          db.agentMessages.recent(5).catch(() => []),
        ]);
        const sig = [
          tasks.slice(0, 10).map((t) => `${t.id}:${t.status}:${t.updatedAt || t.createdAt}`).join(','),
          runs.map((r) => `${r.id}:${r.ok ? 1 : 0}:${r.finishedAt || r.startedAt}`).join(','),
          messages.map((m) => `${m.id}:${m.createdAt}`).join(','),
        ].join('|');
        return { sig, data: { updated: Date.now() } };
      },
    },
    'shopping:list': {
      cadenceMs: 2_000,
      snapshot: async () => {
        const list = await listConversationsView(db, DEFAULT_OPERATOR_ID);
        return {
          sig: list.map((c) => `${c.id}:${c.status}:${c.lastMessageAt}:${c.title}`).join('|'),
          data: { conversations: list },
        };
      },
    },
  };
  const shoppingHandlers = new Map<string, TopicHandler>();
  const bus = makeLiveBus(statics, {
    resolve: (topic) => {
      if (topic.startsWith('shopping:conv:')) {
        const convId = topic.slice('shopping:conv:'.length);
        let h = shoppingHandlers.get(convId);
        if (!h) {
          h = {
            cadenceMs: 1_500,
            snapshot: async () => {
              const view = await getConversationView(db, convId, DEFAULT_OPERATOR_ID);
              if (!view) return { sig: 'gone', data: null };
              const lastMsg = view.messages.at(-1);
              const stepCount = view.messages.reduce((n, m) => n + (m.run?.steps.length ?? 0), 0);
              const lastStepId = lastMsg?.run?.steps.at(-1)?.id ?? '';
              return {
                sig: `${view.status}:${view.browser}:${view.liveViewUrl ?? ''}:${view.currentUrl ?? ''}:${view.messages.length}:${stepCount}:${lastStepId}:${lastMsg?.text?.length ?? 0}:${view.products.length}`,
                data: view,
              };
            },
          };
          shoppingHandlers.set(convId, h);
        }
        return h;
      }
      if (!topic.startsWith('chat:')) return null;
      const id = topic.slice(5);
      let handler = chatHandlers.get(id);
      if (!handler) {
        handler = chatHandler(id, db);
        chatHandlers.set(id, handler);
      }
      return handler;
    },
  });
  return {
    bus,
    known: (topic) =>
      Boolean(statics[topic] || topic.startsWith('chat:') || topic.startsWith('shopping:conv:')),
  };
}
