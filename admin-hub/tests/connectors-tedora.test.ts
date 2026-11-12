import { describe, expect, it } from 'vitest';
import {
  mapTedoraLead,
  mapTedoraLeads,
  parseBudgetTop,
  TEDORA_STAGE_MAP,
  type TedoraLead,
} from '@/lib/connectors/tedora';

const baseLead: TedoraLead = {
  id: '11111111-2222-3333-4444-555555555555',
  created_at: '2026-11-01T08:00:00.000Z',
  updated_at: '2026-11-08T08:00:00.000Z',
  client_name: 'Acme Ltd',
  client_email: 'ceo@acme.co',
  company_name: 'Acme Ltd',
  phone: '+254700000000',
  budget_range: '100k-200k',
  status: 'negotiating',
  lead_intelligence: { ai_score: 84, priority_label: 'Hot' },
};

describe('parseBudgetTop', () => {
  it('reads the top of a ranged k budget', () => {
    expect(parseBudgetTop('10k-25k')).toBe(25_000);
  });

  it('reads m budgets', () => {
    expect(parseBudgetTop('500k-2m')).toBe(2_000_000);
  });

  it('has no opinion when no number parses', () => {
    expect(parseBudgetTop('TBD')).toBeNull();
    expect(parseBudgetTop(null)).toBeNull();
  });
});

describe('TEDORA_STAGE_MAP', () => {
  it('covers every status the live CRM emits today', () => {
    for (const status of ['new', 'reviewed', 'scheduled', 'proposal_sent', 'negotiating', 'signed', 'completed']) {
      expect(TEDORA_STAGE_MAP[status]).toBeDefined();
    }
  });
});

describe('mapTedoraLead', () => {
  it('maps a hot negotiating lead to opted_in with its ai_score', () => {
    const j = mapTedoraLead(baseLead)!;
    expect(j).not.toBeNull();
    expect(j.id).toBe(`tedora-${baseLead.id}`);
    expect(j.name).toBe('Acme Ltd');
    expect(j.status).toBe('opted_in');
    expect(j.likelihood).toBe(84);
    expect(j.relationship).toBe('hot');
    expect(j.email).toBe('ceo@acme.co');
    expect(j.company).toBe('Acme Ltd');
    expect(j.amountUsd).toBeNull(); // honesty: no FX rate configured
    // transit reaches the furthest hub, last touch = real last movement date
    expect(j.touches.at(-1)!.stage).toBe('opted_in');
    expect(j.touches.at(-1)!.at).toBe('2026-11-08');
    expect(j.touches.at(0)!.at).toBe('2026-11-01');
  });

  it('lands a fresh anonymous lead at first_touch without intelligence', () => {
    const j = mapTedoraLead({ ...baseLead, status: 'new', lead_intelligence: null, budget_range: null })!;
    expect(j.status).toBe('first_touch');
    expect(j.likelihood).toBe(25);
    expect(j.relationship).toBe('cold');
    expect(j.touches).toHaveLength(1);
  });

  it('converts signed leads', () => {
    const j = mapTedoraLead({ ...baseLead, status: 'signed' })!;
    expect(j.status).toBe('converted');
    expect(j.touches.at(-1)!.channel).toBe('checkout');
  });

  it('skips rows that cannot map instead of throwing', () => {
    expect(mapTedoraLead({ ...baseLead, id: '' })).toBeNull();
    expect(mapTedoraLead({ ...baseLead, client_name: '' })).toBeNull();
    expect(mapTedoraLead({ ...baseLead, status: 'teleported' })).toBeNull();
    expect(mapTedoraLead(undefined as unknown as TedoraLead)).toBeNull();
  });
});

describe('mapTedoraLeads', () => {
  it('batches, skips bad rows, and sorts freshest movement first', () => {
    const old = { ...baseLead, id: 'aaaaaaaa-0000-0000-0000-000000000001', updated_at: '2026-11-01T08:00:00.000Z' };
    const fresh = { ...baseLead, id: 'aaaaaaaa-0000-0000-0000-000000000002', updated_at: '2026-11-10T08:00:00.000Z' };
    const { journeys, total, closedLost } = mapTedoraLeads([old, fresh, { ...baseLead, id: '' }], new Date());
    expect(journeys).toHaveLength(2);
    expect(total).toBe(3);
    expect(closedLost).toBe(0);
    expect(journeys[0].id).toBe(`tedora-${fresh.id}`);
  });
});
