import { beforeEach, describe, expect, it, vi } from 'vitest';

const chatMock = vi.fn();
const loadContextMock = vi.fn();

vi.mock('@/lib/connectors/llm', () => ({ chat: (...a: unknown[]) => chatMock(...a) }));
vi.mock('@/lib/lead-context', async () => {
  const actual = await vi.importActual<typeof import('@/lib/lead-context')>('@/lib/lead-context');
  return { ...actual, loadLeadContext: (...a: unknown[]) => loadContextMock(...a) };
});

import {
  buildDraftPrompts,
  generateOutreachDraft,
  opensWithAdSignal,
  resolveDraftEvidence,
  type DraftSequenceInput,
} from '@/lib/email-draft';
import type { TedoraLead } from '@/lib/tedora-leads';

const seq: DraftSequenceInput = {
  lead_id: 'lead-1',
  contact_name: 'Sam Otieno',
  contact_email: 'sam@clinic.example',
  current_step: 1,
  max_steps: 4,
  angle_tag: 'workflow_pain',
  cta_tag: 'soft_question',
  subject_seed: '',
};

function lead(problem_statement: string | null): TedoraLead {
  return {
    id: 'lead-1',
    client_name: 'Sam Otieno',
    client_email: 'sam@clinic.example',
    company_name: 'Westlands Dental',
    phone: null,
    address: null,
    latitude: null,
    longitude: null,
    goals: null,
    problem_statement,
    budget_range: null,
    timeline: null,
    status: 'new',
    scheduled_call: null,
    proposal_sent: false,
    created_at: '',
    updated_at: '',
  };
}

const goodContext = {
  business_context: {
    summary: 'Family dental clinic in Westlands.',
    audience: 'Local families',
    confidence: 'medium' as const,
    problems: [{ problem: 'Missed enquiries after hours', evidence: 'No chat or booking tool on the site' }],
  },
  signals: { adSignals: ['Meta Pixel'], bookingTools: [] as string[], painSignals: [] as string[] },
};

const stripBooking = (b: string) => b;

beforeEach(() => {
  chatMock.mockReset();
  loadContextMock.mockReset();
});

describe('resolveDraftEvidence', () => {
  it('uses stored business context and keeps ad signals as supporting detail', () => {
    const ev = resolveDraftEvidence(lead(null), goodContext);
    expect(ev?.source).toBe('lead_context');
    expect(ev?.problems[0].problem).toBe('Missed enquiries after hours');
    expect(ev?.supporting.join(' ')).toContain('Meta Pixel');
  });

  it('uses prospect-written notes when there is no stored context', () => {
    const ev = resolveDraftEvidence(lead('We lose WhatsApp enquiries after 6pm because nobody replies'), null);
    expect(ev?.source).toBe('lead_notes');
  });

  it('returns null when the only text is ad/tech scan output', () => {
    const scanOnly =
      'Audit signals: Running paid ad/GTM pixels with no automated booking · Ad pixels: Meta Pixel · Tech: Wix';
    expect(resolveDraftEvidence(lead(scanOnly), null)).toBeNull();
    expect(resolveDraftEvidence(lead(null), null)).toBeNull();
  });
});

describe('opensWithAdSignal', () => {
  it('flags an ad-tech opener, ignoring the greeting line', () => {
    expect(opensWithAdSignal('Hi Sam,\n\nI saw your Meta Pixel is running but nothing books.')).toBe(true);
  });
  it('passes a business-problem opener that mentions ads later', () => {
    expect(
      opensWithAdSignal(
        'Hi Sam,\n\nMost clinics lose after-hours enquiries to whoever replies first. With ads running, that hurts more.',
      ),
    ).toBe(false);
  });
});

