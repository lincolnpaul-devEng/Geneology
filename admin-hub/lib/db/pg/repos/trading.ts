import type { Sql } from 'postgres';
import {
  TradeActivitySchema,
  TradeAnalysisSchema,
  TradingAccountSnapshotSchema,
  TradingLimitsRowSchema,
  TradingLimitsSchema,
  TradingOrderSchema,
  TradingPositionSchema,
  type TradeActivity,
  type TradeAnalysis,
  type TradingAccountSnapshot,
  type TradingLimits,
  type TradingLimitsRow,
  type TradingOrder,
  type TradingPosition,
} from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/trading.ts (FounderOS UI merge,
 * pages/trading.md §2). GladOS cannot call the Robinhood Trading MCP (it is
 * agent-facing OAuth), so the Markets agent pushes rows in through
 * POST /api/trading/snapshot and /trading reads them back. Nothing is seeded,
 * and there are no default limits: no row means "No limits saved" (SPEC O4).
 */

type Row = Record<string, unknown>;

const SNAPSHOT_COLS = `account_id, account_label, captured_at,
  account_value_usd, buying_power_usd, cash_usd, day_pnl_usd, total_pnl_usd, source`;

const toSnapshot = (r: Row): TradingAccountSnapshot =>
  TradingAccountSnapshotSchema.parse({
    accountId: r.account_id, accountLabel: r.account_label, capturedAt: r.captured_at,
    accountValueUsd: r.account_value_usd, buyingPowerUsd: r.buying_power_usd,
    cashUsd: r.cash_usd, dayPnlUsd: r.day_pnl_usd, totalPnlUsd: r.total_pnl_usd, source: r.source,
  });

