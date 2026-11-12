import type { Sql } from 'postgres';
import {
  SocialAccountSchema,
  SocialSnapshotSchema,
  EmailListSnapshotSchema,
  SocialDmSchema,
  SocialDmSnapshotSchema,
  SocialDmMessageSchema,
  SocialPostSchema,
  type SocialAccount,
  type SocialSnapshot,
  type EmailListSnapshot,
  type SocialDm,
  type SocialDmSnapshot,
  type SocialDmMessage,
  type SocialPost,
  type SocialPlatform,
} from '@/lib/schemas';

/**
 * Async Postgres port of lib/db/repos/social.ts — the social / email-list
 * tables. Faithful method shapes; `INSERT OR REPLACE` becomes an upsert on
 * the table's primary key.
 */

type Row = Record<string, unknown>;

export function socialPgRepos(sql: Sql) {
  const rowToSnapshot = (r: Row): SocialSnapshot =>
    SocialSnapshotSchema.parse({
      platform: r.platform,
      capturedAt: r.captured_at,
      followers: r.followers,
      source: r.source,
    });

  const social = {
    async upsertAccount(a: SocialAccount): Promise<void> {
      SocialAccountSchema.parse(a);
      await sql`
        INSERT INTO social_accounts (platform, handle, url, "order") VALUES (${a.platform}, ${a.handle}, ${a.url}, ${a.order})
        ON CONFLICT (platform) DO UPDATE SET handle = EXCLUDED.handle, url = EXCLUDED.url, "order" = EXCLUDED."order"
      `;
    },
    async accounts(): Promise<SocialAccount[]> {
      const rows = (await sql`SELECT * FROM social_accounts ORDER BY "order"`) as unknown as SocialAccount[];
      return rows.map((r) => SocialAccountSchema.parse(r));
    },
    async insertSnapshot(s: SocialSnapshot): Promise<void> {
      SocialSnapshotSchema.parse(s);
      await sql`
        INSERT INTO social_snapshots (platform, captured_at, followers, source) VALUES (${s.platform}, ${s.capturedAt}, ${s.followers}, ${s.source})
        ON CONFLICT (platform, captured_at) DO UPDATE SET followers = EXCLUDED.followers, source = EXCLUDED.source
      `;
    },
    async snapshots(platform: SocialPlatform): Promise<SocialSnapshot[]> {
      const rows = (await sql`SELECT * FROM social_snapshots WHERE platform = ${platform} ORDER BY captured_at`) as unknown as Row[];
      return rows.map(rowToSnapshot);
    },
    async latest(): Promise<SocialSnapshot[]> {
      const rows = (await sql`
        SELECT s.* FROM social_snapshots s
        WHERE s.captured_at = (SELECT MAX(captured_at) FROM social_snapshots WHERE platform = s.platform)
        ORDER BY s.platform
      `) as unknown as Row[];
      return rows.map(rowToSnapshot);
    },
    async upsertDm(d: SocialDm): Promise<void> {
      SocialDmSchema.parse(d);
      await sql`
        INSERT INTO social_dms (platform, count, updated_at) VALUES (${d.platform}, ${d.count}, ${d.updatedAt})
        ON CONFLICT (platform) DO UPDATE SET count = EXCLUDED.count, updated_at = EXCLUDED.updated_at
      `;
    },
    async dms(): Promise<SocialDm[]> {
      const rows = (await sql`
        SELECT d.platform, d.count, d.updated_at AS "updatedAt" FROM social_dms d
        LEFT JOIN social_accounts a ON a.platform = d.platform
        ORDER BY a."order"
      `) as unknown as Row[];
      return rows.map((r) => SocialDmSchema.parse(r));
    },
    async insertDmSnapshot(s: SocialDmSnapshot): Promise<void> {
      SocialDmSnapshotSchema.parse(s);
      await sql`
        INSERT INTO social_dm_snapshots (platform, captured_at, count, source) VALUES (${s.platform}, ${s.capturedAt}, ${s.count}, ${s.source})
        ON CONFLICT (platform, captured_at) DO UPDATE SET count = EXCLUDED.count, source = EXCLUDED.source
      `;
    },
    async dmSnapshots(platform?: SocialPlatform): Promise<SocialDmSnapshot[]> {
      const rows = platform
        ? ((await sql`SELECT platform, captured_at AS "capturedAt", count, source FROM social_dm_snapshots WHERE platform = ${platform} ORDER BY captured_at`) as unknown as Row[])
        : ((await sql`SELECT platform, captured_at AS "capturedAt", count, source FROM social_dm_snapshots ORDER BY platform, captured_at`) as unknown as Row[]);
      return rows.map((r) => SocialDmSnapshotSchema.parse(r));
    },
    // Individual DM messages (the inbox). Fed live by POST /api/webhooks/manychat;
    // seeded until then. Upsert by id so replayed webhooks don't duplicate.
    async upsertDmMessage(m: SocialDmMessage): Promise<void> {
      SocialDmMessageSchema.parse(m);
      await sql`
        INSERT INTO social_dm_messages (id, platform, subscriber_id, name, handle, text, direction, tag, ts, source)
        VALUES (${m.id}, ${m.platform}, ${m.subscriberId}, ${m.name}, ${m.handle}, ${m.text}, ${m.direction}, ${m.tag}, ${m.ts}, ${m.source})
        ON CONFLICT (id) DO UPDATE SET
          platform = EXCLUDED.platform, subscriber_id = EXCLUDED.subscriber_id, name = EXCLUDED.name, handle = EXCLUDED.handle,
          text = EXCLUDED.text, direction = EXCLUDED.direction, tag = EXCLUDED.tag, ts = EXCLUDED.ts, source = EXCLUDED.source
      `;
    },
    async dmMessages(platform?: SocialPlatform): Promise<SocialDmMessage[]> {
      const cols = sql`id, platform, subscriber_id AS "subscriberId", name, handle, text, direction, tag, ts, source`;
      const rows = platform
        ? ((await sql`SELECT ${cols} FROM social_dm_messages WHERE platform = ${platform} ORDER BY ts DESC`) as unknown as Row[])
        : ((await sql`SELECT ${cols} FROM social_dm_messages ORDER BY ts DESC`) as unknown as Row[]);
      return rows.map((r) => SocialDmMessageSchema.parse(r));
    },
  };

  const emailList = {
    async insertSnapshot(s: EmailListSnapshot): Promise<void> {
      EmailListSnapshotSchema.parse(s);
      await sql`
        INSERT INTO email_list_snapshots (captured_at, subscribers, source) VALUES (${s.capturedAt}, ${s.subscribers}, ${s.source})
        ON CONFLICT (captured_at) DO UPDATE SET subscribers = EXCLUDED.subscribers, source = EXCLUDED.source
      `;
    },
    // Drop seed-sourced rows so a re-seed is authoritative — the real Beehiiv
    // baseline replaces any retired dummy history. Live-synced snapshots
    // (source 'beehiiv') are preserved.
    async deleteSeeded(): Promise<void> {
      await sql`DELETE FROM email_list_snapshots WHERE source LIKE 'seed%'`;
    },
    async snapshots(): Promise<EmailListSnapshot[]> {
      const rows = (await sql`SELECT captured_at AS "capturedAt", subscribers, source FROM email_list_snapshots ORDER BY captured_at`) as unknown as Row[];
      return rows.map((r) => EmailListSnapshotSchema.parse(r));
    },
    async latest(): Promise<EmailListSnapshot | null> {
      const rows = (await sql`SELECT captured_at AS "capturedAt", subscribers, source FROM email_list_snapshots ORDER BY captured_at DESC LIMIT 1`) as unknown as Row[];
      return rows[0] ? EmailListSnapshotSchema.parse(rows[0]) : null;
    },
  };

  const rowToPost = (r: Row): SocialPost =>
    SocialPostSchema.parse({
      id: r.id,
      caption: r.caption,
      mediaUrl: r.media_url,
      platforms: JSON.parse(String(r.platforms)),
      status: r.status,
      scheduledFor: r.scheduled_for,
      createdAt: r.created_at,
    });

  const socialPosts = {
    async enqueue(p: SocialPost): Promise<void> {
      SocialPostSchema.parse(p);
      await sql`
        INSERT INTO social_posts (id, caption, media_url, platforms, status, scheduled_for, created_at)
        VALUES (${p.id}, ${p.caption}, ${p.mediaUrl}, ${JSON.stringify(p.platforms)}, ${p.status}, ${p.scheduledFor}, ${p.createdAt})
        ON CONFLICT (id) DO UPDATE SET
          caption = EXCLUDED.caption, media_url = EXCLUDED.media_url, platforms = EXCLUDED.platforms,
          status = EXCLUDED.status, scheduled_for = EXCLUDED.scheduled_for, created_at = EXCLUDED.created_at
      `;
    },
    async all(): Promise<SocialPost[]> {
      const rows = (await sql`SELECT * FROM social_posts ORDER BY created_at DESC`) as unknown as Row[];
      return rows.map(rowToPost);
    },
    async queued(): Promise<SocialPost[]> {
      const rows = (await sql`SELECT * FROM social_posts WHERE status = 'queued' ORDER BY created_at DESC`) as unknown as Row[];
      return rows.map(rowToPost);
    },
    /** Withdraw a post that is still queued (SPEC H40). One statement, so a
        post the agent picks up concurrently is never deleted mid-publish. */
    async removeQueued(id: string): Promise<'removed' | 'missing' | 'not_queued'> {
      const result = await sql`DELETE FROM social_posts WHERE id = ${id} AND status = 'queued'`;
      if (result.count > 0) return 'removed';
      const exists = (await sql`SELECT 1 FROM social_posts WHERE id = ${id}`) as unknown as unknown[];
      return exists.length > 0 ? 'not_queued' : 'missing';
    },
  };

  return { social, emailList, socialPosts };
}
