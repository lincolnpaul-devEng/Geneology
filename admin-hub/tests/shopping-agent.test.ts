import { describe, expect, test, vi } from 'vitest';
import { openDb } from '@/lib/db';
import { dataStore } from '@/lib/data-store';
import { buildStoreSearchTarget, validatePublicShoppingUrl } from '@/lib/shopping/browser';
import { runShoppingSegment } from '@/lib/shopping/agent';
import {
  addMonths,
  addToCartRun,
  billingPeriod,
  closeBrowserSession,
  completeSegment,
  DEFAULT_OPERATOR_ID,
  deleteConversation,
  expireStaleRuns,
  finishRun,
  getConversationView,
  getProfileUsage,
  handBack,
  listConversationsView,
  recordStep,
  requestHumanHelp,
  SEGMENT_TIMEOUT_MS,
  sendMessage,
  stopRun,
  takeControl,
} from '@/lib/shopping/service';

function makeDb() {
  return dataStore(openDb(':memory:'));
}

async function addTestProduct(
  db: ReturnType<typeof makeDb>,
  conversationId: string,
  runId: string,
) {
  const [p] = await db.shopping.insertProducts([
    {
      id: `prod-${Math.random().toString(36).slice(2, 8)}`,
      conversationId,
      runId,
      retailer: 'target',
      retailerProductId: '123',
      title: 'Nova ANC Headphones',
      price: 129.99,
      currency: 'USD',
      imageUrl: 'https://target.scene7.com/x.jpg',
      url: 'https://www.target.com/p/A-123',
      rating: 4.6,
      reviewCount: 92,
      specs: null,
      createdAt: Date.now(),
    },
  ]);
  return p;
}