export function tradingPgRepos(sql: Sql) {
  const trading = {
    /** One account snapshot plus its positions, written together. */
    async recordSnapshot(s: TradingAccountSnapshot, positions: TradingPosition[]): Promise<void> {
      const snap = TradingAccountSnapshotSchema.parse(s);
      const rows = positions.map((p) => TradingPositionSchema.parse(p));
      await sql.begin(async (tx) => {
        await tx`
          INSERT INTO trading_snapshots
            (account_id, account_label, captured_at, account_value_usd, buying_power_usd, cash_usd,
             day_pnl_usd, total_pnl_usd, source)
          VALUES (${snap.accountId}, ${snap.accountLabel}, ${snap.capturedAt}, ${snap.accountValueUsd},
            ${snap.buyingPowerUsd}, ${snap.cashUsd}, ${snap.dayPnlUsd}, ${snap.totalPnlUsd}, ${snap.source})
          ON CONFLICT (account_id, captured_at) DO UPDATE SET
            account_label = EXCLUDED.account_label, account_value_usd = EXCLUDED.account_value_usd,
            buying_power_usd = EXCLUDED.buying_power_usd, cash_usd = EXCLUDED.cash_usd,
            day_pnl_usd = EXCLUDED.day_pnl_usd, total_pnl_usd = EXCLUDED.total_pnl_usd, source = EXCLUDED.source
        `;
        for (const p of rows) {
          await tx`
            INSERT INTO trading_positions
              (account_id, captured_at, symbol, quantity, avg_cost_usd, market_value_usd, unrealized_pnl_usd)
            VALUES (${p.accountId}, ${p.capturedAt}, ${p.symbol}, ${p.quantity}, ${p.avgCostUsd}, ${p.marketValueUsd}, ${p.unrealizedPnlUsd})
            ON CONFLICT (account_id, captured_at, symbol) DO UPDATE SET
              quantity = EXCLUDED.quantity, avg_cost_usd = EXCLUDED.avg_cost_usd,
              market_value_usd = EXCLUDED.market_value_usd, unrealized_pnl_usd = EXCLUDED.unrealized_pnl_usd
          `;
        }
      });
    },

    /** The newest snapshot of every account, richest first. */
    async latestSnapshots(): Promise<TradingAccountSnapshot[]> {
      const rows = (await sql`
        SELECT ${sql(SNAPSHOT_COLS)} FROM trading_snapshots
         WHERE (account_id, captured_at) IN
               (SELECT account_id, MAX(captured_at) FROM trading_snapshots GROUP BY account_id)
         ORDER BY account_value_usd DESC
      `) as unknown as Row[];
      return rows.map(toSnapshot);
    },

    /** One account's snapshots oldest-first (the chart series), last `limit`. */
    async history(accountId: string, limit = 500): Promise<TradingAccountSnapshot[]> {
      const rows = (await sql`
        SELECT * FROM (
          SELECT account_id, account_label, captured_at, account_value_usd,
                 buying_power_usd, cash_usd, day_pnl_usd, total_pnl_usd, source
            FROM trading_snapshots WHERE account_id = ${accountId}
           ORDER BY captured_at DESC LIMIT ${limit}
        ) t ORDER BY captured_at ASC
      `) as unknown as Row[];
      return rows.map(toSnapshot);
    },

    /** Positions from each account's latest snapshot, largest first. */
    async positions(accountId?: string): Promise<TradingPosition[]> {
      const rows = (await sql`
        SELECT p.account_id AS "accountId", p.captured_at AS "capturedAt", p.symbol, p.quantity,
               p.avg_cost_usd AS "avgCostUsd", p.market_value_usd AS "marketValueUsd",
               p.unrealized_pnl_usd AS "unrealizedPnlUsd"
          FROM trading_positions p
         WHERE (p.account_id, p.captured_at) IN
               (SELECT account_id, MAX(captured_at) FROM trading_snapshots GROUP BY account_id)
           AND (${accountId ?? null}::text IS NULL OR p.account_id = ${accountId ?? null}::text)
         ORDER BY p.market_value_usd DESC
      `) as unknown as Row[];
      return rows.map((r) => TradingPositionSchema.parse(r));
    },

    /** Replace one account's live orders wholesale, so filled and cancelled
     *  orders drop off. An empty array means nothing is working. */
    async replaceOpenOrders(accountId: string, orders: TradingOrder[]): Promise<void> {
      const rows = orders.map((o) => TradingOrderSchema.parse({ ...o, accountId }));
      await sql.begin(async (tx) => {
        await tx`DELETE FROM trading_orders WHERE account_id = ${accountId}`;
        for (const o of rows) {
          await tx`
            INSERT INTO trading_orders
              (id, account_id, symbol, side, type, state, quantity, filled_quantity,
               dollar_amount_usd, limit_price_usd, placed_agent, created_at)
            VALUES (${o.id}, ${accountId}, ${o.symbol}, ${o.side}, ${o.type}, ${o.state}, ${o.quantity},
              ${o.filledQuantity}, ${o.dollarAmountUsd}, ${o.limitPriceUsd}, ${o.placedAgent}, ${o.createdAt})
            ON CONFLICT (id) DO UPDATE SET
              account_id = EXCLUDED.account_id, symbol = EXCLUDED.symbol, side = EXCLUDED.side, type = EXCLUDED.type,
              state = EXCLUDED.state, quantity = EXCLUDED.quantity, filled_quantity = EXCLUDED.filled_quantity,
              dollar_amount_usd = EXCLUDED.dollar_amount_usd, limit_price_usd = EXCLUDED.limit_price_usd,
              placed_agent = EXCLUDED.placed_agent, created_at = EXCLUDED.created_at
          `;
        }
      });
    },

    async openOrders(accountId?: string): Promise<TradingOrder[]> {
      const rows = (await sql`
        SELECT id, account_id AS "accountId", symbol, side, type, state, quantity,
               filled_quantity AS "filledQuantity", dollar_amount_usd AS "dollarAmountUsd",
               limit_price_usd AS "limitPriceUsd", placed_agent AS "placedAgent", created_at AS "createdAt"
          FROM trading_orders
         WHERE (${accountId ?? null}::text IS NULL OR account_id = ${accountId ?? null}::text)
         ORDER BY created_at DESC
      `) as unknown as Row[];
      return rows.map((r) => TradingOrderSchema.parse(r));
    },

    /** One run's reasoning. Idempotent on id so a retried push cannot duplicate. */
    async recordAnalysis(a: TradeAnalysis): Promise<void> {
      const row = TradeAnalysisSchema.parse(a);
      await sql`
        INSERT INTO trading_analysis (id, at, account_id, agent, examined, signals, notes, rows_json)
        VALUES (${row.id}, ${row.at}, ${row.accountId}, ${row.agent}, ${row.examined}, ${row.signals}, ${row.notes}, ${JSON.stringify(row.rows)})
        ON CONFLICT (id) DO UPDATE SET
          at = EXCLUDED.at, account_id = EXCLUDED.account_id, agent = EXCLUDED.agent, examined = EXCLUDED.examined,
          signals = EXCLUDED.signals, notes = EXCLUDED.notes, rows_json = EXCLUDED.rows_json
      `;
    },

    async analyses(accountId?: string, limit = 30): Promise<TradeAnalysis[]> {
      const rows = (await sql`
        SELECT id, at, account_id AS "accountId", agent, examined, signals, notes, rows_json AS "rowsJson"
          FROM trading_analysis
         WHERE (${accountId ?? null}::text IS NULL OR account_id = ${accountId ?? null}::text)
         ORDER BY at DESC LIMIT ${limit}
      `) as unknown as ({ rowsJson: string } & Row)[];
      return rows.map(({ rowsJson, ...rest }) => TradeAnalysisSchema.parse({ ...rest, rows: JSON.parse(rowsJson || '[]') }));
    },

    async latestAnalysis(accountId?: string): Promise<TradeAnalysis | null> {
      return (await trading.analyses(accountId, 1))[0] ?? null;
    },

    /** One trade or decision. Idempotent on id. */
    async recordActivity(a: TradeActivity): Promise<void> {
      const row = TradeActivitySchema.parse(a);
      await sql`
        INSERT INTO trading_activity
          (id, at, account_id, agent, action, symbol, quantity, price_usd, rationale, status)
        VALUES (${row.id}, ${row.at}, ${row.accountId}, ${row.agent}, ${row.action}, ${row.symbol}, ${row.quantity}, ${row.priceUsd}, ${row.rationale}, ${row.status})
        ON CONFLICT (id) DO UPDATE SET
          at = EXCLUDED.at, account_id = EXCLUDED.account_id, agent = EXCLUDED.agent, action = EXCLUDED.action,
          symbol = EXCLUDED.symbol, quantity = EXCLUDED.quantity, price_usd = EXCLUDED.price_usd,
          rationale = EXCLUDED.rationale, status = EXCLUDED.status
      `;
    },

    async activity(limit = 50, accountId?: string): Promise<TradeActivity[]> {
      const rows = (await sql`
        SELECT id, at, account_id AS "accountId", agent, action, symbol, quantity,
               price_usd AS "priceUsd", rationale, status
          FROM trading_activity
         WHERE (${accountId ?? null}::text IS NULL OR account_id = ${accountId ?? null}::text)
         ORDER BY at DESC LIMIT ${limit}
      `) as unknown as Row[];
      return rows.map((r) => TradeActivitySchema.parse(r));
    },

    /** The stored limits, or null when none were ever saved. */
    async limits(): Promise<TradingLimitsRow | null> {
      const rows = (await sql`
        SELECT max_deployed_capital_usd AS "maxDeployedCapitalUsd",
               max_notional_per_trade_usd AS "maxNotionalPerTradeUsd",
               max_position_pct_of_sleeve AS "maxPositionPctOfSleeve",
               max_risk_pct_per_trade AS "maxRiskPctPerTrade",
               max_concurrent_positions AS "maxConcurrentPositions",
               max_trades_per_day AS "maxTradesPerDay",
               min_sleeve_value_usd AS "minSleeveValueUsd",
               autopilot, updated_at AS "updatedAt"
          FROM trading_limits WHERE id = 1
      `) as unknown as Row[];
      const row = rows[0] as (Record<string, number> & { autopilot: number; updatedAt: string }) | undefined;
      return row ? TradingLimitsRowSchema.parse({ ...row, autopilot: row.autopilot === 1 }) : null;
    },

    async saveLimits(l: TradingLimits, now = new Date().toISOString()): Promise<void> {
      const v = TradingLimitsSchema.parse(l);
      await sql`
        INSERT INTO trading_limits
          (id, max_deployed_capital_usd, max_notional_per_trade_usd, max_position_pct_of_sleeve,
           max_risk_pct_per_trade, max_concurrent_positions, max_trades_per_day, min_sleeve_value_usd,
           autopilot, updated_at)
        VALUES (1, ${v.maxDeployedCapitalUsd}, ${v.maxNotionalPerTradeUsd}, ${v.maxPositionPctOfSleeve},
          ${v.maxRiskPctPerTrade}, ${v.maxConcurrentPositions}, ${v.maxTradesPerDay}, ${v.minSleeveValueUsd},
          ${v.autopilot ? 1 : 0}, ${now})
        ON CONFLICT (id) DO UPDATE SET
          max_deployed_capital_usd   = EXCLUDED.max_deployed_capital_usd,
          max_notional_per_trade_usd = EXCLUDED.max_notional_per_trade_usd,
          max_position_pct_of_sleeve = EXCLUDED.max_position_pct_of_sleeve,
          max_risk_pct_per_trade     = EXCLUDED.max_risk_pct_per_trade,
          max_concurrent_positions   = EXCLUDED.max_concurrent_positions,
          max_trades_per_day         = EXCLUDED.max_trades_per_day,
          min_sleeve_value_usd       = EXCLUDED.min_sleeve_value_usd,
          autopilot                  = EXCLUDED.autopilot,
          updated_at                 = EXCLUDED.updated_at
      `;
    },

    /** True when nothing was ever pushed or saved: the page's blank state. */
    async isEmpty(): Promise<boolean> {
      const rows = (await sql`
        SELECT (SELECT COUNT(*) FROM trading_snapshots) +
               (SELECT COUNT(*) FROM trading_activity) +
               (SELECT COUNT(*) FROM trading_analysis) +
               (SELECT COUNT(*) FROM trading_orders) +
               (SELECT COUNT(*) FROM trading_limits) AS n
      `) as unknown as Row[];
      return Number((rows[0] as { n: number }).n) === 0;
    },
  };
  return { trading };
}
