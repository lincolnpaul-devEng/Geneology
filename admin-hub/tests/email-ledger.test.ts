import { describe, expect, test } from 'vitest';
import {
  buildResendThreadKey,
  extractMessageIdTokens,
  matchInboundToExistingThread,
  mergeThreadMessages,
  normalizeEmailSubject,
  verifyResendWebhookSignature,
  type EmailMessageRecord,
  type EmailThreadRecord,
} from '@/lib/email-ledger';
import { triageOf } from '@/lib/inbox';
import { formatDeliveryStatus } from '@/components/inbox/InboxReader';

const NOW = new Date('2026-12-03T18:00:00.000Z');

function makeThread(over: Partial<EmailThreadRecord> = {}): EmailThreadRecord {
  return {
    id: 1,
    thread_key: 'resend:alice@acme.com:1234abcd',
    gmail_thread_id: null,
    lead_id: 'lead-1',
    contact_email: 'alice@acme.com',
    contact_name: 'Alice Chen',
    subject: 'AI Automation Audit',
    normalized_subject: 'ai automation audit',
    status: 'waiting',
    last_direction: 'outbound',
    last_delivery_status: 'delivered',
    last_message_preview: 'Following up on your audit',
    last_message_at: '2026-12-03T15:00:00.000Z',
    unread_count: 0,
    message_count: 1,
    created_at: '2026-12-03T15:00:00.000Z',
    updated_at: '2026-12-03T15:00:00.000Z',
    ...over,
  };
}

function makeMessage(over: Partial<EmailMessageRecord> = {}): EmailMessageRecord {
  return {
    id: 10,
    thread_id: 1,
    direction: 'outbound',
    provider: 'resend',
    provider_message_id: 're_msg_0011223344',
    rfc_message_id: '<re_msg_0011223344@resend.dev>',
    in_reply_to: null,
    references_header: null,
    from_email: 'lincoln@tedoraltd.com',
    from_name: 'Tedora Limited',
    to_email: 'alice@acme.com',
    reply_to: 'lincoln@tedoraltd.com',
    subject: 'AI Automation Audit',
    body_text: 'Hi Alice, quick check on the proposal we sent over.',
    body_html: null,
    delivery_status: 'opened',
    delivered_at: '2026-12-03T15:00:05.000Z',
    opened_at: '2026-12-03T15:10:00.000Z',
    clicked_at: null,
    bounced_at: null,
    bounce_reason: null,
    sent_at: '2026-12-03T15:00:00.000Z',
    ...over,
  };
}

