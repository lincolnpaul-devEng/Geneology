import type { Sql } from 'postgres';
import { LeadOutreachSchema, type LeadOutreach, type LeadOutreachInput } from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/leads.ts — the outreach trail for site
 * leads (tedora_leads): drafts queued via gsend, mailto handoffs, and failed
 * attempts. Nothing is sent directly by the app.
 */

type Row = Record<string, unknown>;

export function leadsPgRepos(sql: Sql) {
  const toOutreach = (r: Row): LeadOutreach =>
    LeadOutreachSchema.parse({
      id: r.id, leadId: r.lead_id, toEmail: r.to_email, subject: r.subject, body: r.body,
      mode: r.mode, createdAt: r.created_at,
    });

  const leadOutreach = {
    async insert(input: LeadOutreachInput): Promise<LeadOutreach> {
      const o = LeadOutreachSchema.parse(input);
      await sql`
        INSERT INTO lead_outreach (id, lead_id, to_email, subject, body, mode, created_at)
        VALUES (${o.id}, ${o.leadId}, ${o.toEmail}, ${o.subject}, ${o.body}, ${o.mode}, ${o.createdAt})
      `;
      return o;
    },
    async byLead(leadId: string): Promise<LeadOutreach[]> {
      const rows = (await sql`SELECT * FROM lead_outreach WHERE lead_id = ${leadId} ORDER BY created_at DESC, ctid DESC`) as unknown as Row[];
      return rows.map(toOutreach);
    },
    async all(): Promise<LeadOutreach[]> {
      const rows = (await sql`SELECT * FROM lead_outreach ORDER BY created_at DESC, ctid DESC`) as unknown as Row[];
      return rows.map(toOutreach);
    },
    async remove(leadId: string): Promise<void> {
      await sql`DELETE FROM lead_outreach WHERE lead_id = ${leadId}`;
    },
  };

  return { leadOutreach };
}
