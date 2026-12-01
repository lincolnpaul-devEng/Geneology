import type { Sql } from 'postgres';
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

let schemaReady: Promise<void> | null = null;

async function ensureSchema(sql: Sql): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql.unsafe(`
        CREATE SCHEMA IF NOT EXISTS founderos;
        CREATE TABLE IF NOT EXISTS founderos.shopping_profiles (
          id TEXT PRIMARY KEY,
          browserbase_context_id TEXT,
          browserbase_session_id TEXT,
          live_view_url TEXT,
          current_url TEXT,
          monthly_run_limit INTEGER NOT NULL DEFAULT 500,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS founderos.shopping_conversations (
          id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          title TEXT NOT NULL,
          last_message_at BIGINT NOT NULL,
          created_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS shopping_conversations_profile_last_idx
          ON founderos.shopping_conversations (profile_id, last_message_at DESC);
        CREATE TABLE IF NOT EXISTS founderos.shopping_runs (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL REFERENCES founderos.shopping_conversations(id) ON DELETE CASCADE,
          profile_id TEXT NOT NULL,
          status TEXT NOT NULL,
          counts_toward_quota BOOLEAN NOT NULL DEFAULT FALSE,
          pause_requested BOOLEAN NOT NULL DEFAULT FALSE,
          help_request TEXT,
          step_count INTEGER NOT NULL DEFAULT 0,
          tokens_in INTEGER NOT NULL DEFAULT 0,
          tokens_out INTEGER NOT NULL DEFAULT 0,
          browser_seconds INTEGER NOT NULL DEFAULT 0,
          error TEXT,
          started_at BIGINT NOT NULL,
          segment_started_at BIGINT NOT NULL,
          ended_at BIGINT,
          add_to_cart_product_id TEXT
        );
        CREATE INDEX IF NOT EXISTS shopping_runs_profile_started_idx
          ON founderos.shopping_runs (profile_id, started_at DESC);
        CREATE INDEX IF NOT EXISTS shopping_runs_profile_counted_idx
          ON founderos.shopping_runs (profile_id, counts_toward_quota, started_at);
        CREATE INDEX IF NOT EXISTS shopping_runs_conv_idx
          ON founderos.shopping_runs (conversation_id, started_at);
        CREATE TABLE IF NOT EXISTS founderos.shopping_run_steps (
          id TEXT PRIMARY KEY,
          run_id TEXT NOT NULL REFERENCES founderos.shopping_runs(id) ON DELETE CASCADE,
          kind TEXT NOT NULL,
          label TEXT NOT NULL,
          created_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS shopping_run_steps_run_idx
          ON founderos.shopping_run_steps (run_id, created_at);
        CREATE TABLE IF NOT EXISTS founderos.shopping_products (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL REFERENCES founderos.shopping_conversations(id) ON DELETE CASCADE,
          run_id TEXT NOT NULL REFERENCES founderos.shopping_runs(id) ON DELETE CASCADE,
          retailer TEXT NOT NULL,
          retailer_product_id TEXT NOT NULL,
          title TEXT NOT NULL,
          price DOUBLE PRECISION NOT NULL,
          currency TEXT NOT NULL DEFAULT 'USD',
          image_url TEXT NOT NULL DEFAULT '',
          url TEXT NOT NULL,
          rating DOUBLE PRECISION,
          review_count INTEGER,
          specs_json JSONB,
          created_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS shopping_products_conv_idx
          ON founderos.shopping_products (conversation_id, created_at);
        CREATE INDEX IF NOT EXISTS shopping_products_run_idx
          ON founderos.shopping_products (run_id);
        CREATE TABLE IF NOT EXISTS founderos.shopping_messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL REFERENCES founderos.shopping_conversations(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          text TEXT,
          run_id TEXT,
          product_ids_json JSONB,
          best_pick_id TEXT,
          comparison_ids_json JSONB,
          cart_json JSONB,
          created_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS shopping_messages_conv_idx
          ON founderos.shopping_messages (conversation_id, created_at);
        CREATE INDEX IF NOT EXISTS shopping_messages_run_idx
          ON founderos.shopping_messages (run_id);
      `);
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  await schemaReady;
}

