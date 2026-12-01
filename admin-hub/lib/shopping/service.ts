import { randomUUID } from 'node:crypto';
import type { DataStore } from '@/lib/data-store';
import type {
  ShoppingBrowserState,
  ShoppingCartItem,
  ShoppingChatViewData,
  ShoppingConversationListItem,
  ShoppingConversationStatus,
  ShoppingProfileUsage,
  ShoppingRun,
} from '@/lib/shopping/types';

export const DEFAULT_OPERATOR_ID = 'operator';
export const DEFAULT_MONTHLY_LIMIT = 500;
export const RUNS_PER_HOUR = 30;
export const SEGMENT_TIMEOUT_MS = 11 * 60 * 1000;

export class ShoppingServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 400,
  ) {
    super(message);
  }
}

export function conversationStatus(run: Pick<ShoppingRun, 'status'> | null | undefined): ShoppingConversationStatus {
  if (run?.status === 'running') return 'running';
  if (run?.status === 'paused_for_user') return 'paused';
  if (run?.status === 'failed') return 'failed';
  return 'idle';
}

export function browserState(
  run: Pick<ShoppingRun, 'status' | 'pauseRequested'> | null | undefined,
  browserOpen: boolean,
): ShoppingBrowserState {
  if (run?.status === 'running') return run.pauseRequested ? 'user' : 'agent';
  if (run?.status === 'paused_for_user') return run.pauseRequested ? 'user' : 'waiting';
  return browserOpen ? 'idle' : 'asleep';
}

/** Add calendar months, clamped to the month's last day (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(ts: number, months: number): number {
  const d = new Date(ts);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d.getTime();
}

/** Monthly reset window anchored to profile creation timestamp. */
export function billingPeriod(createdAt: number, now: number): { start: number; end: number } {
  const a = new Date(createdAt);
  const n = new Date(now);
  let months = (n.getUTCFullYear() - a.getUTCFullYear()) * 12 + n.getUTCMonth() - a.getUTCMonth();
  if (addMonths(createdAt, months) > now) months--;
  return { start: addMonths(createdAt, months), end: addMonths(createdAt, months + 1) };
}

/** Lazy watchdog: fail any running segment that has exceeded SEGMENT_TIMEOUT_MS without finishing. */
export async function expireStaleRuns(
  db: DataStore,
  profileId = DEFAULT_OPERATOR_ID,
  now = Date.now(),
): Promise<number> {
  const active = await db.shopping.listRunningRuns(profileId);
  let expired = 0;
  for (const run of active) {
    if (now - run.segmentStartedAt > SEGMENT_TIMEOUT_MS) {
      await finishRun(db, run.id, 'failed', 'Your agent stopped responding, so the run was ended.', now);
      expired++;
    }
  }
  return expired;
}

export async function finishRun(
  db: DataStore,
  runId: string,
  status: 'completed' | 'failed' | 'cancelled',
  error?: string,
  now = Date.now(),
): Promise<ShoppingRun | null> {
  const run = await db.shopping.getRun(runId);
  if (!run) return null;
  const browsed = run.stepCount > 0;
  const hasProducts = (await db.shopping.listProductsByRun(runId)).length > 0;
  const countsTowardQuota = status === 'failed' ? hasProducts : browsed;
  return await db.shopping.patchRun(runId, {
    status,
    countsTowardQuota,
    pauseRequested: false,
    helpRequest: null,
    error: error ?? null,
    endedAt: now,
  });
}

export async function getProfileUsage(
  db: DataStore,
  profileId = DEFAULT_OPERATOR_ID,
  now = Date.now(),
): Promise<ShoppingProfileUsage> {
  const profile = await db.shopping.ensureProfile(profileId);
  const period = billingPeriod(profile.createdAt, now);
  const [used, totals] = await Promise.all([
    db.shopping.countCountedRunsSince(profileId, period.start),
    db.shopping.usageTotalsSince(profileId, period.start),
  ]);
  return {
    used,
    limit: profile.monthlyRunLimit,
    resetsAt: period.end,
    browserOpen: Boolean(profile.browserbaseSessionId),
    liveViewUrl: profile.liveViewUrl,
    currentUrl: profile.currentUrl,
    hasContext: Boolean(profile.browserbaseContextId),
    totalTokensIn: totals.tokensIn,
    totalTokensOut: totals.tokensOut,
    totalBrowserSeconds: totals.browserSeconds,
  };
}

