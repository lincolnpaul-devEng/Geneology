import type { Sql } from 'postgres';
import { UsageReadingSchema, type UsagePlan, type UsageReading } from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/usage.ts (pages/usage.md §2): token burn
 * PUSHED by other machines (POST /api/usage/push). This machine's own burn is
 * read locally (lib/usage.ts) and never stored. A plan no machine reported
 * has no rows, which the page shows as "Not reported", never 0.
 */

type Row = Record<string, unknown>;

const toReading = (r: Row): UsageReading =>
  UsageReadingSchema.parse({
    machine: r.machine, plan: r.plan, day: r.day, model: r.model, input: r.input, output: r.output,
    cacheWrite: r.cache_write, pushedAt: r.pushed_at,
  });

export function usageReadingsPgRepos(sql: Sql) {
  const usageReadings = {
    /**
     * Store one machine's push. Each (plan, day) the push names is replaced
     * whole for that machine, so a re-push of a day is not double counted.
     */
    async replaceForMachine(machine: string, readings: Omit<UsageReading, 'machine' | 'pushedAt'>[], pushedAt = new Date().toISOString()): Promise<number> {
      const rows = readings.map((r) => UsageReadingSchema.parse({ ...r, machine, pushedAt }));
      await sql.begin(async (tx) => {
        const seen = new Set<string>();
        for (const r of rows) {
          const k = `${r.plan}|${r.day}`;
          if (seen.has(k)) continue;
          seen.add(k);
          await tx`DELETE FROM usage_readings WHERE machine = ${machine} AND plan = ${r.plan} AND day = ${r.day}`;
        }
        for (const r of rows) {
          await tx`
            INSERT INTO usage_readings (machine, plan, day, model, input, output, cache_write, pushed_at)
            VALUES (${r.machine}, ${r.plan}, ${r.day}, ${r.model}, ${r.input}, ${r.output}, ${r.cacheWrite}, ${r.pushedAt})
            ON CONFLICT (machine, plan, day, model) DO UPDATE SET
              input = usage_readings.input + EXCLUDED.input,
              output = usage_readings.output + EXCLUDED.output,
              cache_write = usage_readings.cache_write + EXCLUDED.cache_write,
              pushed_at = EXCLUDED.pushed_at
          `;
        }
      });
      return rows.length;
    },
    /** Rows on or after `sinceDay` (YYYY-MM-DD), optionally one plan. */
    async since(sinceDay: string, plan?: UsagePlan): Promise<UsageReading[]> {
      const rows = plan
        ? ((await sql`SELECT machine, plan, day, model, input, output, cache_write, pushed_at FROM usage_readings WHERE day >= ${sinceDay} AND plan = ${plan} ORDER BY day, machine, model`) as unknown as Row[])
        : ((await sql`SELECT machine, plan, day, model, input, output, cache_write, pushed_at FROM usage_readings WHERE day >= ${sinceDay} ORDER BY day, machine, model`) as unknown as Row[]);
      return rows.map(toReading);
    },
    /** Every machine that ever pushed, with its newest push per plan. */
    async machines(): Promise<{ machine: string; plan: UsagePlan; lastPushAt: string }[]> {
      return (await sql`
        SELECT machine, plan, MAX(pushed_at) AS "lastPushAt"
          FROM usage_readings GROUP BY machine, plan ORDER BY machine, plan
      `) as unknown as { machine: string; plan: UsagePlan; lastPushAt: string }[];
    },
    async count(): Promise<number> {
      const rows = (await sql`SELECT COUNT(*) AS n FROM usage_readings`) as unknown as Row[];
      return Number((rows[0] as { n: number }).n);
    },
  };
  return { usageReadings };
}
