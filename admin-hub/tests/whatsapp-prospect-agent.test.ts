import { beforeEach, describe, expect, test, vi } from 'vitest';

const llmChatMock = vi.hoisted(() => vi.fn());
const getActiveLearningContextMock = vi.hoisted(() => vi.fn());
const getTedoraLeadMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/connectors/llm', () => ({
  chat: llmChatMock,
}));

vi.mock('@/lib/email-learning', async () => {
  const actual = await vi.importActual<typeof import('@/lib/email-learning')>('@/lib/email-learning');
  return {
    ...actual,
    getActiveLearningContext: getActiveLearningContextMock,
  };
});

vi.mock('@/lib/tedora-leads', () => ({
  getTedoraLead: getTedoraLeadMock,
}));

import {
  buildFallbackWhatsAppMessage,
  buildWhatsAppUrl,
  cleanWhatsAppDraft,
  draftWhatsAppProspectMessage,
  normalizeWhatsAppPhone,
} from '@/lib/whatsapp-prospect-agent';

describe('WhatsApp phone normalization and wa.me URL builder', () => {
  test('normalizes Kenyan local formats, international E.164, and rejects invalid inputs', () => {
    expect(normalizeWhatsAppPhone('+254 712 345 678')).toBe('254712345678');
    expect(normalizeWhatsAppPhone('0712 345 678')).toBe('254712345678');
    expect(normalizeWhatsAppPhone('0110 222 333')).toBe('254110222333');
    expect(normalizeWhatsAppPhone('712345678')).toBe('254712345678');
    expect(normalizeWhatsAppPhone('+1 (415) 555-0199')).toBe('14155550199');
    expect(normalizeWhatsAppPhone('00254712345678')).toBe('254712345678');
    expect(normalizeWhatsAppPhone('12345')).toBeNull();
    expect(normalizeWhatsAppPhone('')).toBeNull();
    expect(normalizeWhatsAppPhone(null)).toBeNull();
  });

  test('buildWhatsAppUrl appends URL-encoded text when provided and omits it when blank', () => {
    expect(buildWhatsAppUrl('+254 712 345 678', 'Hi Amina, quick question on your AI scope.')).toBe(
      'https://wa.me/254712345678?text=Hi%20Amina%2C%20quick%20question%20on%20your%20AI%20scope.',
    );
    expect(buildWhatsAppUrl('0712345678', '   ')).toBe('https://wa.me/254712345678');
    expect(buildWhatsAppUrl('123', 'Hello')).toBeNull();
  });
});

describe('cleanWhatsAppDraft and fallback message builder', () => {
  test('strips code fences, email prefixes, and formal sign-offs', () => {
    const raw =
      '```\nSubject: Quick chat\n\nHi Amina, saw Savanna Labs is scaling support automation. Would Friday work for a quick look?\n\nBest regards,\nTedora Team\n```';
    expect(cleanWhatsAppDraft(raw)).toBe(
      'Hi Amina, saw Savanna Labs is scaling support automation. Would Friday work for a quick look?',
    );
  });

  test('buildFallbackWhatsAppMessage handles prospect, sprint, followup, and inbox_reply without placeholders or booking links', () => {
    const prospect = buildFallbackWhatsAppMessage({
      kind: 'prospect',
      phone: '+254712345678',
      name: 'Amina Noor',
      company: 'Savanna Labs',
      problem: 'Manual invoice triage takes 5 hours daily',
    });
    expect(prospect).toContain('Hi Amina,');
    expect(prospect).toContain('Savanna Labs');
    expect(prospect).not.toMatch(/\[|cal\.com|calendly/i);

    const sprint = buildFallbackWhatsAppMessage({
      kind: 'sprint',
      phone: '+254712345678',
      name: 'Brian Ochieng',
      primaryTrack: 'AI Agents',
    });
    expect(sprint).toContain('Hi Brian,');
    expect(sprint).toContain('AI Agents');

    const followup = buildFallbackWhatsAppMessage({
      kind: 'prospect',
      angle: 'followup',
      phone: '+254712345678',
      name: 'Wanjiku Kamau',
      company: 'Kibo Retail',
    });
    expect(followup).toContain('Wanjiku');
    expect(followup).toContain('Kibo Retail');

    const inbox = buildFallbackWhatsAppMessage({
      kind: 'inbox_reply',
      phone: '+254712345678',
      name: 'Daniel Kiprop',
      messages: [{ from: 'them', text: 'Can you share pricing options?', ts: '2026-12-03T10:00:00Z' }],
    });
    expect(inbox).toContain('Hi Daniel,');
  });
});

describe('draftWhatsAppProspectMessage with learned preferences and safety guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getTedoraLeadMock.mockResolvedValue(null);
    getActiveLearningContextMock.mockResolvedValue({
      rules: [
        {
          id: 7,
          category: 'tone',
          scope: 'global',
          rule_text: 'Keep messages direct and under 35 words.',
          normalized_key: 'keep-direct-under-35',
          status: 'active',
          source: 'edit_critic',
          confidence: 0.9,
          occurrences: 2,
          before_example: null,
          after_example: null,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      examples: [],
    });
  });

  test('applies active learned rules, strips unsolicited booking links on cold outreach, and returns valid wa.me URL', async () => {
    llmChatMock.mockResolvedValue({
      text: 'Subject: Intro\n\nHi Amina, saw Savanna Labs wants to automate intake workflows. Grab a slot at https://cal.com/tedora/intro whenever free.\n\nBest regards,\nTedora Team',
      model: 'mock',
    });

    const result = await draftWhatsAppProspectMessage({
      leadId: 'lead-101',
      kind: 'prospect',
      phone: '0712 345 678',
      name: 'Amina Noor',
      company: 'Savanna Labs',
      problem: 'Automating intake workflows',
    });

    expect(result.usedFallback).toBe(false);
    expect(result.normalizedPhone).toBe('254712345678');
    expect(result.rulesAppliedIds).toEqual([7]);
    expect(result.rulesAppliedCount).toBe(1);
    expect(result.draft).not.toContain('cal.com/tedora/intro');
    expect(result.draft).not.toContain('Subject:');
    expect(result.draft).not.toContain('Best regards');
    expect(result.waUrl).toMatch(/^https:\/\/wa\.me\/254712345678\?text=/);
  });

  test('allows booking links when operator instruction explicitly asks to include one', async () => {
    llmChatMock.mockResolvedValue({
      text: 'Hi Amina, here is our quick booking link: https://cal.com/tedora/15min',
      model: 'mock',
    });

    const result = await draftWhatsAppProspectMessage({
      kind: 'prospect',
      phone: '+254712345678',
      name: 'Amina Noor',
      instruction: 'Include our booking link https://cal.com/tedora/15min',
    });

    expect(result.draft).toContain('https://cal.com/tedora/15min');
    expect(result.waUrl).toContain(encodeURIComponent('https://cal.com/tedora/15min'));
  });

  test('falls back cleanly when LLM throws', async () => {
    llmChatMock.mockRejectedValue(new Error('OpenRouter timeout'));

    const result = await draftWhatsAppProspectMessage({
      kind: 'prospect',
      phone: '+254722111222',
      name: 'Grace Wambui',
      company: 'Rift Valley Logistics',
    });

    expect(result.usedFallback).toBe(true);
    expect(result.draft).toContain('Hi Grace,');
    expect(result.draft).toContain('Rift Valley Logistics');
    expect(result.waUrl).toMatch(/^https:\/\/wa\.me\/254722111222\?text=/);
  });
});