describe('AI Shopping Agent core state machine & safety', () => {
  test('quota: only runs that browsed count, and failures without products are refunded', async () => {
    const db = makeDb();
    let convId: string | undefined;

    async function play(
      end: 'completed' | 'failed' | 'cancelled',
      { steps = 0, product = false } = {},
    ) {
      const sent = await sendMessage(db, { conversationId: convId, text: 'wireless headphones' });
      convId = sent.conversationId;
      for (let i = 0; i < steps; i++) {
        await recordStep(db, sent.runId, 'search', 'Searching');
      }
      if (product) await addTestProduct(db, convId, sent.runId);
      if (end === 'cancelled') await stopRun(db, sent.runId);
      else await finishRun(db, sent.runId, end);
      return (await db.shopping.getRun(sent.runId))!.countsTowardQuota;
    }

    expect(await play('completed', { steps: 2 })).toBe(true);
    expect(await play('completed')).toBe(false); // chat-only turn
    expect(await play('failed', { steps: 3 })).toBe(false); // refunded
    expect(await play('failed', { steps: 1, product: true })).toBe(true); // useful result before failure
    expect(await play('cancelled', { steps: 1 })).toBe(true);
    expect(await play('cancelled')).toBe(false); // stopped before browsing

    const usage = await getProfileUsage(db);
    expect(usage.used).toBe(3);
  });

  test('quota: sending is blocked once monthly runs are used without writing dangling messages', async () => {
    const db = makeDb();
    await db.shopping.patchProfile(DEFAULT_OPERATOR_ID, { monthlyRunLimit: 5 });

    let convId: string | undefined;
    for (let i = 0; i < 5; i++) {
      const sent = await sendMessage(db, { conversationId: convId, text: `item ${i}` });
      convId = sent.conversationId;
      await recordStep(db, sent.runId, 'search', 'Searching');
      await finishRun(db, sent.runId, 'completed');
    }

    await expect(
      sendMessage(db, { conversationId: convId, text: 'one more item' }),
    ).rejects.toThrow(/all 5 runs/);

    const msgs = await db.shopping.listMessages(convId!);
    expect(msgs).toHaveLength(10); // 5 user + 5 assistant, no dangling 11th message
  });

  test('one active run per profile; new message cancels a paused run waiting on user', async () => {
    const db = makeDb();
    const first = await sendMessage(db, { text: 'headphones' });
    await expect(sendMessage(db, { text: 'toaster' })).rejects.toThrow(/already working/);

    await requestHumanHelp(db, first.runId, 'Please sign in');
    const second = await sendMessage(db, {
      conversationId: first.conversationId,
      text: 'never mind, find a toaster',
    });

    const runs = await db.shopping.listRunsByConversation(first.conversationId);
    expect(runs.map((r) => r.status)).toEqual(['cancelled', 'running']);
    expect(runs[1].id).toBe(second.runId);
  });

  test('takeover lifecycle: agent -> user -> pause -> handBack -> continue -> waiting', async () => {
    const db = makeDb();
    const { conversationId, runId } = await sendMessage(db, { text: 'headphones' });
    const browserOf = async () => (await getConversationView(db, conversationId))!.browser;

    expect(await browserOf()).toBe('agent');
    await takeControl(db, runId);
    expect(await browserOf()).toBe('user');

    expect(await recordStep(db, runId, 'search', 'Searching')).toBe('pause');
    expect((await db.shopping.getRun(runId))!.status).toBe('paused_for_user');

    const hb = await handBack(db, runId);
    expect(hb.shouldExecute).toBe(true);
    expect(await browserOf()).toBe('agent');
    expect(await recordStep(db, runId, 'search', 'Searching')).toBe('continue');

    await requestHumanHelp(db, runId, 'Please sign in to Target');
    expect(await browserOf()).toBe('waiting');
    await takeControl(db, runId);
    expect(await browserOf()).toBe('user');
  });

  test('watchdog fails stale running segments without counting quota', async () => {
    const db = makeDb();
    const t0 = 1_700_000_000_000;
    const { runId } = await sendMessage(db, { text: 'headphones' }, t0);
    await recordStep(db, runId, 'search', 'Searching', t0 + 1000);

    // Still inside timeout window
    expect(await expireStaleRuns(db, DEFAULT_OPERATOR_ID, t0 + SEGMENT_TIMEOUT_MS - 1000)).toBe(0);
    expect((await db.shopping.getRun(runId))!.status).toBe('running');

    // Past SEGMENT_TIMEOUT_MS
    expect(await expireStaleRuns(db, DEFAULT_OPERATOR_ID, t0 + SEGMENT_TIMEOUT_MS + 1000)).toBe(1);
    const expired = await db.shopping.getRun(runId);
    expect(expired?.status).toBe('failed');
    expect(expired?.countsTowardQuota).toBe(false);
  });

  test('deleting a conversation cascades cleanly to messages, runs, steps, and products', async () => {
    const db = makeDb();
    const c1 = await sendMessage(db, { text: 'headphones' });
    await recordStep(db, c1.runId, 'search', 'Searching');
    await addTestProduct(db, c1.conversationId, c1.runId);
    await finishRun(db, c1.runId, 'completed');

    const c2 = await sendMessage(db, { text: 'toaster' });
    await deleteConversation(db, c1.conversationId);

    expect(await db.shopping.getConversation(c1.conversationId)).toBeNull();
    expect(await db.shopping.listMessages(c1.conversationId)).toHaveLength(0);
    expect(await db.shopping.listRunsByConversation(c1.conversationId)).toHaveLength(0);
    expect(await db.shopping.listSteps(c1.runId)).toHaveLength(0);
    expect(await db.shopping.listProductsByConversation(c1.conversationId)).toHaveLength(0);

    const remaining = await listConversationsView(db);
    expect(remaining.map((c) => c.id)).toEqual([c2.conversationId]);
  });

  test('browser stays open (idle) after run until closeBrowserSession transitions to asleep', async () => {
    const db = makeDb();
    const { conversationId, runId } = await sendMessage(db, { text: 'headphones' });
    await db.shopping.patchProfile(DEFAULT_OPERATOR_ID, {
      browserbaseSessionId: 'bb_1',
      liveViewUrl: 'https://live.example.com/1',
      browserbaseContextId: 'ctx_1',
    });

    expect((await getConversationView(db, conversationId))!.browser).toBe('agent');
    await completeSegment(db, runId, { status: 'completed', reply: { text: 'Done' } });

    const idleView = await getConversationView(db, conversationId);
    expect(idleView?.browser).toBe('idle');
    expect(idleView?.liveViewUrl).toBe('https://live.example.com/1');

    const releaseSpy = vi.fn(async () => {});
    await closeBrowserSession(db, DEFAULT_OPERATOR_ID, releaseSpy);
    expect(releaseSpy).toHaveBeenCalledWith('bb_1');

    const closedView = await getConversationView(db, conversationId);
    expect(closedView?.browser).toBe('asleep');
    expect(closedView?.liveViewUrl).toBeNull();
  });

  test('billingPeriod clamps short months accurately', () => {
    const signup = Date.UTC(2026, 0, 31, 12); // Jan 31
    expect(addMonths(signup, 1)).toBe(Date.UTC(2026, 1, 28, 12));
    expect(addMonths(signup, 2)).toBe(Date.UTC(2026, 2, 31, 12));
    expect(billingPeriod(signup, Date.UTC(2026, 2, 15))).toEqual({
      start: Date.UTC(2026, 1, 28, 12),
      end: Date.UTC(2026, 2, 31, 12),
    });
  });

  test('multi-site URL validator blocks internal networks & non-HTTPS while allowing public HTTPS stores', () => {
    expect(validatePublicShoppingUrl('https://www.amazon.com/dp/B000123')).toContain('amazon.com');
    expect(validatePublicShoppingUrl('https://www.target.com/s?searchTerm=desk')).toContain('target.com');
    expect(() => validatePublicShoppingUrl('http://www.target.com')).toThrow(/HTTPS/);
    expect(() => validatePublicShoppingUrl('https://localhost:3000')).toThrow(/internal host/);
    expect(() => validatePublicShoppingUrl('https://127.0.0.1/admin')).toThrow(/private IPv4/);
    expect(() => validatePublicShoppingUrl('https://192.168.1.50/')).toThrow(/private IPv4/);
    expect(() => validatePublicShoppingUrl('https://169.254.169.254/latest')).toThrow(/private IPv4/);
    expect(() => validatePublicShoppingUrl('https://metadata.internal/foo')).toThrow(/internal host/);

    expect(buildStoreSearchTarget('amazon', 'air fryer').searchUrl).toContain('amazon.com/s?k=air%20fryer');
    expect(buildStoreSearchTarget('walmart', 'standing desk').searchUrl).toContain('walmart.com/search?q=');
  });

  test('dry mode runShoppingSegment + addToCartRun executes end-to-end with products & cart summary', async () => {
    const db = makeDb();
    const { conversationId, runId } = await sendMessage(db, {
      text: 'Find wireless headphones under $150',
    });

    await runShoppingSegment(db, runId, { dry: true });

    const view = await getConversationView(db, conversationId);
    expect(view?.status).toBe('idle');
    expect(view?.products.length).toBeGreaterThanOrEqual(2);
    const assistantMsg = view?.messages.at(-1);
    expect(assistantMsg?.role).toBe('assistant');
    expect(assistantMsg?.productIds?.length).toBe(view?.products.length);
    expect(assistantMsg?.bestPickId).toBe(view?.products[0].id);

    const addRes = await addToCartRun(db, view!.products[0].id);
    await runShoppingSegment(db, addRes.runId, { dry: true });
    const afterCart = await getConversationView(db, conversationId);
    expect(afterCart?.messages.at(-1)?.cart).toEqual([
      { productId: view!.products[0].id, quantity: 1 },
    ]);
  });
});
