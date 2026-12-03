import { describe, expect, test } from 'vitest';
import {
  buildHumanPromptAddendum,
  computeEditRatio,
  extractContextKeywords,
  normalizeRuleKey,
  parseDiffCriticResponse,
  selectRelevantExamples,
  type EmailEditExampleRecord,
  type EmailLearningRuleRecord,
} from '@/lib/email-learning';
import { formatSendWithLearningStatus } from '@/components/inbox/InboxReader';

function makeRule(over: Partial<EmailLearningRuleRecord> = {}): EmailLearningRuleRecord {
  return {
    id: 1,
    category: 'cta',
    scope: 'global',
    rule_text: 'Ask one short qualifying question before sending a booking link.',
    normalized_key: 'ask one short qualifying question before sending a booking link',
    status: 'active',
    source: 'edit_critic',
    confidence: 0.85,
    occurrences: 2,
    before_example: null,
    after_example: null,
    created_at: '2026-12-03T12:00:00.000Z',
    updated_at: '2026-12-03T12:00:00.000Z',
    ...over,
  };
}

function makeExample(over: Partial<EmailEditExampleRecord> = {}): EmailEditExampleRecord {
  return {
    id: 10,
    draft_id: 5,
    lead_id: 'lead-1',
    category: 'tone',
    context_summary: 'Logistics workflow automation sprint inquiry',
    original_body: 'I hope this email finds you well! Thank you for reaching out about our seamless AI solutions.',
    human_final: 'Thanks for sending the warehouse flow over. Are approvals currently done in Slack or email?',
    edit_ratio: 0.82,
    lesson_summary: 'Removed AI filler and asked one direct operational question',
    keywords: ['logistics', 'workflow', 'automation', 'warehouse'],
    created_at: '2026-12-03T12:00:00.000Z',
    ...over,
  };
}

describe('computeEditRatio', () => {
  test('returns 0 for identical text or whitespace-only formatting changes', () => {
    expect(computeEditRatio('Hi Alice,\nCan we chat?', 'Hi Alice,   Can we chat?')).toBe(0);
  });

  test('stays below 0.08 threshold for trivial punctuation/word tweaks', () => {
    const a = 'Hi Alice, thanks for sending over the warehouse notes. Can you share how many orders per week hit the bottleneck right now so we can scope this cleanly?';
    const b = 'Hi Alice, thanks for sending over the warehouse notes! Can you share how many orders per week hit that bottleneck right now so we can scope this cleanly?';
    expect(computeEditRatio(a, b)).toBeLessThanOrEqual(0.08);
  });

  test('detects substantial human rewrites cleanly above threshold', () => {
    const a = 'I hope this email finds you well. Thank you for reaching out. Let us leverage AI to revolutionize your operations.';
    const b = 'Got your note on the dispatch delays. Quick question: are drivers logging exceptions in WhatsApp today?';
    expect(computeEditRatio(a, b)).toBeGreaterThan(0.5);
  });
});

describe('normalizeRuleKey & keyword matching', () => {
  test('normalizeRuleKey deduplicates punctuation and casing variants', () => {
    expect(normalizeRuleKey('Keep replies under 60 words!')).toBe(
      normalizeRuleKey('  keep   replies under 60 words. '),
    );
  });

  test('extractContextKeywords strips stop words and preserves domain nouns', () => {
    const kws = extractContextKeywords('Hi Lincoln, we need pricing for warehouse automation workflows in Nairobi.');
    expect(kws).toContain('pricing');
    expect(kws).toContain('warehouse');
    expect(kws).toContain('automation');
    expect(kws).not.toContain('the');
    expect(kws).not.toContain('lincoln'.slice(0, 2));
  });

  test('selectRelevantExamples ranks keyword-overlapping past edits above unrelated ones', () => {
    const unrelated = makeExample({
      id: 1,
      context_summary: 'Real estate brochure feedback',
      keywords: ['realestate', 'brochure', 'staging'],
      lesson_summary: 'Shortened property deck intro',
    });
    const relevant = makeExample({
      id: 2,
      keywords: ['pricing', 'retainer', 'automation'],
      lesson_summary: 'Gave ballpark sprint pricing range directly',
    });
    const picked = selectRelevantExamples([unrelated, relevant], 'automation pricing inquiry', 1);
    expect(picked).toHaveLength(1);
    expect(picked[0].id).toBe(2);
  });
});

describe('parseDiffCriticResponse', () => {
  test('parses fenced JSON and validates rule categories and scopes', () => {
    const raw = [
      '```json',
      JSON.stringify({
        summary: 'Removed Calendly link and asked one qualifying question',
        category: 'cta',
        lessons: [
          {
            category: 'cta',
            scope: 'reply',
            rule: 'Ask one short question before dropping a calendar link.',
            before: 'Book a 30-min call here: https://cal.com/...',
            after: 'Are your leads mostly coming from Meta ads or inbound?',
          },
          {
            category: 'nonexistent_cat',
            scope: 'bad_scope',
            rule: 'Drop stiff greetings like I hope this email finds you well.',
          },
        ],
      }),
      '```',
    ].join('\n');

    const parsed = parseDiffCriticResponse(raw);
    expect(parsed.category).toBe('cta');
    expect(parsed.summary).toBe('Removed Calendly link and asked one qualifying question');
    expect(parsed.lessons).toHaveLength(2);
    expect(parsed.lessons[0]).toMatchObject({ category: 'cta', scope: 'reply' });
    expect(parsed.lessons[1]).toMatchObject({ category: 'general', scope: 'global' });
  });
});

describe('buildHumanPromptAddendum & UI send feedback', () => {
  test('includes active rules and examples while excluding paused rules', () => {
    const active = makeRule({ id: 1, status: 'active', rule_text: 'Keep replies under 4 sentences.' });
    const paused = makeRule({ id: 2, status: 'paused', rule_text: 'Always use formal titles.' });
    const ex = makeExample();

    const prompt = buildHumanPromptAddendum([active, paused], [ex]);
    expect(prompt).toContain('Keep replies under 4 sentences.');
    expect(prompt).not.toContain('Always use formal titles.');
    expect(prompt).toContain('Human Sent Instead');
    expect(prompt).toContain('Slack or email?');
  });

  test('formatSendWithLearningStatus summarizes learned feedback cleanly', () => {
    expect(
      formatSendWithLearningStatus('resend', { status: 'sent_edited', rulesLearned: 2 }),
    ).toBe('Sent via Resend · Learned 2 rules from your edit');
    expect(
      formatSendWithLearningStatus('resend', { status: 'sent_as_is', rulesLearned: 0 }),
    ).toBe('Sent via Resend · Approved as drafted');
    expect(formatSendWithLearningStatus('composio', null)).toBe('Sent via Gmail');
  });
});
