import type { Sql } from 'postgres';
import type { z } from 'zod';
import {
  LeadMagnetPatchSchema,
  LeadMagnetSchema,
  LeadMagnetStatusSchema,
  type LeadMagnet,
  type LeadMagnetPatch,
  type LeadMagnetStatus,
} from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/lead-magnets.ts (pages/lead-magnets.md
 * §2). No connector of its own; nothing seeded.
 */

type Row = Record<string, unknown>;
type z_input = z.input<typeof LeadMagnetSchema>;

const toMagnet = (r: Row): LeadMagnet =>
  LeadMagnetSchema.parse({
    id: r.id, name: r.name, offer: r.offer, liveUrl: r.live_url, destination: r.destination, campaign: r.campaign,
    status: r.status, wentLiveAt: r.went_live_at, notes: r.notes, createdAt: r.created_at, updatedAt: r.updated_at,
  });

export function leadMagnetsPgRepos(sql: Sql) {
  const write = (m: LeadMagnet) =>
    sql`
      INSERT INTO lead_magnets
        (id, name, offer, live_url, destination, campaign, status, went_live_at, notes, created_at, updated_at)
      VALUES (${m.id}, ${m.name}, ${m.offer}, ${m.liveUrl}, ${m.destination}, ${m.campaign}, ${m.status}, ${m.wentLiveAt}, ${m.notes}, ${m.createdAt}, ${m.updatedAt})
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name, offer = EXCLUDED.offer, live_url = EXCLUDED.live_url, destination = EXCLUDED.destination,
        campaign = EXCLUDED.campaign, status = EXCLUDED.status, went_live_at = EXCLUDED.went_live_at,
        notes = EXCLUDED.notes, created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at
    `;

  const leadMagnets = {
    async insert(input: z_input): Promise<LeadMagnet> {
      const m = LeadMagnetSchema.parse(input);
      await write(m);
      return m;
    },
    async get(id: string): Promise<LeadMagnet | null> {
      const rows = (await sql`SELECT * FROM lead_magnets WHERE id = ${id} LIMIT 1`) as unknown as Row[];
      return rows[0] ? toMagnet(rows[0]) : null;
    },
    /** Newest first, optionally filtered by status (`?status=`). */
    async all(status?: LeadMagnetStatus): Promise<LeadMagnet[]> {
      if (status) LeadMagnetStatusSchema.parse(status);
      const rows = status
        ? ((await sql`SELECT id, name, offer, live_url, destination, campaign, status, went_live_at, notes, created_at, updated_at, ctid FROM lead_magnets WHERE status = ${status} ORDER BY created_at DESC, ctid DESC`) as unknown as Row[])
        : ((await sql`SELECT id, name, offer, live_url, destination, campaign, status, went_live_at, notes, created_at, updated_at, ctid FROM lead_magnets ORDER BY created_at DESC, ctid DESC`) as unknown as Row[]);
      return rows.map(toMagnet);
    },
    /** Partial edit, validated by round-tripping the whole row. Null when the id is unknown. */
    async update(id: string, patch: LeadMagnetPatch, updatedAt = new Date().toISOString()): Promise<LeadMagnet | null> {
      const current = await this.get(id);
      if (!current) return null;
      const clean = LeadMagnetPatchSchema.parse(patch);
      const next = LeadMagnetSchema.parse({ ...current, ...clean, updatedAt });
      await write(next);
      return next;
    },
    /** Deletes the record only (never the page it points at). True when a row went. */
    async remove(id: string): Promise<boolean> {
      const result = await sql`DELETE FROM lead_magnets WHERE id = ${id}`;
      return result.count > 0;
    },
  };

  return { leadMagnets };
}