async function signSvix(opts: {
  secret: string;
  svixId: string;
  svixTimestamp: string;
  rawBody: string;
}): Promise<string> {
  const b64 = opts.secret.replace(/^whsec_/, '');
  const bin = atob(b64);
  const keyBytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) keyBytes[i] = bin.charCodeAt(i);
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes.buffer as ArrayBuffer,
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false,
    ['sign'],
  );
  const sig = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${opts.svixId}.${opts.svixTimestamp}.${opts.rawBody}`),
  );
  const bytes = new Uint8Array(sig);
  let out = '';
  for (let i = 0; i < bytes.byteLength; i++) out += String.fromCharCode(bytes[i]);
  return `v1,${btoa(out)}`;
}

describe('email-ledger subject normalization & thread matching (Option B)', () => {
  test('normalizeEmailSubject strips nested Re/Fwd prefixes consistently', () => {
    expect(normalizeEmailSubject('Re: Fwd: Re: AI Automation Audit')).toBe('ai automation audit');
    expect(normalizeEmailSubject('  (no subject)  ')).toBe('');
    expect(buildResendThreadKey('Alice <ALICE@acme.com>', 'AI Automation Audit')).toBe(
      buildResendThreadKey('alice@acme.com', 'Re: AI Automation Audit'),
    );
  });

  test('extractMessageIdTokens splits bracketed Message-ID headers cleanly', () => {
    expect(extractMessageIdTokens('<abc@resend.dev> <def@mail.gmail.com>')).toEqual([
      '<abc@resend.dev>',
      '<def@mail.gmail.com>',
    ]);
  });

  test('Tier 1 matches by exact gmail_thread_id', () => {
    const t = makeThread({ id: 7, gmail_thread_id: 'thr_gm_99' });
    const hit = matchInboundToExistingThread(
      {
        threadId: 'thr_gm_99',
        fromEmail: 'someone-else@domain.com',
        subject: 'Different subject',
      },
      [t],
      [],
    );
    expect(hit).toEqual({ thread: t, matchTier: 'gmail_thread_id' });
  });

  test('Tier 2 matches Gmail reply back to Resend outbound message via In-Reply-To / References', () => {
    const t = makeThread({ id: 3, gmail_thread_id: null });
    const m = makeMessage({ thread_id: 3, provider: 'resend', provider_message_id: 're_msg_99887766' });
    const hit = matchInboundToExistingThread(
      {
        threadId: 'thr_gm_new',
        fromEmail: 'alice+personal@acme.com',
        subject: 'Custom reply subject',
        inReplyToHeader: '<re_msg_99887766@us-east-1.amazonses.com>',
      },
      [t],
      [m],
    );
    expect(hit).toEqual({ thread: t, matchTier: 'header_id' });
  });

  test('Tier 3 falls back to contact_email + normalized_subject when headers differ', () => {
    const t = makeThread({ id: 5, gmail_thread_id: null, contact_email: 'alice@acme.com' });
    const hit = matchInboundToExistingThread(
      {
        threadId: 'thr_gm_2',
        fromEmail: 'Alice <alice@acme.com>',
        subject: 'Re: AI Automation Audit',
      },
      [t],
      [],
    );
    expect(hit).toEqual({ thread: t, matchTier: 'contact_subject' });
  });
});

describe('mergeThreadMessages & delivery status display', () => {
  test('merges Resend outbound + Gmail reply chronologically while deduplicating matching messages', () => {
    const ledger = [
      makeMessage({
        sent_at: '2026-12-03T15:00:00.000Z',
        body_text: 'Hi Alice, quick check on the proposal we sent over.',
        provider: 'resend',
        delivery_status: 'opened',
      }),
    ];
    const gmail = [
      {
        from: 'me' as const,
        author: 'You',
        text: 'Hi Alice, quick check on the proposal we sent over.',
        ts: '2026-12-03T15:00:25.000Z',
      },
      {
        from: 'them' as const,
        author: 'Alice Chen',
        text: 'Thanks Lincoln, let us meet Thursday at 2pm.',
        ts: '2026-12-03T16:15:00.000Z',
      },
    ];

    const merged = mergeThreadMessages(ledger, gmail);
    expect(merged).toHaveLength(2);
    expect(merged[0].from).toBe('me');
    expect(merged[0].provider).toBe('resend');
    expect(merged[0].deliveryStatus).toBe('opened');
    expect(merged[1].from).toBe('them');
    expect(merged[1].text).toContain('Thursday at 2pm');
  });

  test('formatDeliveryStatus renders calm human labels for outbound emails only', () => {
    expect(formatDeliveryStatus({ from: 'me', provider: 'resend', deliveryStatus: 'sent' })).toBe('Sent via Resend');
    expect(formatDeliveryStatus({ from: 'me', provider: 'resend', deliveryStatus: 'opened' })).toBe('Opened');
    expect(formatDeliveryStatus({ from: 'me', provider: 'resend', deliveryStatus: 'bounced' })).toBe('Bounced');
    expect(formatDeliveryStatus({ from: 'them', provider: 'gmail', deliveryStatus: 'received' })).toBeNull();
  });
});

describe('triageOf with outbound Resend state', () => {
  test('marks unread-0 outbound thread as Waiting on them with clear reason', () => {
    const res = triageOf(
      {
        source: 'email',
        title: 'Alice Chen — alice@acme.com',
        preview: 'AI Automation Audit',
        ts: '2026-12-03T17:00:00.000Z',
        unread: 0,
        lastDirection: 'outbound',
        deliveryStatus: 'opened',
        lead: { id: 'lead-1', name: 'Alice Chen', status: 'new' },
      },
      NOW,
    );
    expect(res.triage).toBe('waiting');
    expect(res.reasons).toContain('You sent the last email');
  });

  test('flags bounced outbound email under Needs reply', () => {
    const res = triageOf(
      {
        source: 'email',
        title: 'Alice Chen — alice@acme.com',
        preview: 'AI Automation Audit',
        ts: '2026-12-03T17:00:00.000Z',
        unread: 0,
        lastDirection: 'outbound',
        deliveryStatus: 'bounced',
      },
      NOW,
    );
    expect(res.triage).toBe('reply');
    expect(res.reasons).toContain('Email bounced — check address');
  });
});

describe('verifyResendWebhookSignature (Svix)', () => {
  const secret = 'whsec_dGVzdC1yZXNlbmQtd2ViaG9vay1zZWNyZXQta2V5';
  const rawBody = JSON.stringify({ type: 'email.opened', data: { email_id: 're_123' } });

  test('accepts valid Svix HMAC-SHA256 signature within tolerance window', async () => {
    const svixId = 'msg_abc123';
    const svixTimestamp = '1764780000';
    const svixSignature = await signSvix({ secret, svixId, svixTimestamp, rawBody });

    const ok = await verifyResendWebhookSignature({
      secret,
      svixId,
      svixTimestamp,
      svixSignature: `v1,invalid_old ${svixSignature}`,
      rawBody,
      nowSeconds: 1764780040,
    });
    expect(ok).toBe(true);
  });

  test('rejects tampered payload or expired timestamp', async () => {
    const svixId = 'msg_abc123';
    const svixTimestamp = '1764780000';
    const svixSignature = await signSvix({ secret, svixId, svixTimestamp, rawBody });

    expect(
      await verifyResendWebhookSignature({
        secret,
        svixId,
        svixTimestamp,
        svixSignature,
        rawBody: rawBody.replace('re_123', 're_evil'),
        nowSeconds: 1764780040,
      }),
    ).toBe(false);

    expect(
      await verifyResendWebhookSignature({
        secret,
        svixId,
        svixTimestamp,
        svixSignature,
        rawBody,
        nowSeconds: 1764780999,
      }),
    ).toBe(false);
  });
});
