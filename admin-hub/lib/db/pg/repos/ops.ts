import type { Sql } from 'postgres';

/** The deleteNotIn helper (lib/db/ops.ts), Postgres dialect. `sql(ids)` expands
 *  the array into a parameter list; `sql(table)` quotes the identifier. */
export async function deleteNotIn(sql: Sql, table: string, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) {
    await sql`DELETE FROM ${sql(table)}`;
    return;
  }
  await sql`DELETE FROM ${sql(table)} WHERE id NOT IN ${sql(ids)}`;
}
