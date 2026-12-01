import type Database from 'better-sqlite3';
import {
  ShoppingConversationSchema,
  ShoppingMessageSchema,
  ShoppingProductSchema,
  ShoppingProfileSchema,
  ShoppingRunSchema,
  ShoppingRunStepSchema,
  type ShoppingCartItem,
  type ShoppingConversation,
  type ShoppingMessage,
  type ShoppingProduct,
  type ShoppingProfile,
  type ShoppingRun,
  type ShoppingRunStep,
} from '@/lib/shopping/types';

type RawRow = Record<string, unknown>;

function parseJsonOrNull<T>(raw: unknown): T | null {
  if (raw == null) return null;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const toProfile = (r: RawRow): ShoppingProfile =>
  ShoppingProfileSchema.parse({
    id: r.id,
    browserbaseContextId: r.browserbase_context_id ?? null,
    browserbaseSessionId: r.browserbase_session_id ?? null,
    liveViewUrl: r.live_view_url ?? null,
    currentUrl: r.current_url ?? null,
    monthlyRunLimit: Number(r.monthly_run_limit ?? 500),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  });

const toConversation = (r: RawRow): ShoppingConversation =>
  ShoppingConversationSchema.parse({
    id: r.id,
    profileId: r.profile_id,
    title: r.title,
    lastMessageAt: Number(r.last_message_at),
    createdAt: Number(r.created_at),
  });

const toRun = (r: RawRow): ShoppingRun =>
  ShoppingRunSchema.parse({
    id: r.id,
    conversationId: r.conversation_id,
    profileId: r.profile_id,
    status: r.status,
    countsTowardQuota: Boolean(r.counts_toward_quota),
    pauseRequested: Boolean(r.pause_requested),
    helpRequest: r.help_request ?? null,
    stepCount: Number(r.step_count ?? 0),
    tokensIn: Number(r.tokens_in ?? 0),
    tokensOut: Number(r.tokens_out ?? 0),
    browserSeconds: Number(r.browser_seconds ?? 0),
    error: r.error ?? null,
    startedAt: Number(r.started_at),
    segmentStartedAt: Number(r.segment_started_at),
    endedAt: r.ended_at != null ? Number(r.ended_at) : null,
    addToCartProductId: r.add_to_cart_product_id ?? null,
  });

const toStep = (r: RawRow): ShoppingRunStep =>
  ShoppingRunStepSchema.parse({
    id: r.id,
    runId: r.run_id,
    kind: r.kind,
    label: r.label,
    createdAt: Number(r.created_at),
  });

const toProduct = (r: RawRow): ShoppingProduct =>
  ShoppingProductSchema.parse({
    id: r.id,
    conversationId: r.conversation_id,
    runId: r.run_id,
    retailer: r.retailer,
    retailerProductId: r.retailer_product_id,
    title: r.title,
    price: Number(r.price),
    currency: r.currency ?? 'USD',
    imageUrl: r.image_url ?? '',
    url: r.url,
    rating: r.rating != null ? Number(r.rating) : null,
    reviewCount: r.review_count != null ? Number(r.review_count) : null,
    specs: parseJsonOrNull<Record<string, string>>(r.specs_json),
    createdAt: Number(r.created_at),
  });

const toMessage = (r: RawRow): ShoppingMessage =>
  ShoppingMessageSchema.parse({
    id: r.id,
    conversationId: r.conversation_id,
    role: r.role,
    text: r.text ?? null,
    runId: r.run_id ?? null,
    productIds: parseJsonOrNull<string[]>(r.product_ids_json),
    bestPickId: r.best_pick_id ?? null,
    comparisonIds: parseJsonOrNull<string[]>(r.comparison_ids_json),
    cart: parseJsonOrNull<ShoppingCartItem[]>(r.cart_json),
    createdAt: Number(r.created_at),
  });

export function shoppingRepo(db: InstanceType<typeof Database>) {
  const shopping = {
    getProfile(profileId = 'operator'): ShoppingProfile | null {
      const row = db.prepare(`SELECT * FROM shopping_profiles WHERE id = ?`).get(profileId) as RawRow | undefined;
      return row ? toProfile(row) : null;
    },

    ensureProfile(profileId = 'operator'): ShoppingProfile {
      const existing = shopping.getProfile(profileId);
      if (existing) return existing;
      const now = Date.now();
      db.prepare(
        `INSERT INTO shopping_profiles
           (id, browserbase_context_id, browserbase_session_id, live_view_url, current_url, monthly_run_limit, created_at, updated_at)
         VALUES (?, NULL, NULL, NULL, NULL, 500, ?, ?)`,
      ).run(profileId, now, now);
      return shopping.getProfile(profileId)!;
    },

    patchProfile(
      profileId: string,
      patch: Partial<
        Pick<
          ShoppingProfile,
          'browserbaseContextId' | 'browserbaseSessionId' | 'liveViewUrl' | 'currentUrl' | 'monthlyRunLimit'
        >
      >,
    ): ShoppingProfile {
      const cur = shopping.ensureProfile(profileId);
      const next: ShoppingProfile = {
        ...cur,
        browserbaseContextId:
          patch.browserbaseContextId !== undefined ? patch.browserbaseContextId : cur.browserbaseContextId,
        browserbaseSessionId:
          patch.browserbaseSessionId !== undefined ? patch.browserbaseSessionId : cur.browserbaseSessionId,
        liveViewUrl: patch.liveViewUrl !== undefined ? patch.liveViewUrl : cur.liveViewUrl,
        currentUrl: patch.currentUrl !== undefined ? patch.currentUrl : cur.currentUrl,
        monthlyRunLimit: patch.monthlyRunLimit !== undefined ? patch.monthlyRunLimit : cur.monthlyRunLimit,
        updatedAt: Date.now(),
      };
      db.prepare(
        `UPDATE shopping_profiles
            SET browserbase_context_id = ?,
                browserbase_session_id = ?,
                live_view_url = ?,
                current_url = ?,
                monthly_run_limit = ?,
                updated_at = ?
          WHERE id = ?`,
      ).run(
        next.browserbaseContextId,
        next.browserbaseSessionId,
        next.liveViewUrl,
        next.currentUrl,
        next.monthlyRunLimit,
        next.updatedAt,
        profileId,
      );
      return next;
    },

    listConversations(profileId: string, limit = 100): ShoppingConversation[] {
      const rows = db
        .prepare(
          `SELECT * FROM shopping_conversations
            WHERE profile_id = ?
            ORDER BY last_message_at DESC
            LIMIT ?`,
        )
        .all(profileId, limit) as RawRow[];
      return rows.map(toConversation);
    },

    getConversation(id: string): ShoppingConversation | null {
      const row = db.prepare(`SELECT * FROM shopping_conversations WHERE id = ?`).get(id) as RawRow | undefined;
      return row ? toConversation(row) : null;
    },

    createConversation(c: ShoppingConversation): ShoppingConversation {
      const parsed = ShoppingConversationSchema.parse(c);
      db.prepare(
        `INSERT INTO shopping_conversations (id, profile_id, title, last_message_at, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(parsed.id, parsed.profileId, parsed.title, parsed.lastMessageAt, parsed.createdAt);
      return parsed;
    },

    renameConversation(id: string, title: string): void {
      db.prepare(`UPDATE shopping_conversations SET title = ? WHERE id = ?`).run(title, id);
    },

    touchConversation(id: string, lastMessageAt: number): void {
      db.prepare(`UPDATE shopping_conversations SET last_message_at = ? WHERE id = ?`).run(lastMessageAt, id);
    },

    deleteConversation(id: string): void {
      db.transaction(() => {
        db.prepare(
          `DELETE FROM shopping_run_steps WHERE run_id IN (SELECT id FROM shopping_runs WHERE conversation_id = ?)`,
        ).run(id);
        db.prepare(`DELETE FROM shopping_products WHERE conversation_id = ?`).run(id);
        db.prepare(`DELETE FROM shopping_messages WHERE conversation_id = ?`).run(id);
        db.prepare(`DELETE FROM shopping_runs WHERE conversation_id = ?`).run(id);
        db.prepare(`DELETE FROM shopping_conversations WHERE id = ?`).run(id);
      })();
    },

    listMessages(conversationId: string): ShoppingMessage[] {
      const rows = db
        .prepare(`SELECT * FROM shopping_messages WHERE conversation_id = ? ORDER BY created_at ASC`)
        .all(conversationId) as RawRow[];
      return rows.map(toMessage);
    },

    getMessageByRun(runId: string): ShoppingMessage | null {
      const row = db.prepare(`SELECT * FROM shopping_messages WHERE run_id = ? LIMIT 1`).get(runId) as RawRow | undefined;
      return row ? toMessage(row) : null;
    },

    insertMessage(m: ShoppingMessage): ShoppingMessage {
      const parsed = ShoppingMessageSchema.parse(m);
      db.prepare(
        `INSERT INTO shopping_messages
           (id, conversation_id, role, text, run_id, product_ids_json, best_pick_id, comparison_ids_json, cart_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        parsed.id,
        parsed.conversationId,
        parsed.role,
        parsed.text,
        parsed.runId,
        parsed.productIds ? JSON.stringify(parsed.productIds) : null,
        parsed.bestPickId,
        parsed.comparisonIds ? JSON.stringify(parsed.comparisonIds) : null,
        parsed.cart ? JSON.stringify(parsed.cart) : null,
        parsed.createdAt,
      );
      return parsed;
    },

    patchMessage(
      id: string,
      patch: Partial<Pick<ShoppingMessage, 'text' | 'productIds' | 'bestPickId' | 'comparisonIds' | 'cart'>>,
    ): void {
      const row = db.prepare(`SELECT * FROM shopping_messages WHERE id = ?`).get(id) as RawRow | undefined;
      if (!row) return;
      const cur = toMessage(row);
      const next: ShoppingMessage = {
        ...cur,
        text: patch.text !== undefined ? patch.text : cur.text,
        productIds: patch.productIds !== undefined ? patch.productIds : cur.productIds,
        bestPickId: patch.bestPickId !== undefined ? patch.bestPickId : cur.bestPickId,
        comparisonIds: patch.comparisonIds !== undefined ? patch.comparisonIds : cur.comparisonIds,
        cart: patch.cart !== undefined ? patch.cart : cur.cart,
      };
      db.prepare(
        `UPDATE shopping_messages
            SET text = ?, product_ids_json = ?, best_pick_id = ?, comparison_ids_json = ?, cart_json = ?
          WHERE id = ?`,
      ).run(
        next.text,
        next.productIds ? JSON.stringify(next.productIds) : null,
        next.bestPickId,
        next.comparisonIds ? JSON.stringify(next.comparisonIds) : null,
        next.cart ? JSON.stringify(next.cart) : null,
        id,
      );
    },

    listRunsByConversation(conversationId: string): ShoppingRun[] {
      const rows = db
        .prepare(`SELECT * FROM shopping_runs WHERE conversation_id = ? ORDER BY started_at ASC`)
        .all(conversationId) as RawRow[];
      return rows.map(toRun);
    },

    latestRunForProfile(profileId: string): ShoppingRun | null {
      const row = db
        .prepare(`SELECT * FROM shopping_runs WHERE profile_id = ? ORDER BY started_at DESC LIMIT 1`)
        .get(profileId) as RawRow | undefined;
      return row ? toRun(row) : null;
    },

    latestRunForConversation(conversationId: string): ShoppingRun | null {
      const row = db
        .prepare(`SELECT * FROM shopping_runs WHERE conversation_id = ? ORDER BY started_at DESC LIMIT 1`)
        .get(conversationId) as RawRow | undefined;
      return row ? toRun(row) : null;
    },

    listRunningRuns(profileId: string): ShoppingRun[] {
      const rows = db
        .prepare(`SELECT * FROM shopping_runs WHERE profile_id = ? AND status = 'running' ORDER BY started_at DESC`)
        .all(profileId) as RawRow[];
      return rows.map(toRun);
    },

    getRun(id: string): ShoppingRun | null {
      const row = db.prepare(`SELECT * FROM shopping_runs WHERE id = ?`).get(id) as RawRow | undefined;
      return row ? toRun(row) : null;
    },

    insertRun(r: ShoppingRun): ShoppingRun {
      const parsed = ShoppingRunSchema.parse(r);
      db.prepare(
        `INSERT INTO shopping_runs
           (id, conversation_id, profile_id, status, counts_toward_quota, pause_requested, help_request,
            step_count, tokens_in, tokens_out, browser_seconds, error, started_at, segment_started_at, ended_at, add_to_cart_product_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        parsed.id,
        parsed.conversationId,
        parsed.profileId,
        parsed.status,
        parsed.countsTowardQuota ? 1 : 0,
        parsed.pauseRequested ? 1 : 0,
        parsed.helpRequest,
        parsed.stepCount,
        parsed.tokensIn,
        parsed.tokensOut,
        parsed.browserSeconds,
        parsed.error,
        parsed.startedAt,
        parsed.segmentStartedAt,
        parsed.endedAt,
        parsed.addToCartProductId,
      );
      return parsed;
    },

    patchRun(id: string, patch: Partial<ShoppingRun>): ShoppingRun | null {
      const cur = shopping.getRun(id);
      if (!cur) return null;
      const next: ShoppingRun = {
        ...cur,
        ...patch,
      };
      db.prepare(
        `UPDATE shopping_runs
            SET status = ?,
                counts_toward_quota = ?,
                pause_requested = ?,
                help_request = ?,
                step_count = ?,
                tokens_in = ?,
                tokens_out = ?,
                browser_seconds = ?,
                error = ?,
                segment_started_at = ?,
                ended_at = ?
          WHERE id = ?`,
      ).run(
        next.status,
        next.countsTowardQuota ? 1 : 0,
        next.pauseRequested ? 1 : 0,
        next.helpRequest,
        next.stepCount,
        next.tokensIn,
        next.tokensOut,
        next.browserSeconds,
        next.error,
        next.segmentStartedAt,
        next.endedAt,
        id,
      );
      return next;
    },

    countCountedRunsSince(profileId: string, sinceMs: number): number {
      const row = db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM shopping_runs
            WHERE profile_id = ? AND counts_toward_quota = 1 AND started_at >= ?`,
        )
        .get(profileId, sinceMs) as { cnt: number };
      return Number(row?.cnt ?? 0);
    },

    countRunsSince(profileId: string, sinceMs: number): number {
      const row = db
        .prepare(`SELECT COUNT(*) AS cnt FROM shopping_runs WHERE profile_id = ? AND started_at >= ?`)
        .get(profileId, sinceMs) as { cnt: number };
      return Number(row?.cnt ?? 0);
    },

    usageTotalsSince(profileId: string, sinceMs: number): { tokensIn: number; tokensOut: number; browserSeconds: number } {
      const row = db
        .prepare(
          `SELECT COALESCE(SUM(tokens_in), 0) AS ti,
                  COALESCE(SUM(tokens_out), 0) AS to_out,
                  COALESCE(SUM(browser_seconds), 0) AS bs
             FROM shopping_runs
            WHERE profile_id = ? AND started_at >= ?`,
        )
        .get(profileId, sinceMs) as { ti: number; to_out: number; bs: number };
      return {
        tokensIn: Number(row?.ti ?? 0),
        tokensOut: Number(row?.to_out ?? 0),
        browserSeconds: Number(row?.bs ?? 0),
      };
    },

    listSteps(runId: string): ShoppingRunStep[] {
      const rows = db
        .prepare(`SELECT * FROM shopping_run_steps WHERE run_id = ? ORDER BY created_at ASC`)
        .all(runId) as RawRow[];
      return rows.map(toStep);
    },

    insertStep(s: ShoppingRunStep): ShoppingRunStep {
      const parsed = ShoppingRunStepSchema.parse(s);
      db.prepare(
        `INSERT INTO shopping_run_steps (id, run_id, kind, label, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(parsed.id, parsed.runId, parsed.kind, parsed.label, parsed.createdAt);
      return parsed;
    },

    listProductsByConversation(conversationId: string): ShoppingProduct[] {
      const rows = db
        .prepare(`SELECT * FROM shopping_products WHERE conversation_id = ? ORDER BY created_at ASC`)
        .all(conversationId) as RawRow[];
      return rows.map(toProduct);
    },

    listProductsByRun(runId: string): ShoppingProduct[] {
      const rows = db
        .prepare(`SELECT * FROM shopping_products WHERE run_id = ? ORDER BY created_at ASC`)
        .all(runId) as RawRow[];
      return rows.map(toProduct);
    },

    getProduct(id: string): ShoppingProduct | null {
      const row = db.prepare(`SELECT * FROM shopping_products WHERE id = ?`).get(id) as RawRow | undefined;
      return row ? toProduct(row) : null;
    },

    insertProducts(items: ShoppingProduct[]): ShoppingProduct[] {
      const parsed = items.map((i) => ShoppingProductSchema.parse(i));
      const stmt = db.prepare(
        `INSERT INTO shopping_products
           (id, conversation_id, run_id, retailer, retailer_product_id, title, price, currency, image_url, url, rating, review_count, specs_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      db.transaction(() => {
        for (const p of parsed) {
          stmt.run(
            p.id,
            p.conversationId,
            p.runId,
            p.retailer,
            p.retailerProductId,
            p.title,
            p.price,
            p.currency,
            p.imageUrl,
            p.url,
            p.rating,
            p.reviewCount,
            p.specs ? JSON.stringify(p.specs) : null,
            p.createdAt,
          );
        }
      })();
      return parsed;
    },

    patchProductSpecs(id: string, specs: Record<string, string>): void {
      db.prepare(`UPDATE shopping_products SET specs_json = ? WHERE id = ?`).run(JSON.stringify(specs), id);
    },
  };

  return { shopping };
}