export async function startRun(
  db: DataStore,
  profileId: string,
  conversationId: string,
  addToCartProductId?: string | null,
  now = Date.now(),
): Promise<string> {
  await expireStaleRuns(db, profileId, now);

  const latest = await db.shopping.latestRunForProfile(profileId);
  if (latest?.status === 'running') {
    throw new ShoppingServiceError('Your agent is already working. Stop it or wait for it to finish.', 409);
  }
  if (latest?.status === 'paused_for_user') {
    await finishRun(db, latest.id, 'cancelled', undefined, now);
  }

  const usage = await getProfileUsage(db, profileId, now);
  if (usage.used >= usage.limit) {
    throw new ShoppingServiceError(`You've used all ${usage.limit} runs for this period.`, 429);
  }

  const lastHourCount = await db.shopping.countRunsSince(profileId, now - 60 * 60 * 1000);
  if (lastHourCount >= RUNS_PER_HOUR) {
    throw new ShoppingServiceError("That's a lot of runs in an hour. Try again in a few minutes.", 429);
  }

  const runId = `srun-${randomUUID().slice(0, 10)}`;
  await db.shopping.insertRun({
    id: runId,
    conversationId,
    profileId,
    status: 'running',
    countsTowardQuota: false,
    pauseRequested: false,
    helpRequest: null,
    stepCount: 0,
    tokensIn: 0,
    tokensOut: 0,
    browserSeconds: 0,
    error: null,
    startedAt: now,
    segmentStartedAt: now,
    endedAt: null,
    addToCartProductId: addToCartProductId ?? null,
  });

  await db.shopping.insertMessage({
    id: `smsg-${randomUUID().slice(0, 10)}`,
    conversationId,
    role: 'assistant',
    text: null,
    runId,
    productIds: null,
    bestPickId: null,
    comparisonIds: null,
    cart: null,
    createdAt: now + 1,
  });

  await db.shopping.touchConversation(conversationId, now);
  return runId;
}

export async function sendMessage(
  db: DataStore,
  input: { conversationId?: string; text: string; profileId?: string },
  explicitNow?: number,
): Promise<{ conversationId: string; runId: string }> {
  const profileId = input.profileId ?? DEFAULT_OPERATOR_ID;
  const profile = await db.shopping.ensureProfile(profileId);
  const now = explicitNow ?? Math.max(Date.now(), profile.createdAt);

  const text = input.text.trim();
  if (!text) throw new ShoppingServiceError('Type a message first.', 400);
  if (text.length > 2000) throw new ShoppingServiceError('Keep messages under 2,000 characters.', 400);

  let conversationId = input.conversationId;
  if (conversationId) {
    const conv = await db.shopping.getConversation(conversationId);
    if (!conv || conv.profileId !== profileId) {
      throw new ShoppingServiceError('Conversation not found.', 404);
    }
  } else {
    conversationId = `sconv-${randomUUID().slice(0, 10)}`;
    const title = text.length > 60 ? `${text.slice(0, 57).trimEnd()}…` : text;
    await db.shopping.createConversation({
      id: conversationId,
      profileId,
      title,
      lastMessageAt: now,
      createdAt: now,
    });
  }

  // Validate run limits BEFORE committing user message? Wait — on both SQLite/PG we check limits cleanly:
  // Re-check active run / quota upfront so failed validation doesn't leave a dangling user message.
  await expireStaleRuns(db, profileId, now);
  const latest = await db.shopping.latestRunForProfile(profileId);
  if (latest?.status === 'running') {
    if (!input.conversationId) await db.shopping.deleteConversation(conversationId);
    throw new ShoppingServiceError('Your agent is already working. Stop it or wait for it to finish.', 409);
  }
  const usage = await getProfileUsage(db, profileId, now);
  if (usage.used >= usage.limit) {
    if (!input.conversationId) await db.shopping.deleteConversation(conversationId);
    throw new ShoppingServiceError(`You've used all ${usage.limit} runs for this period.`, 429);
  }
  const lastHourCount = await db.shopping.countRunsSince(profileId, now - 60 * 60 * 1000);
  if (lastHourCount >= RUNS_PER_HOUR) {
    if (!input.conversationId) await db.shopping.deleteConversation(conversationId);
    throw new ShoppingServiceError("That's a lot of runs in an hour. Try again in a few minutes.", 429);
  }

  await db.shopping.insertMessage({
    id: `smsg-${randomUUID().slice(0, 10)}`,
    conversationId,
    role: 'user',
    text,
    runId: null,
    productIds: null,
    bestPickId: null,
    comparisonIds: null,
    cart: null,
    createdAt: now,
  });

  const runId = await startRun(db, profileId, conversationId, null, now);
  return { conversationId, runId };
}

export async function listConversationsView(
  db: DataStore,
  profileId = DEFAULT_OPERATOR_ID,
): Promise<ShoppingConversationListItem[]> {
  await expireStaleRuns(db, profileId);
  const conversations = await db.shopping.listConversations(profileId, 100);
  return await Promise.all(
    conversations.map(async (c) => {
      const latestRun = await db.shopping.latestRunForConversation(c.id);
      return {
        id: c.id,
        title: c.title,
        lastMessageAt: c.lastMessageAt,
        status: conversationStatus(latestRun),
      };
    }),
  );
}

