/**
 * Lead outreach trail (tedora_leads management): every draft queued via gsend,
 * mailto handoff, or failed attempt, per site lead. The operator and the
 * agents read this to see what was already sent to whom — nothing is sent
 * directly by the app (gsend drafts await the operator's QUEUE approval).
 */
import type Database from 'better-sqlite3';
import { LeadOutreachSchema, type LeadOutreach, type LeadOutreachInput } from '@/lib/schemas';

type OutreachRaw = {
  id: string; lead_id: string; to_email: string; subject: string; body: string; mode: string; created_at: string;
};
const toOutreach = (r: OutreachRaw): LeadOutreach =>
  LeadOutreachSchema.parse({
    id: r.id, leadId: r.lead_id, toEmail: r.to_email, subject: r.subject, body: r.body,
    mode: r.mode, createdAt: r.created_at,
  });

export function leadOutreachRepo(db: InstanceType<typeof Database>) {
  return {
    insert(input: LeadOutreachInput): LeadOutreach {
      const o = LeadOutreachSchema.parse(input);
      db.prepare(
        `INSERT INTO lead_outreach (id, lead_id, to_email, subject, body, mode, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(o.id, o.leadId, o.toEmail, o.subject, o.body, o.mode, o.createdAt);
      return o;
    },
    byLead(leadId: string): LeadOutreach[] {
      return (db.prepare('SELECT * FROM lead_outreach WHERE lead_id = ? ORDER BY created_at DESC, rowid DESC').all(leadId) as OutreachRaw[]).map(toOutreach);
    },
    all(): LeadOutreach[] {
      return (db.prepare('SELECT * FROM lead_outreach ORDER BY created_at DESC, rowid DESC').all() as OutreachRaw[]).map(toOutreach);
    },
    remove(leadId: string): void {
      db.prepare('DELETE FROM lead_outreach WHERE lead_id = ?').run(leadId);
    },
  };
}
