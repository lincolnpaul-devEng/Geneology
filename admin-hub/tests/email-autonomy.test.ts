import { describe, expect, test } from 'vitest';
import {
  containsBookingUrl,
  detectDeterministicIntent,
  isBookingLinkEligible,
  parseIntentClassifierResponse,
  selectNextStrategy,
  stripBookingLinksIfIneligible,
  type EmailSelfEvaluationRecord,
} from '@/lib/email-autonomy';
import { triageOf } from '@/lib/inbox';
import { expleeBadgesFor } from '@/components/inbox/InboxReader';

const NOW = new Date('2026-12-03T18:00:00.000Z');
const BOOKING_URL = 'https://calendly.com/tedora/discovery-call';

describe('Explee reply intent & temperature classification', () => {
  test('determistically catches unsubscribe and Not Interested declines with doNotContact=true', () => {
    const unsub = detectDeterministicIntent('Please remove me from your list and unsubscribe.');
    expect(unsub).toMatchObject({ intent: 'unsubscribe', temperature: 'cold', doNotContact: true });

    const declined = detectDeterministicIntent('Hi Lincoln, thanks for the note but we are not interested at this time.');
    expect(declined).toMatchObject({ intent: 'not_interested', temperature: 'cold', doNotContact: true });
  });

  test('determistically catches out-of-office replies and parses return dates', () => {
    const ooo = detectDeterministicIntent('Automatic reply: I am out of office until returning on Dec 14, 2026.');
    expect(ooo).toMatchObject({ intent: 'out_of_office', temperature: 'warm', doNotContact: false });
    expect(ooo?.returnDateISO).toContain('2026-12-14');
  });

  test('parses LLM classification JSON cleanly for Hot interested vs warm question', () => {
    const hot = parseIntentClassifierResponse(
      '```json\n{"intent":"interested","temperature":"hot","confidence":0.91,"reason":"Asked for pricing and call next week"}\n```',
    );
    expect(hot).toEqual({
      intent: 'interested',
      temperature: 'hot',
      confidence: 0.91,
      reason: 'Asked for pricing and call next week',
      doNotContact: false,
    });

    const warmQ = parseIntentClassifierResponse(
      '{"intent":"question","temperature":"warm","confidence":0.78,"reason":"Asked how it integrates with HubSpot"}',
    );
    expect(warmQ.doNotContact).toBe(false);
    expect(warmQ.temperature).toBe('warm');
  });
});

describe('Strict interested-only booking link gate', () => {
  test('ONLY Hot + interested/meeting_request with high confidence and no prior send qualifies', () => {
    expect(
      isBookingLinkEligible({ intent: 'interested', temperature: 'hot', confidence: 0.88, doNotContact: false }, false),
    ).toBe(true);
    expect(
      isBookingLinkEligible({ intent: 'meeting_request', temperature: 'hot', confidence: 0.82, doNotContact: false }, false),
    ).toBe(true);

    // Must block all non-interested, warm/cold, suppressed, low-confidence, or already-sent leads:
    expect(
      isBookingLinkEligible({ intent: 'not_interested', temperature: 'cold', confidence: 0.95, doNotContact: true }, false),
    ).toBe(false);
    expect(
      isBookingLinkEligible({ intent: 'question', temperature: 'warm', confidence: 0.9, doNotContact: false }, false),
    ).toBe(false);
    expect(
      isBookingLinkEligible({ intent: 'interested', temperature: 'warm', confidence: 0.85, doNotContact: false }, false),
    ).toBe(false);
    expect(
      isBookingLinkEligible({ intent: 'interested', temperature: 'hot', confidence: 0.6, doNotContact: false }, false),
    ).toBe(false);
    expect(
      isBookingLinkEligible({ intent: 'interested', temperature: 'hot', confidence: 0.95, doNotContact: false }, true),
    ).toBe(false);
  });

  test('stripBookingLinksIfIneligible removes booking links when ineligible and keeps them when eligible', () => {
    const draftWithLink = `Thanks for replying!\n\nYou can grab a slot here: ${BOOKING_URL}\n\nAlso check https://cal.com/lincoln/15min if helpful.`;
    expect(stripBookingLinksIfIneligible(draftWithLink, BOOKING_URL, true)).toBe(draftWithLink);

    const stripped = stripBookingLinksIfIneligible(draftWithLink, BOOKING_URL, false);
    expect(stripped).not.toContain('calendly.com');
    expect(stripped).not.toContain('cal.com');
    expect(containsBookingUrl(draftWithLink, BOOKING_URL)).toBe(true);
    expect(containsBookingUrl(stripped, BOOKING_URL)).toBe(false);
  });
});

describe('80/20 self-evaluation strategy selection', () => {
  test('never picks booking_link CTA for cold outreach steps even if listed in winning_angles', () => {
    const fakeEval: EmailSelfEvaluationRecord = {
      id: 1,
      window_start: '2026-11-26T00:00:00Z',
      window_end: '2026-12-03T00:00:00Z',
      emails_sent: 20,
      delivered_count: 19,
      opened_count: 11,
      bounced_count: 1,
      replied_count: 5,
      interested_count: 3,
      not_interested_count: 1,
      booking_links_sent: 2,
      draft_approval_rate: 80,
      avg_edit_ratio: 0.14,
      winning_angles: [
        { angleTag: 'booking_reply', ctaTag: 'booking_link', sent: 2, replies: 2, interested: 2, replyRate: 100, interestedRate: 100 },
        { angleTag: 'workflow_pain', ctaTag: 'interest_check', sent: 10, replies: 3, interested: 2, replyRate: 30, interestedRate: 20 },
      ],
      summary: 'Test',
      recommendations: [],
      rules_promoted: 0,
      created_at: '2026-12-03T12:00:00Z',
    };

    expect(selectNextStrategy(fakeEval, 0.2)).toEqual({
      angleTag: 'workflow_pain',
      ctaTag: 'interest_check',
    });
  });
});

describe('Inbox triage & Explee badges', () => {
  test('marks Not Interested as done and Hot inbound as reply', () => {
    const declined = triageOf(
      {
        source: 'email',
        title: 'Margaret Kibogy — margaret@example.org',
        preview: 'Not interested right now',
        ts: '2026-12-03T17:00:00.000Z',
        unread: 0,
        replyIntent: 'not_interested',
        leadTemperature: 'cold',
      },
      NOW,
    );
    expect(declined.triage).toBe('done');
    expect(declined.reasons).toContain('Prospect marked Not Interested');

    const hotLead = triageOf(
      {
        source: 'email',
        title: 'Abiola Afolayan — abiola@example.org',
        preview: 'Yes, let us review pricing next week',
        ts: '2026-12-03T17:00:00.000Z',
        unread: 1,
        replyIntent: 'interested',
        leadTemperature: 'hot',
      },
      NOW,
    );
    expect(hotLead.triage).toBe('reply');
    expect(hotLead.reasons).toContain('Hot interested prospect');
  });

  test('expleeBadgesFor renders Hot, Link sent, Reply scheduled, and Not Interested badges', () => {
    expect(
      expleeBadgesFor({
        leadTemperature: 'hot',
        bookingLinkSent: true,
        nextActionStatus: 'reply_scheduled',
      }).map((b) => b.label),
    ).toEqual(['Hot', 'Link sent', 'Reply scheduled']);

    expect(
      expleeBadgesFor({
        leadTemperature: 'cold',
        replyIntent: 'not_interested',
      }).map((b) => b.label),
    ).toEqual(['Not Interested']);
  });
});
