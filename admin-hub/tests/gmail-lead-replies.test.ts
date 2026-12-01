import { afterEach, describe, expect, test } from 'vitest';
import {
  buildRawRfc2822Email,
  decodeBase64Url,
  extractGmailPlainText,
  parseGmailAddress,
} from '@/lib/connectors/email';
import { buildThreads, triageOf } from '@/lib/inbox';
import {
  annotateLeadMatches,
  draftReplyForThread,
  matchEmailToLead,
} from '@/lib/lead-reply-agent';
import type { TedoraLead } from '@/lib/tedora-leads';

const prevProvider = process.env.LLM_PROVIDER;

afterEach(() => {
  if (prevProvider === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = prevProvider;
});

function makeLead(over: Partial<TedoraLead>): TedoraLead {
  return {
    id: 'lead-1',
    client_name: 'Dara Whitfield',
    client_email: 'dara@northwind.example',
    company_name: 'Northwind Logistics',
    phone: null,
    address: null,
    latitude: null,
    longitude: null,
    goals: 'Launch B2B portal',
    problem_statement: 'Legacy intake takes 4 days',
    budget_range: '$10k-$25k',
    timeline: '6 weeks',
    status: 'contacted',
    scheduled_call: null,
    proposal_sent: false,
    created_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-01T10:00:00.000Z',
    ...over,
  };
}

describe('Gmail MIME & header helpers', () => {
  test('parseGmailAddress extracts name and normalized lowercase email', () => {
    expect(parseGmailAddress('"Dara Whitfield" <Dara@Northwind.Example>')).toEqual({
      name: 'Dara Whitfield',
      email: 'dara@northwind.example',
    });
    expect(parseGmailAddress('ops@kestrel.example')).toEqual({
      name: '',
      email: 'ops@kestrel.example',
    });
  });

  test('decodeBase64Url and extractGmailPlainText decode nested multipart bodies', () => {
    const plain = Buffer.from('Hello team,\nWe would like a demo.', 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(decodeBase64Url(plain)).toBe('Hello team,\nWe would like a demo.');

    const extracted = extractGmailPlainText({
      mimeType: 'multipart/alternative',
      parts: [
        { mimeType: 'text/plain', body: { data: plain } },
        { mimeType: 'text/html', body: { data: '' } },
      ],
    });
    expect(extracted).toBe('Hello team,\nWe would like a demo.');
  });

  test('extractGmailPlainText falls back to stripped HTML then snippet', () => {
    const html = Buffer.from('<p>Hi!<br/>Are you free <b>Tuesday</b>?</p>', 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(extractGmailPlainText({ mimeType: 'text/html', body: { data: html } })).toBe(
      'Hi!\nAre you free Tuesday?',
    );
    expect(extractGmailPlainText(undefined, 'Fallback snippet text')).toBe('Fallback snippet text');
  });

  test('buildRawRfc2822Email encodes UTF-8 subject and optional threading headers', () => {
    const raw = buildRawRfc2822Email({
      to: 'dara@northwind.example',
      subject: 'Re: Portal Sprint',
      body: 'Happy to share details.',
      inReplyTo: '<msg-123@northwind.example>',
    });
    const decoded = decodeBase64Url(raw);
    expect(decoded).toContain('To: dara@northwind.example');
    expect(decoded).toContain('In-Reply-To: <msg-123@northwind.example>');
    expect(decoded).toContain('References: <msg-123@northwind.example>');
    expect(decoded).toContain('Happy to share details.');
  });
});

describe('CRM lead matching & inbox triage annotation', () => {
  const leads: TedoraLead[] = [
    makeLead({ id: 'l-corp', client_name: 'Dara Whitfield', client_email: 'dara@northwind.example' }),
    makeLead({
      id: 'l-gmail',
      client_name: 'Sol Pinion',
      client_email: 'sol.pinion@gmail.com',
      company_name: 'Pinion Studio',
    }),
  ];

  test('matches exact email first, matches corporate domains, and never false-matches free providers', () => {
    expect(matchEmailToLead('Dara@Northwind.Example', leads)?.matchType).toBe('exact_email');
    expect(matchEmailToLead('finance@northwind.example', leads)).toEqual({
      lead: leads[0],
      matchType: 'company_domain',
    });
    expect(matchEmailToLead('stranger@gmail.com', leads)).toBeNull();
    expect(matchEmailToLead('sol.pinion@gmail.com', leads)?.matchType).toBe('exact_email');
  });

  test('annotateLeadMatches stamps lead info and buildThreads triages lead replies as reply', () => {
    const now = new Date('2026-12-01T12:00:00.000Z');
    const items = annotateLeadMatches(
      [
        {
          source: 'email',
          title: 'Dara Whitfield — dara@northwind.example',
          sender: 'Dara Whitfield',
          replyTo: 'dara@northwind.example',
          account: 'composio-gmail',
          preview: 'Checking on timeline',
          ts: '2026-12-01T11:30:00.000Z',
          unread: 0,
          threadId: 'th-101',
        },
      ],
      leads,
    );

    expect(items[0].lead).toEqual({
      id: 'l-corp',
      name: 'Dara Whitfield',
      company: 'Northwind Logistics',
      status: 'contacted',
    });
    expect(triageOf(items[0], now)).toEqual({
      triage: 'reply',
      reasons: ['Reply from CRM lead'],
    });

    const threads = buildThreads(items, [], now);
    expect(threads[0].threadId).toBe('th-101');
    expect(threads[0].lead?.company).toBe('Northwind Logistics');
  });
});

describe('AI reply drafting for operator review', () => {
  test('draftReplyForThread returns normalized subject and draft without sending', async () => {
    process.env.LLM_PROVIDER = 'stub';
    const lead = makeLead({});
    const res = await draftReplyForThread({
      to: 'dara@northwind.example',
      senderName: 'Dara Whitfield',
      subject: 'Portal Sprint timeline',
      messages: [
        {
          from: 'them',
          author: 'Dara Whitfield',
          text: 'Could you confirm if we can kick off next Monday?',
          ts: '2026-12-01T11:00:00.000Z',
        },
      ],
      instruction: 'Offer Tuesday 10am EAT or Thursday 2pm EAT.',
      lead,
    });

    expect(res.subject).toBe('Re: Portal Sprint timeline');
    expect(res.lead?.id).toBe('lead-1');
    expect(res.draft.length).toBeGreaterThan(0);
  });
});