export function shoppingPgRepos(sql: Sql) {
  const shopping = {
    async getProfile(profileId = 'operator'): Promise<ShoppingProfile | null> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_profiles WHERE id = ${profileId} LIMIT 1`;
      return rows[0] ? toProfile(rows[0]) : null;
    },

    async ensureProfile(profileId = 'operator'): Promise<ShoppingProfile> {
      await ensureSchema(sql);
      const existing = await shopping.getProfile(profileId);
      if (existing) return existing;
      const now = Date.now();
      await sql`
        INSERT INTO shopping_profiles
          (id, browserbase_context_id, browserbase_session_id, live_view_url, current_url, monthly_run_limit, created_at, updated_at)
        VALUES (${profileId}, NULL, NULL, NULL, NULL, 500, ${now}, ${now})
        ON CONFLICT (id) DO NOTHING
      `;
      return (await shopping.getProfile(profileId))!;
    },

    async patchProfile(
      profileId: string,
      patch: Partial<
        Pick<
          ShoppingProfile,
          'browserbaseContextId' | 'browserbaseSessionId' | 'liveViewUrl' | 'currentUrl' | 'monthlyRunLimit'
        >
      >,
    ): Promise<ShoppingProfile> {
      const cur = await shopping.ensureProfile(profileId);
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
      await sql`
        UPDATE shopping_profiles
           SET browserbase_context_id = ${next.browserbaseContextId},
               browserbase_session_id = ${next.browserbaseSessionId},
               live_view_url = ${next.liveViewUrl},
               current_url = ${next.currentUrl},
               monthly_run_limit = ${next.monthlyRunLimit},
               updated_at = ${next.updatedAt}
         WHERE id = ${profileId}
      `;
      return next;
    },

    async listConversations(profileId: string, limit = 100): Promise<ShoppingConversation[]> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT * FROM shopping_conversations
         WHERE profile_id = ${profileId}
         ORDER BY last_message_at DESC
         LIMIT ${limit}
      `;
      return rows.map(toConversation);
    },

    async getConversation(id: string): Promise<ShoppingConversation | null> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_conversations WHERE id = ${id} LIMIT 1`;
      return rows[0] ? toConversation(rows[0]) : null;
    },

    async createConversation(c: ShoppingConversation): Promise<ShoppingConversation> {
      await ensureSchema(sql);
      const parsed = ShoppingConversationSchema.parse(c);
      await sql`
        INSERT INTO shopping_conversations (id, profile_id, title, last_message_at, created_at)
        VALUES (${parsed.id}, ${parsed.profileId}, ${parsed.title}, ${parsed.lastMessageAt}, ${parsed.createdAt})
      `;
      return parsed;
    },

    async renameConversation(id: string, title: string): Promise<void> {
      await ensureSchema(sql);
      await sql`UPDATE shopping_conversations SET title = ${title} WHERE id = ${id}`;
    },

    async touchConversation(id: string, lastMessageAt: number): Promise<void> {
      await ensureSchema(sql);
      await sql`UPDATE shopping_conversations SET last_message_at = ${lastMessageAt} WHERE id = ${id}`;
    },

    async deleteConversation(id: string): Promise<void> {
      await ensureSchema(sql);
      await sql.begin(async (tx) => {
        await tx`DELETE FROM shopping_run_steps WHERE run_id IN (SELECT id FROM shopping_runs WHERE conversation_id = ${id})`;
        await tx`DELETE FROM shopping_products WHERE conversation_id = ${id}`;
        await tx`DELETE FROM shopping_messages WHERE conversation_id = ${id}`;
        await tx`DELETE FROM shopping_runs WHERE conversation_id = ${id}`;
        await tx`DELETE FROM shopping_conversations WHERE id = ${id}`;
      });
    },

    async listMessages(conversationId: string): Promise<ShoppingMessage[]> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT * FROM shopping_messages WHERE conversation_id = ${conversationId} ORDER BY created_at ASC
      `;
      return rows.map(toMessage);
    },

    async getMessageByRun(runId: string): Promise<ShoppingMessage | null> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_messages WHERE run_id = ${runId} LIMIT 1`;
      return rows[0] ? toMessage(rows[0]) : null;
    },

    async insertMessage(m: ShoppingMessage): Promise<ShoppingMessage> {
      await ensureSchema(sql);
      const parsed = ShoppingMessageSchema.parse(m);
      await sql`
        INSERT INTO shopping_messages
          (id, conversation_id, role, text, run_id, product_ids_json, best_pick_id, comparison_ids_json, cart_json, created_at)
        VALUES (
          ${parsed.id},
          ${parsed.conversationId},
          ${parsed.role},
          ${parsed.text},
          ${parsed.runId},
          ${parsed.productIds ? sql.json(parsed.productIds) : null},
          ${parsed.bestPickId},
          ${parsed.comparisonIds ? sql.json(parsed.comparisonIds) : null},
          ${parsed.cart ? sql.json(parsed.cart) : null},
          ${parsed.createdAt}
        )
      `;
      return parsed;
    },

    async patchMessage(
      id: string,
      patch: Partial<Pick<ShoppingMessage, 'text' | 'productIds' | 'bestPickId' | 'comparisonIds' | 'cart'>>,
    ): Promise<void> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_messages WHERE id = ${id} LIMIT 1`;
      if (!rows[0]) return;
      const cur = toMessage(rows[0]);
      const next: ShoppingMessage = {
        ...cur,
        text: patch.text !== undefined ? patch.text : cur.text,
        productIds: patch.productIds !== undefined ? patch.productIds : cur.productIds,
        bestPickId: patch.bestPickId !== undefined ? patch.bestPickId : cur.bestPickId,
        comparisonIds: patch.comparisonIds !== undefined ? patch.comparisonIds : cur.comparisonIds,
        cart: patch.cart !== undefined ? patch.cart : cur.cart,
      };
      await sql`
        UPDATE shopping_messages
           SET text = ${next.text},
               product_ids_json = ${next.productIds ? sql.json(next.productIds) : null},
               best_pick_id = ${next.bestPickId},
               comparison_ids_json = ${next.comparisonIds ? sql.json(next.comparisonIds) : null},
               cart_json = ${next.cart ? sql.json(next.cart) : null}
         WHERE id = ${id}
      `;
    },

    async listRunsByConversation(conversationId: string): Promise<ShoppingRun[]> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT * FROM shopping_runs WHERE conversation_id = ${conversationId} ORDER BY started_at ASC
      `;
      return rows.map(toRun);
    },

    async latestRunForProfile(profileId: string): Promise<ShoppingRun | null> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT * FROM shopping_runs WHERE profile_id = ${profileId} ORDER BY started_at DESC LIMIT 1
      `;
      return rows[0] ? toRun(rows[0]) : null;
    },

    async latestRunForConversation(conversationId: string): Promise<ShoppingRun | null> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT * FROM shopping_runs WHERE conversation_id = ${conversationId} ORDER BY started_at DESC LIMIT 1
      `;
      return rows[0] ? toRun(rows[0]) : null;
    },

    async listRunningRuns(profileId: string): Promise<ShoppingRun[]> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT * FROM shopping_runs WHERE profile_id = ${profileId} AND status = 'running' ORDER BY started_at DESC
      `;
      return rows.map(toRun);
    },

    async getRun(id: string): Promise<ShoppingRun | null> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_runs WHERE id = ${id} LIMIT 1`;
      return rows[0] ? toRun(rows[0]) : null;
    },

    async insertRun(r: ShoppingRun): Promise<ShoppingRun> {
      await ensureSchema(sql);
      const parsed = ShoppingRunSchema.parse(r);
      await sql`
        INSERT INTO shopping_runs
          (id, conversation_id, profile_id, status, counts_toward_quota, pause_requested, help_request,
           step_count, tokens_in, tokens_out, browser_seconds, error, started_at, segment_started_at, ended_at, add_to_cart_product_id)
        VALUES (
          ${parsed.id}, ${parsed.conversationId}, ${parsed.profileId}, ${parsed.status},
          ${parsed.countsTowardQuota}, ${parsed.pauseRequested}, ${parsed.helpRequest},
          ${parsed.stepCount}, ${parsed.tokensIn}, ${parsed.tokensOut}, ${parsed.browserSeconds},
          ${parsed.error}, ${parsed.startedAt}, ${parsed.segmentStartedAt}, ${parsed.endedAt}, ${parsed.addToCartProductId}
        )
      `;
      return parsed;
    },

    async patchRun(id: string, patch: Partial<ShoppingRun>): Promise<ShoppingRun | null> {
      const cur = await shopping.getRun(id);
      if (!cur) return null;
      const next: ShoppingRun = { ...cur, ...patch };
      await sql`
        UPDATE shopping_runs
           SET status = ${next.status},
               counts_toward_quota = ${next.countsTowardQuota},
               pause_requested = ${next.pauseRequested},
               help_request = ${next.helpRequest},
               step_count = ${next.stepCount},
               tokens_in = ${next.tokensIn},
               tokens_out = ${next.tokensOut},
               browser_seconds = ${next.browserSeconds},
               error = ${next.error},
               segment_started_at = ${next.segmentStartedAt},
               ended_at = ${next.endedAt}
         WHERE id = ${id}
      `;
      return next;
    },

    async countCountedRunsSince(profileId: string, sinceMs: number): Promise<number> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT COUNT(*)::int AS cnt FROM shopping_runs
         WHERE profile_id = ${profileId} AND counts_toward_quota = TRUE AND started_at >= ${sinceMs}
      `;
      return Number(rows[0]?.cnt ?? 0);
    },

    async countRunsSince(profileId: string, sinceMs: number): Promise<number> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT COUNT(*)::int AS cnt FROM shopping_runs WHERE profile_id = ${profileId} AND started_at >= ${sinceMs}
      `;
      return Number(rows[0]?.cnt ?? 0);
    },

    async usageTotalsSince(
      profileId: string,
      sinceMs: number,
    ): Promise<{ tokensIn: number; tokensOut: number; browserSeconds: number }> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT COALESCE(SUM(tokens_in), 0)::bigint AS ti,
               COALESCE(SUM(tokens_out), 0)::bigint AS to_out,
               COALESCE(SUM(browser_seconds), 0)::bigint AS bs
          FROM shopping_runs
         WHERE profile_id = ${profileId} AND started_at >= ${sinceMs}
      `;
      return {
        tokensIn: Number(rows[0]?.ti ?? 0),
        tokensOut: Number(rows[0]?.to_out ?? 0),
        browserSeconds: Number(rows[0]?.bs ?? 0),
      };
    },

    async listSteps(runId: string): Promise<ShoppingRunStep[]> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_run_steps WHERE run_id = ${runId} ORDER BY created_at ASC`;
      return rows.map(toStep);
    },

    async insertStep(s: ShoppingRunStep): Promise<ShoppingRunStep> {
      await ensureSchema(sql);
      const parsed = ShoppingRunStepSchema.parse(s);
      await sql`
        INSERT INTO shopping_run_steps (id, run_id, kind, label, created_at)
        VALUES (${parsed.id}, ${parsed.runId}, ${parsed.kind}, ${parsed.label}, ${parsed.createdAt})
      `;
      return parsed;
    },

    async listProductsByConversation(conversationId: string): Promise<ShoppingProduct[]> {
      await ensureSchema(sql);
      const rows = await sql`
        SELECT * FROM shopping_products WHERE conversation_id = ${conversationId} ORDER BY created_at ASC
      `;
      return rows.map(toProduct);
    },

    async listProductsByRun(runId: string): Promise<ShoppingProduct[]> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_products WHERE run_id = ${runId} ORDER BY created_at ASC`;
      return rows.map(toProduct);
    },

    async getProduct(id: string): Promise<ShoppingProduct | null> {
      await ensureSchema(sql);
      const rows = await sql`SELECT * FROM shopping_products WHERE id = ${id} LIMIT 1`;
      return rows[0] ? toProduct(rows[0]) : null;
    },

    async insertProducts(items: ShoppingProduct[]): Promise<ShoppingProduct[]> {
      await ensureSchema(sql);
      const parsed = items.map((i) => ShoppingProductSchema.parse(i));
      for (const p of parsed) {
        await sql`
          INSERT INTO shopping_products
            (id, conversation_id, run_id, retailer, retailer_product_id, title, price, currency, image_url, url, rating, review_count, specs_json, created_at)
          VALUES (
            ${p.id}, ${p.conversationId}, ${p.runId}, ${p.retailer}, ${p.retailerProductId},
            ${p.title}, ${p.price}, ${p.currency}, ${p.imageUrl}, ${p.url},
            ${p.rating}, ${p.reviewCount}, ${p.specs ? sql.json(p.specs) : null}, ${p.createdAt}
          )
        `;
      }
      return parsed;
    },

    async patchProductSpecs(id: string, specs: Record<string, string>): Promise<void> {
      await ensureSchema(sql);
      await sql`UPDATE shopping_products SET specs_json = ${sql.json(specs)} WHERE id = ${id}`;
    },
  };

  return { shopping };
}
