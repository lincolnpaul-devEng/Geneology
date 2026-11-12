import type { Sql } from 'postgres';
import { CommsDigestSchema, DigestReadSchema, type CommsDigestRow, type DigestRead } from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/comms-digest.ts — morning digest storage:
 *
 *   comms_digests  one row per built digest; body_json is the report the
 *                  builder returned, so /inbox renders it without re-reading
 *                  every connector.
 *   digest_reads   read marks: the whole digest (entry_key '') or one entry,
 *                  keyed by the stable entryKey (source|sender|ts) so a
 *                  rebuild never resurrects something already answered.
 */

type Row = Record<string, unknown>;

const toDigest = (r: Row): CommsDigestRow => {
  let body: unknown = null;
  try {
    body = JSON.parse(String(r.body_json));
  } catch {
    body = null;
  }
  return CommsDigestSchema.parse({ id: r.id, date: r.date, body, createdAt: r.created_at });
};

export function commsDigestsPgRepos(sql: Sql) {
  const reads = {
    async mark(digestId: string, entryKey = '', at = new Date().toISOString()): Promise<DigestRead> {
      const v = DigestReadSchema.parse({ digestId, entryKey, readAt: at });
      await sql`
        INSERT INTO digest_reads (digest_id, entry_key, read_at) VALUES (${v.digestId}, ${v.entryKey}, ${v.readAt})
        ON CONFLICT (digest_id, entry_key) DO UPDATE SET read_at = EXCLUDED.read_at
      `;
      return v;
    },
    async unmark(digestId: string, entryKey = ''): Promise<void> {
      await sql`DELETE FROM digest_reads WHERE digest_id = ${digestId} AND entry_key = ${entryKey}`;
    },
    async forDigest(digestId: string): Promise<DigestRead[]> {
      const rows = (await sql`SELECT digest_id, entry_key, read_at FROM digest_reads WHERE digest_id = ${digestId} ORDER BY read_at DESC`) as unknown as Row[];
      return rows.map((r) => DigestReadSchema.parse({ digestId: r.digest_id, entryKey: r.entry_key, readAt: r.read_at }));
    },
    /** Every cleared entry key across digests (a rebuild must not bring them back). */
    async clearedKeys(): Promise<string[]> {
      const rows = (await sql`SELECT DISTINCT entry_key FROM digest_reads WHERE entry_key != ''`) as unknown as Row[];
      return rows.map((r) => String(r.entry_key));
    },
    /** Housekeeping: drop marks older than `before` (ISO). */
    async prune(before: string): Promise<void> {
      await sql`DELETE FROM digest_reads WHERE read_at < ${before}`;
    },
  };

  const commsDigests = {
    async insert(row: { id: string; date: string; body: unknown; createdAt: string }): Promise<CommsDigestRow> {
      const v = CommsDigestSchema.parse(row);
      await sql`
        INSERT INTO comms_digests (id, date, body_json, created_at) VALUES (${v.id}, ${v.date}, ${JSON.stringify(v.body ?? null)}, ${v.createdAt})
        ON CONFLICT (id) DO UPDATE SET date = EXCLUDED.date, body_json = EXCLUDED.body_json, created_at = EXCLUDED.created_at
      `;
      return v;
    },
    async get(id: string): Promise<CommsDigestRow | null> {
      const rows = (await sql`SELECT * FROM comms_digests WHERE id = ${id} LIMIT 1`) as unknown as Row[];
      return rows[0] ? toDigest(rows[0]) : null;
    },
    async latest(): Promise<CommsDigestRow | null> {
      const rows = (await sql`SELECT * FROM comms_digests ORDER BY created_at DESC, ctid DESC LIMIT 1`) as unknown as Row[];
      return rows[0] ? toDigest(rows[0]) : null;
    },
    async recent(limit = 14): Promise<CommsDigestRow[]> {
      const rows = (await sql`SELECT * FROM comms_digests ORDER BY created_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[];
      return rows.map(toDigest);
    },
    /** Unread = the digest itself has no whole-digest read mark. */
    async isRead(id: string): Promise<boolean> {
      const rows = (await sql`SELECT 1 FROM digest_reads WHERE digest_id = ${id} AND entry_key = ''`) as unknown as unknown[];
      return rows.length > 0;
    },
    reads,
  };

  return { commsDigests };
}
