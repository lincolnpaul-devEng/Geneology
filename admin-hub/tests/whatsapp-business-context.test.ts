import { beforeEach, describe, expect, test, vi } from 'vitest';

const llmChatMock = vi.hoisted(() => vi.fn());
const getActiveLearningContextMock = vi.hoisted(() => vi.fn());
const getTedoraLeadMock = vi.hoisted(() => vi.fn());
const loadLeadContextMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/connectors/llm', () => ({ chat: llmChatMock }));
vi.mock('@/lib/email-learning', async () => {
  const actual = await vi.importActual<typeof import('@/lib/email-learning')>('@/lib/email-learning');
  return { ...actual, getActiveLearningContext: getActiveLearningContextMock };
});
vi.mock('@/lib/tedora-leads', () => ({ getTedoraLead: getTedoraLeadMock }));
vi.mock('@/lib/lead-context', async () => {
  const actual = await vi.importActual<typeof import('@/lib/lead-context')>('@/lib/lead-context');
  return { ...actual, loadLeadContext: loadLeadContextMock };
});

import { draftWhatsAppProspectMessage } from '@/lib/whatsapp-prospect-agent';

const research = {
  lead_id: 'lead-9',
  business_context: {
    summary: 'Family dental clinic in Westlands.',
    audience: 'Local families',
    confidence: 'medium' as const,
    problems: [{ problem: 'Missed enquiries after hours', evidence: 'No chat or booking tool on the site' }],
  },
  signals: {},
  category: null,
  website: null,
};

const SCAN_ONLY =
  'Audit signals: Running paid ad/GTM pixels with no automated booking · Ad pixels: Meta Pixel · Tech: Wix · Site: https://x.co.ke';

beforeEach(() => {
  vi.clearAllMocks();
  getTedoraLeadMock.mockResolvedValue(null);
  getActiveLearningContextMock.mockResolvedValue({ rules: [], examples: [] });
  loadLeadContextMock.mockResolvedValue(null);
});

describe('WhatsApp drafting grounded in the business problem', () => {
  test('puts research in the prompt, frames it as cold outreach, and keeps scan output out', async () => {
    loadLeadContextMock.mockResolvedValue(research);
    llmChatMock.mockResolvedValue({
      text: 'Hi Sam, clinics like Westlands Dental often lose enquiries that arrive after hours. How do you cover those today?',
      model: 'mock',
    });

    const result = await draftWhatsAppProspectMessage({
      leadId: 'lead-9',
      kind: 'prospect',
      phone: '+254712345678',
      name: 'Sam Otieno',
      company: 'Westlands Dental',
      problem: SCAN_ONLY,
    });

    expect(result.skipped).toBeFalsy();
    const call = llmChatMock.mock.calls[0][0];
    const user = call.messages[0].content as string;
    expect(user).toContain('Missed enquiries after hours');
    expect(user).toContain('our research, not something they told us');
    expect(user).not.toMatch(/Meta Pixel|Audit signals|Wix/);
    expect(call.system).toContain('COLD outreach');
    expect(call.system).toMatch(/NEVER imply they contacted us/);
  });

  test('skips a scan-only lead instead of drafting from ad-pixel text', async () => {
    const result = await draftWhatsAppProspectMessage({
      leadId: 'lead-10',
      kind: 'prospect',
      phone: '+254712345678',
      name: 'Sam Otieno',
      company: 'Westlands Dental',
      problem: SCAN_ONLY,
    });

    expect(result.skipped).toBe(true);
    expect(result.skipReason).toMatch(/business problem/i);
    expect(result.draft).toBe('');
    expect(result.waUrl).toBeNull();
    expect(llmChatMock).not.toHaveBeenCalled();
  });

  test('skips (no generic template) when the model fails on research-based outreach', async () => {
    loadLeadContextMock.mockResolvedValue(research);
    llmChatMock.mockRejectedValue(new Error('timeout'));

    const result = await draftWhatsAppProspectMessage({
      leadId: 'lead-9',
      kind: 'prospect',
      phone: '+254712345678',
      name: 'Sam Otieno',
      company: 'Westlands Dental',
    });

    expect(result.skipped).toBe(true);
    expect(result.usedFallback).toBe(false);
    expect(result.draft).toBe('');
  });

  test('still uses a prospect-written note as the problem for form leads', async () => {
    llmChatMock.mockResolvedValue({ text: 'Hi Amina, saw your note on invoice triage. Want to talk it through?', model: 'mock' });

    const result = await draftWhatsAppProspectMessage({
      leadId: 'lead-11',
      kind: 'prospect',
      phone: '+254712345678',
      name: 'Amina Noor',
      company: 'Savanna Labs',
      problem: 'Manual invoice triage takes 5 hours daily',
    });

    expect(result.skipped).toBeFalsy();
    const user = llmChatMock.mock.calls[0][0].messages[0].content as string;
    expect(user).toContain('Problem / Notes: Manual invoice triage takes 5 hours daily');
  });
});
