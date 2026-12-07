import { describe, expect, it } from 'vitest';
import {
  businessProblemStatement,
  parseBusinessContext,
  splitProblemStatement,
} from '@/lib/lead-context';

describe('splitProblemStatement', () => {
  it('treats old scan output as non-human text', () => {
    const old =
      'Audit signals: Running paid ad/GTM pixels with no automated booking · Ad pixels: Meta Pixel · Tech: Wix · Site: https://x.com · Rating: 4.6/5 (120 reviews) · Location: Nairobi';
    const { human, scan } = splitProblemStatement(old);
    expect(human).toBe('');
    expect(scan).toContain('Meta Pixel');
  });

  it('keeps a prospect-written problem as human text', () => {
    const { human, scan } = splitProblemStatement(
      'We lose half our WhatsApp enquiries because nobody replies after 6pm · Site: https://x.com',
    );
    expect(human).toBe('We lose half our WhatsApp enquiries because nobody replies after 6pm');
    expect(scan).toBe('Site: https://x.com');
  });

  it('handles empty input', () => {
    expect(splitProblemStatement(null)).toEqual({ human: '', scan: '' });
  });

  it('classifies the new default (no signals) statement as scan-only', () => {
    const { human } = splitProblemStatement('Category: Dental clinic · Site: https://d.com · Location: Nairobi');
    expect(human).toBe('');
  });
});

describe('parseBusinessContext', () => {
  it('accepts a grounded context and caps problems at two', () => {
    const ctx = parseBusinessContext(
      JSON.stringify({
        summary: 'Family dental clinic in Westlands.',
        audience: 'Local families',
        confidence: 'medium',
        problems: [
          { problem: 'Missed enquiries after hours', evidence: 'No chat or booking tool on the site' },
          { problem: 'Slow rebooking', evidence: 'Reviews mention long waits' },
          { problem: 'Third', evidence: 'ignored' },
        ],
      }),
    );
    expect(ctx?.problems).toHaveLength(2);
    expect(ctx?.confidence).toBe('medium');
  });

  it('drops problems that cite no evidence', () => {
    const ctx = parseBusinessContext(
      JSON.stringify({
        summary: 'A clinic.',
        audience: '',
        problems: [
          { problem: 'Guess', evidence: '' },
          { problem: 'Real', evidence: 'seen on site' },
        ],
      }),
    );
    expect(ctx?.problems).toEqual([{ problem: 'Real', evidence: 'seen on site' }]);
  });

  it('returns null when no problem is supported', () => {
    expect(
      parseBusinessContext(JSON.stringify({ summary: 'A clinic.', audience: '', problems: [], confidence: 'low' })),
    ).toBeNull();
    expect(parseBusinessContext('not json')).toBeNull();
  });

  it('parses fenced JSON', () => {
    const ctx = parseBusinessContext(
      '```json\n{"summary":"S.","audience":"A","problems":[{"problem":"P","evidence":"E"}]}\n```',
    );
    expect(ctx?.summary).toBe('S.');
  });
});

describe('businessProblemStatement', () => {
  it('describes the business problem, not ad tech', () => {
    const text = businessProblemStatement({
      summary: 'Family dental clinic in Westlands.',
      audience: 'Families',
      confidence: 'medium',
      problems: [{ problem: 'Missed enquiries after hours', evidence: 'no chat tool' }],
    });
    expect(text).toBe('Family dental clinic in Westlands. Likely problem: Missed enquiries after hours.');
    expect(text).not.toMatch(/pixel|GTM/i);
  });
});