export async function getConversationView(
  db: DataStore,
  conversationId: string,
  profileId = DEFAULT_OPERATOR_ID,
): Promise<ShoppingChatViewData | null> {
  await expireStaleRuns(db, profileId);
  const [profile, conversation] = await Promise.all([
    db.shopping.ensureProfile(profileId),
    db.shopping.getConversation(conversationId),
  ]);
  if (!conversation || conversation.profileId !== profileId) return null;

  const [messages, runs, products] = await Promise.all([
    db.shopping.listMessages(conversationId),
    db.shopping.listRunsByConversation(conversationId),
    db.shopping.listProductsByConversation(conversationId),
  ]);

  const runsWithSteps = new Map(
    await Promise.all(
      runs.map(async (run) => {
        const steps = await db.shopping.listSteps(run.id);
        return [run.id, { ...run, steps }] as const;
      }),
    ),
  );
  const latestRun = runs.at(-1);

  return {
    id: conversation.id,
    title: conversation.title,
    status: conversationStatus(latestRun),
    browser: browserState(latestRun, Boolean(profile.browserbaseSessionId)),
    liveViewUrl: profile.liveViewUrl,
    currentUrl: profile.currentUrl,
    latestRunId: latestRun?.id ?? null,
    messages: messages.map((m) => ({
      ...m,
      run: m.runId ? runsWithSteps.get(m.runId) : undefined,
    })),
    products,
  };
}

export async function renameConversation(
  db: DataStore,
  conversationId: string,
  title: string,
  profileId = DEFAULT_OPERATOR_ID,
): Promise<void> {
  const conv = await db.shopping.getConversation(conversationId);
  if (!conv || conv.profileId !== profileId) throw new ShoppingServiceError('Conversation not found.', 404);
  const trimmed = title.trim().slice(0, 100);
  if (!trimmed) throw new ShoppingServiceError('Give it a name.', 400);
  await db.shopping.renameConversation(conversationId, trimmed);
}

export async function deleteConversation(
  db: DataStore,
  conversationId: string,
  profileId = DEFAULT_OPERATOR_ID,
): Promise<void> {
  const conv = await db.shopping.getConversation(conversationId);
  if (!conv || conv.profileId !== profileId) throw new ShoppingServiceError('Conversation not found.', 404);
  await db.shopping.deleteConversation(conversationId);
}

export async function recordStep(
  db: DataStore,
  runId: string,
  kind: string,
  label: string,
  now = Date.now(),
): Promise<'continue' | 'pause' | 'stop'> {
  const run = await db.shopping.getRun(runId);
  if (!run || run.status !== 'running') return 'stop';
  if (run.pauseRequested) {
    await db.shopping.patchRun(runId, { status: 'paused_for_user' });
    return 'pause';
  }
  await db.shopping.insertStep({
    id: `sstep-${randomUUID().slice(0, 10)}`,
    runId,
    kind,
    label,
    createdAt: now,
  });
  await db.shopping.patchRun(runId, { stepCount: run.stepCount + 1 });
  return 'continue';
}

export async function requestHumanHelp(
  db: DataStore,
  runId: string,
  message: string,
): Promise<void> {
  const run = await db.shopping.getRun(runId);
  if (run?.status !== 'running') return;
  await db.shopping.patchRun(runId, {
    status: 'paused_for_user',
    pauseRequested: false,
    helpRequest: message,
  });
}

export async function takeControl(
  db: DataStore,
  runId: string,
  profileId = DEFAULT_OPERATOR_ID,
): Promise<void> {
  const run = await db.shopping.getRun(runId);
  if (!run || run.profileId !== profileId) throw new ShoppingServiceError('Run not found.', 404);
  if (run.status === 'running' || run.status === 'paused_for_user') {
    await db.shopping.patchRun(runId, { pauseRequested: true });
  }
}

export async function handBack(
  db: DataStore,
  runId: string,
  profileId = DEFAULT_OPERATOR_ID,
  now = Date.now(),
): Promise<{ shouldExecute: boolean }> {
  const run = await db.shopping.getRun(runId);
  if (!run || run.profileId !== profileId) throw new ShoppingServiceError('Run not found.', 404);
  if (run.status === 'running') {
    await db.shopping.patchRun(runId, { pauseRequested: false });
    return { shouldExecute: false };
  }
  if (run.status === 'paused_for_user') {
    await db.shopping.patchRun(runId, {
      status: 'running',
      pauseRequested: false,
      helpRequest: null,
      segmentStartedAt: now,
    });
    return { shouldExecute: true };
  }
  return { shouldExecute: false };
}