describe('buildDraftPrompts', () => {
  it('requires the first sentence to name the business problem and demotes ad signals', () => {
    const ev = resolveDraftEvidence(lead(null), goodContext)!;
    const { system, user } = buildDraftPrompts(seq, lead(null), ev, 'Westlands Dental');
    expect(system).toMatch(/FIRST sentence[^\n]*business problem/);
    expect(system).toMatch(/SUPPORTING detail only/);
    expect(system).toContain('"skip":true');
    expect(user).toContain('Missed enquiries after hours');
    expect(user).toMatch(/never as the opener/);
  });
});

describe('generateOutreachDraft', () => {
  it('returns a draft grounded in the business problem', async () => {
    loadContextMock.mockResolvedValue(goodContext);
    chatMock.mockResolvedValue({
      text: JSON.stringify({
        subject: 'After-hours patient enquiries',
        body: 'Hi Sam,\n\nClinics like yours lose enquiries that arrive after closing. How do you handle those today?',
      }),
      toolCalls: [],
    });
    const out = await generateOutreachDraft(seq, lead(null), { stripBooking });
    expect(out?.subject).toBe('After-hours patient enquiries');
    expect(out?.body).toContain('after closing');
  });

  it('skips (null) with no evidence and never calls the model', async () => {
    loadContextMock.mockResolvedValue(null);
    const out = await generateOutreachDraft(seq, lead('Ad pixels: Meta Pixel · Tech: Wix'), { stripBooking });
    expect(out).toBeNull();
    expect(chatMock).not.toHaveBeenCalled();
  });

  it('skips (null) when the model call fails instead of sending a generic email', async () => {
    loadContextMock.mockResolvedValue(goodContext);
    chatMock.mockRejectedValue(new Error('gateway down'));
    expect(await generateOutreachDraft(seq, lead(null), { stripBooking })).toBeNull();
  });

  it('skips (null) when the model declines', async () => {
    loadContextMock.mockResolvedValue(goodContext);
    chatMock.mockResolvedValue({ text: '{"skip":true,"reason":"weak evidence"}', toolCalls: [] });
    expect(await generateOutreachDraft(seq, lead(null), { stripBooking })).toBeNull();
  });

  it('retries once when the draft opens with ad tech, then accepts a corrected one', async () => {
    loadContextMock.mockResolvedValue(goodContext);
    chatMock
      .mockResolvedValueOnce({
        text: JSON.stringify({ subject: 's', body: 'Hi Sam,\n\nYour Meta Pixel is firing but nobody books.' }),
        toolCalls: [],
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          subject: 'After-hours enquiries',
          body: 'Hi Sam,\n\nAfter-hours enquiries at clinics often go unanswered. Is that true for you?',
        }),
        toolCalls: [],
      });
    const out = await generateOutreachDraft(seq, lead(null), { stripBooking });
    expect(chatMock).toHaveBeenCalledTimes(2);
    expect(out?.body).toContain('After-hours enquiries');
  });

  it('skips when the draft still opens with ad tech after the retry', async () => {
    loadContextMock.mockResolvedValue(goodContext);
    chatMock.mockResolvedValue({
      text: JSON.stringify({ subject: 's', body: 'Hi Sam,\n\nYour Meta Pixel is firing but nobody books.' }),
      toolCalls: [],
    });
    expect(await generateOutreachDraft(seq, lead(null), { stripBooking })).toBeNull();
    expect(chatMock).toHaveBeenCalledTimes(2);
  });

  it('prefixes Re: on follow-up steps', async () => {
    loadContextMock.mockResolvedValue(goodContext);
    chatMock.mockResolvedValue({
      text: JSON.stringify({ subject: 'ignored', body: 'Hi Sam,\n\nOne more angle on missed enquiries. Worth a look?' }),
      toolCalls: [],
    });
    const out = await generateOutreachDraft(
      { ...seq, current_step: 2, subject_seed: 'After-hours enquiries' },
      lead(null),
      { stripBooking },
    );
    expect(out?.subject).toBe('Re: After-hours enquiries');
  });
});
