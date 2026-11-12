import type { Sql } from 'postgres';
import {
  FunnelContactSchema,
  FunnelJourneySchema,
  FunnelTouchSchema,
  type FunnelContact,
  type FunnelJourney,
  type FunnelTouch,
  type FunnelVenture,
} from '@/lib/schemas';

/**
 * Async Postgres port of the funnel repos (lib/db/repos/funnel.ts) — same
 * method shapes, same row mapping, same ordering guarantees. Runs against the
 * `founderos` schema (search_path set by lib/db/pg.ts); INSERT OR REPLACE
 * becomes ON CONFLICT DO UPDATE so an upsert stays an upsert.
 */

const rowToFunnelTouch = (r: Record<string, unknown>): FunnelTouch =>
  FunnelTouchSchema.parse({
    id: r.id,
    contactId: r.contact_id,
    seq: r.seq,
    stage: r.stage,
    channel: r.channel,
    label: r.label,
    source: r.source,
    at: r.at,
  });

const rowToJourney = (r: Record<string, unknown>, touchRows: Record<string, unknown>[]): FunnelJourney =>
  FunnelJourneySchema.parse({
    id: r.id,
    name: r.name,
    venture: r.venture,
    status: r.status,
    product: r.product,
    amountUsd: r.amount_usd,
    relationship: r.relationship,
    likelihood: r.likelihood,
    email: r.email,
    phone: r.phone,
    person: r.person,
    company: r.company,
    role: r.role,
    linkedin: r.linkedin,
    createdAt: r.created_at,
    touches: touchRows.map(rowToFunnelTouch),
  });

export function funnelPgRepos(sql: Sql) {
  const store = {
    async insertContact(c: FunnelContact): Promise<void> {
      FunnelContactSchema.parse(c);
      await sql`
        INSERT INTO funnel_contacts (id, name, venture, status, product, amount_usd, relationship, likelihood, email, phone, person, company, role, linkedin, created_at)
        VALUES (${c.id}, ${c.name}, ${c.venture}, ${c.status}, ${c.product}, ${c.amountUsd}, ${c.relationship}, ${c.likelihood}, ${c.email}, ${c.phone}, ${c.person}, ${c.company}, ${c.role}, ${c.linkedin}, ${c.createdAt})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name, venture = EXCLUDED.venture, status = EXCLUDED.status, product = EXCLUDED.product,
          amount_usd = EXCLUDED.amount_usd, relationship = EXCLUDED.relationship, likelihood = EXCLUDED.likelihood,
          email = EXCLUDED.email, phone = EXCLUDED.phone, person = EXCLUDED.person, company = EXCLUDED.company,
          role = EXCLUDED.role, linkedin = EXCLUDED.linkedin, created_at = EXCLUDED.created_at
      `;
    },
    async insertTouch(t: FunnelTouch): Promise<void> {
      FunnelTouchSchema.parse(t);
      await sql`
        INSERT INTO funnel_touches (id, contact_id, seq, stage, channel, label, source, at)
        VALUES (${t.id}, ${t.contactId}, ${t.seq}, ${t.stage}, ${t.channel}, ${t.label}, ${t.source}, ${t.at})
        ON CONFLICT (id) DO UPDATE SET
          contact_id = EXCLUDED.contact_id, seq = EXCLUDED.seq, stage = EXCLUDED.stage, channel = EXCLUDED.channel,
          label = EXCLUDED.label, source = EXCLUDED.source, at = EXCLUDED.at
      `;
    },
    /** Contacts with their touches in journey order, newest contact first. */
    async journeys(venture?: FunnelVenture): Promise<FunnelJourney[]> {
      const rows = (await (venture
        ? sql`SELECT * FROM funnel_contacts WHERE venture = ${venture} ORDER BY created_at DESC, id`
        : sql`SELECT * FROM funnel_contacts ORDER BY created_at DESC, id`)) as unknown as Record<
        string,
        unknown
      >[];
      const out: FunnelJourney[] = [];
      for (const r of rows) {
        const contactId = String(r.id);
        const touchRows = (await sql`SELECT * FROM funnel_touches WHERE contact_id = ${contactId} ORDER BY seq`) as unknown as Record<
          string,
          unknown
        >[];
        out.push(rowToJourney(r, touchRows));
      }
      return out;
    },
  };
  return { funnel: store };
}