export async function stopRun(
  db: DataStore,
  runId: string,
  profileId = DEFAULT_OPERATOR_ID,
): Promise<void> {
  const run = await db.shopping.getRun(runId);
  if (!run || run.profileId !== profileId) throw new ShoppingServiceError('Run not found.', 404);
  if (run.status === 'running' || run.status === 'paused_for_user') {
    await finishRun(db, runId, 'cancelled');
  }
}

export async function retryConversation(
  db: DataStore,
  conversationId: string,
  profileId = DEFAULT_OPERATOR_ID,
): Promise<{ runId: string }> {
  const conv = await db.shopping.getConversation(conversationId);
  if (!conv || conv.profileId !== profileId) throw new ShoppingServiceError('Conversation not found.', 404);
  const runId = await startRun(db, profileId, conversationId);
  return { runId };
}

export async function addToCartRun(
  db: DataStore,
  productId: string,
  profileId = DEFAULT_OPERATOR_ID,
  now = Date.now(),
): Promise<{ conversationId: string; runId: string }> {
  const product = await db.shopping.getProduct(productId);
  const conv = product ? await db.shopping.getConversation(product.conversationId) : null;
  if (!product || !conv || conv.profileId !== profileId) {
    throw new ShoppingServiceError('Product not found.', 404);
  }
  await expireStaleRuns(db, profileId, now);
  const latest = await db.shopping.latestRunForProfile(profileId);
  if (latest?.status === 'running') {
    throw new ShoppingServiceError('Your agent is already working. Stop it or wait for it to finish.', 409);
  }

  await db.shopping.insertMessage({
    id: `smsg-${randomUUID().slice(0, 10)}`,
    conversationId: conv.id,
    role: 'user',
    text: `Add the ${product.title} to my cart.`,
    runId: null,
    productIds: null,
    bestPickId: null,
    comparisonIds: null,
    cart: null,
    createdAt: now,
  });

  const runId = await startRun(db, profileId, conv.id, product.id, now);
  return { conversationId: conv.id, runId };
}

export async function closeBrowserSession(
  db: DataStore,
  profileId = DEFAULT_OPERATOR_ID,
  releaseFn?: (sessionId: string) => Promise<void>,
): Promise<void> {
  const profile = await db.shopping.ensureProfile(profileId);
  const latest = await db.shopping.latestRunForProfile(profileId);
  if (latest && (latest.status === 'running' || latest.status === 'paused_for_user')) {
    await finishRun(db, latest.id, 'cancelled');
  }
  if (profile.browserbaseSessionId) {
    if (releaseFn) {
      await releaseFn(profile.browserbaseSessionId).catch(() => {});
    }
    await db.shopping.patchProfile(profileId, {
      browserbaseSessionId: null,
      liveViewUrl: null,
      currentUrl: null,
    });
  }
}

export async function resetBrowserContext(
  db: DataStore,
  profileId = DEFAULT_OPERATOR_ID,
  releaseFn?: (sessionId: string) => Promise<void>,
): Promise<void> {
  await closeBrowserSession(db, profileId, releaseFn);
  await db.shopping.patchProfile(profileId, {
    browserbaseContextId: null,
    browserbaseSessionId: null,
    liveViewUrl: null,
    currentUrl: null,
  });
}

export async function completeSegment(
  db: DataStore,
  runId: string,
  args: {
    status?: 'completed' | 'failed';
    error?: string;
    usage?: { tokensIn: number; tokensOut: number; browserSeconds: number };
    reply?: {
      text: string;
      productIds?: string[];
      bestPickId?: string;
      comparisonIds?: string[];
      cart?: ShoppingCartItem[];
    };
  },
): Promise<void> {
  const run = await db.shopping.getRun(runId);
  if (!run) return;

  if (args.usage) {
    await db.shopping.patchRun(runId, {
      tokensIn: run.tokensIn + args.usage.tokensIn,
      tokensOut: run.tokensOut + args.usage.tokensOut,
      browserSeconds: run.browserSeconds + args.usage.browserSeconds,
    });
  }

  if (!args.status || run.status !== 'running') return;
  await finishRun(db, runId, args.status, args.error);

  if (args.reply) {
    const msg = await db.shopping.getMessageByRun(runId);
    if (msg) {
      await db.shopping.patchMessage(msg.id, {
        text: args.reply.text,
        productIds: args.reply.productIds ?? null,
        bestPickId: args.reply.bestPickId ?? null,
        comparisonIds: args.reply.comparisonIds ?? null,
        cart: args.reply.cart ?? null,
      });
    }
  }
}
