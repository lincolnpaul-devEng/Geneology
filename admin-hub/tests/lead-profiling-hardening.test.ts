import { describe, expect, it } from 'vitest';
import {
  AUDIT_NO_WEBSITE_SIGNAL,
  AUDIT_UNREACHABLE_SIGNAL,
  emailBelongsToBusiness,
  realPainSignals,
} from '@/lib/lead-finder/audit';
import { isClosedBusinessStatus, pickHunterEmail } from '@/lib/lead-finder/providers';
import { parseBusinessContext } from '@/lib/lead-context';

describe('realPainSignals', () => {
  it('drops the could-not-audit placeholders but keeps observed findings', () => {
    expect(
      realPainSignals([
        AUDIT_UNREACHABLE_SIGNAL,
        AUDIT_NO_WEBSITE_SIGNAL,
        'Slow homepage load (4.1s)',
      ]),
    ).toEqual(['Slow homepage load (4.1s)']);
  });

  it('returns an empty list for an unaudited site', () => {
    expect(realPainSignals([AUDIT_UNREACHABLE_SIGNAL])).toEqual([]);
    expect(realPainSignals([AUDIT_NO_WEBSITE_SIGNAL])).toEqual([]);
  });
});

describe('emailBelongsToBusiness', () => {
  it('accepts addresses on the business domain and its subdomains', () => {
    expect(emailBelongsToBusiness('info@acaciadental.co.ke', 'acaciadental.co.ke')).toBe(true);
    expect(emailBelongsToBusiness('bookings@mail.acaciadental.co.ke', 'acaciadental.co.ke')).toBe(true);
    expect(emailBelongsToBusiness('info@acaciadental.co.ke', 'www.acaciadental.co.ke')).toBe(true);
  });

  it('accepts a free mailbox the business published', () => {
    expect(emailBelongsToBusiness('acaciadental@gmail.com', 'acaciadental.co.ke')).toBe(true);
  });

  it("rejects another company's domain (e.g. a web agency footer credit)", () => {
    expect(emailBelongsToBusiness('hello@webagency.io', 'acaciadental.co.ke')).toBe(false);
  });

  it('does not match on a shared suffix alone', () => {
    expect(emailBelongsToBusiness('info@evilacaciadental.co.ke', 'acaciadental.co.ke')).toBe(false);
  });

  it('accepts anything when the business domain is unknown', () => {
    expect(emailBelongsToBusiness('hello@webagency.io', null)).toBe(true);
  });
});

describe('pickHunterEmail', () => {
  it('skips invalid, disposable and low-confidence addresses', () => {
    const picked = pickHunterEmail([
      { value: 'bad@x.com', verification: { status: 'invalid' } },
      { value: 'temp@x.com', verification: { status: 'disposable' } },
      { value: 'maybe@x.com', confidence: 30 },
      { value: 'good@x.com', confidence: 91, verification: { status: 'valid' } },
    ]);
    expect(picked?.value).toBe('good@x.com');
  });

  it('does not disqualify an address when Hunter omits the fields', () => {
    expect(pickHunterEmail([{ value: 'info@x.com' }])?.value).toBe('info@x.com');
  });

  it('returns null when nothing is trustworthy', () => {
    expect(pickHunterEmail([{ value: 'a@x.com', confidence: 10 }])).toBeNull();
    expect(pickHunterEmail([])).toBeNull();
    expect(pickHunterEmail(undefined)).toBeNull();
    expect(pickHunterEmail([{ value: 'not-an-email' }])).toBeNull();
  });
});

describe('isClosedBusinessStatus', () => {
  it('flags closed businesses only', () => {
    expect(isClosedBusinessStatus('CLOSED_PERMANENTLY')).toBe(true);
    expect(isClosedBusinessStatus('CLOSED_TEMPORARILY')).toBe(true);
    expect(isClosedBusinessStatus('OPERATIONAL')).toBe(false);
    expect(isClosedBusinessStatus(undefined)).toBe(false);
  });
});

describe('parseBusinessContext isBusiness check', () => {
  it('returns null for a page the model says is not a business', () => {
    expect(
      parseBusinessContext(
        JSON.stringify({
          isBusiness: false,
          summary: '10 best dentists in Nairobi',
          audience: 'readers',
          problems: [{ problem: 'Needs a dentist', evidence: 'article text' }],
        }),
      ),
    ).toBeNull();
  });

  it('still parses a business when isBusiness is true or omitted', () => {
    const body = {
      summary: 'Family dental clinic.',
      audience: 'Families',
      problems: [{ problem: 'Missed enquiries', evidence: 'no chat tool' }],
    };
    expect(parseBusinessContext(JSON.stringify({ isBusiness: true, ...body }))).not.toBeNull();
    expect(parseBusinessContext(JSON.stringify(body))).not.toBeNull();
  });
});
