import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const STATUS_RANK: Record<string, number> = {
  sent: 1,
  delivered: 2,
  opened: 3,
  clicked: 4,
  bounced: 5,
  complained: 6,
};

function decodeBase64(base64Str: string): Uint8Array {
  const binString = atob(base64Str);
  const bytes = new Uint8Array(binString.length);
  for (let i = 0; i < binString.length; i++) {
    bytes[i] = binString.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyResendSignature(req: Request, secret: string, rawBody: string): Promise<boolean> {
  const svixId = req.headers.get('svix-id')?.trim() ?? '';
  const svixTimestamp = req.headers.get('svix-timestamp')?.trim() ?? '';
  const svixSignature = req.headers.get('svix-signature')?.trim() ?? '';
  if (!svixId || !svixTimestamp || !svixSignature) return false;

  const tsNum = Number.parseInt(svixTimestamp, 10);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) return false;

  const cleanSecret = secret.trim().replace(/^whsec_/, '');
  let keyBytes: Uint8Array;
  try {
    keyBytes = decodeBase64(cleanSecret);
  } catch {
    return false;
  }

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false,
    ['sign'],
  );
  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    new TextEncoder().encode(signedContent),
  );
  const expected = encodeBase64(signatureBuffer);

  for (const part of svixSignature.split(/\s+/).filter(Boolean)) {
    const idx = part.indexOf(',');
    if (idx === -1) continue;
    const version = part.slice(0, idx);
    const val = part.slice(idx + 1);
    if (version === 'v1' && constantTimeEqual(val, expected)) {
      return true;
    }
  }
  return false;
}

function normalizeSubject(subject: string): string {
  let s = subject.replace(/[\r\n]+/g, ' ').trim();
  const prefixRe = /^(?:re|fwd?|aw|sv)\s*:\s*/i;
  let prev = '';
  while (s !== prev) {
    prev = s;
    s = s.replace(prefixRe, '').trim();
  }
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function parseAddress(raw: string): { name: string; email: string } {
  const trimmed = raw.trim();
  const angle = trimmed.match(/^(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/);
  if (angle) {
    return {
      name: angle[1].trim().replace(/^["']|["']$/g, ''),
      email: angle[2].trim().toLowerCase(),
    };
  }
  const plain = trimmed.match(/([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i);
  if (plain) return { name: '', email: plain[1].trim().toLowerCase() };
  return { name: trimmed, email: '' };
}

async function sbRest<T>(
  supabaseUrl: string,
  serviceKey: string,
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T | null> {
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    const err = await res.text().catch(() => String(res.status));
    throw new Error(`Supabase REST ${res.status}: ${err.slice(0, 200)}`);
  }
  const txt = await res.text().catch(() => '');
  return txt ? (JSON.parse(txt) as T) : null;
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const webhookSecret = Deno.env.get('RESEND_WEBHOOK_SECRET')?.trim() ?? '';
  if (!webhookSecret) {
    return new Response(
      JSON.stringify({ ok: false, error: 'RESEND_WEBHOOK_SECRET is not configured' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const rawBody = await req.text();
  const valid = await verifyResendSignature(req, webhookSecret, rawBody);
  if (!valid) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid webhook signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').trim().replace(/\/$/, '');
  const serviceKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Supabase runtime credentials missing' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let event: {
    type?: string;
    created_at?: string;
    data?: Record<string, unknown>;
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const eventType = String(event.type ?? '');
  const createdAt = typeof event.created_at === 'string' ? event.created_at : new Date().toISOString();
  const data = event.data ?? {};

  try {
    if (eventType === 'email.received') {
      const emailId = String(data.email_id ?? '').trim();
      const fromRaw = String(data.from ?? '');
      const parsedFrom = parseAddress(fromRaw);
      const subject = String(data.subject ?? '(no subject)');
      const messageId = typeof data.message_id === 'string' ? data.message_id.trim() : null;
      const toList = Array.isArray(data.to) ? data.to.map(String) : [];
      const toEmail = toList[0] ?? 'lincoln@tedoraltd.com';

      let bodyText = '';
      let bodyHtml: string | null = null;
      let inReplyTo: string | null = null;

      const resendApiKey = Deno.env.get('RESEND_API_KEY')?.trim();
      if (resendApiKey && emailId) {
        const recRes = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
          headers: { Authorization: `Bearer ${resendApiKey}` },
        }).catch(() => null);
        if (recRes?.ok) {
          const rec = (await recRes.json().catch(() => ({}))) as {
            text?: string;
            html?: string;
            headers?: Record<string, string>;
          };
          bodyText = rec.text ?? '';
          bodyHtml = rec.html ?? null;
          const hdrs = rec.headers ?? {};
          inReplyTo = hdrs['in-reply-to'] ?? hdrs['In-Reply-To'] ?? null;
        }
      }

      if (parsedFrom.email) {
        const normSubj = normalizeSubject(subject);
        let threadRows = await sbRest<Array<{ id: number; message_count: number }>>(
          supabaseUrl,
          serviceKey,
          `email_threads?contact_email=eq.${encodeURIComponent(parsedFrom.email)}&normalized_subject=eq.${encodeURIComponent(normSubj)}&order=last_message_at.desc&limit=1`,
        );

        let threadId = threadRows?.[0]?.id;
        let msgCount = threadRows?.[0]?.message_count ?? 0;

        if (!threadId) {
          const created = await sbRest<Array<{ id: number }>>(supabaseUrl, serviceKey, 'email_threads', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: {
              thread_key: `resend-in:${emailId || Date.now()}`,
              contact_email: parsedFrom.email,
              contact_name: parsedFrom.name || null,
              subject,
              normalized_subject: normSubj,
              status: 'replied',
              last_direction: 'inbound',
              last_delivery_status: 'received',
              last_message_preview: (bodyText || subject).slice(0, 220),
              last_message_at: createdAt,
              unread_count: 1,
              message_count: 1,
              updated_at: createdAt,
            },
          });
          threadId = created?.[0]?.id;
        } else {
          await sbRest(supabaseUrl, serviceKey, `email_threads?id=eq.${threadId}`, {
            method: 'PATCH',
            body: {
              status: 'replied',
              last_direction: 'inbound',
              last_delivery_status: 'received',
              last_message_preview: (bodyText || subject).slice(0, 220),
              last_message_at: createdAt,
              unread_count: 1,
              message_count: msgCount + 1,
              updated_at: createdAt,
            },
          });
        }

        if (threadId) {
          await sbRest(supabaseUrl, serviceKey, 'email_messages?on_conflict=provider,provider_message_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: {
              thread_id: threadId,
              direction: 'inbound',
              provider: 'resend',
              provider_message_id: emailId || `resend-in-${Date.now()}`,
              rfc_message_id: messageId,
              in_reply_to: inReplyTo,
              from_email: parsedFrom.email,
              from_name: parsedFrom.name || null,
              to_email: toEmail,
              reply_to: parsedFrom.email,
              subject,
              body_text: bodyText,
              body_html: bodyHtml,
              delivery_status: 'received',
              sent_at: createdAt,
              raw_events: [{ type: eventType, created_at: createdAt }],
            },
          });
        }
      }

      return new Response(JSON.stringify({ ok: true, handled: eventType }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const deliveryStatusMap: Record<string, string> = {
      'email.sent': 'sent',
      'email.delivered': 'delivered',
      'email.opened': 'opened',
      'email.clicked': 'clicked',
      'email.bounced': 'bounced',
      'email.complained': 'complained',
    };

    const nextStatus = deliveryStatusMap[eventType];
    const providerMessageId = String(data.email_id ?? '').trim();

    if (!nextStatus || !providerMessageId) {
      return new Response(JSON.stringify({ ok: true, ignored: eventType || 'unknown' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const existingMsgs = await sbRest<
      Array<{
        id: number;
        thread_id: number;
        delivery_status: string;
        rfc_message_id: string | null;
        raw_events: unknown[] | null;
      }>
    >(
      supabaseUrl,
      serviceKey,
      `email_messages?provider=eq.resend&provider_message_id=eq.${encodeURIComponent(providerMessageId)}&limit=1`,
    );

    const msg = existingMsgs?.[0];
    if (!msg) {
      return new Response(
        JSON.stringify({ ok: true, handled: eventType, matched: false }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const currentRank = STATUS_RANK[msg.delivery_status] ?? 0;
    const nextRank = STATUS_RANK[nextStatus] ?? 0;
    const effectiveStatus = nextRank >= currentRank ? nextStatus : msg.delivery_status;

    const events = Array.isArray(msg.raw_events) ? msg.raw_events.slice(-19) : [];
    events.push({ type: eventType, created_at: createdAt });

    const bounceObj = (data.bounce as { message?: string } | undefined) ?? undefined;
    const bounceReason = bounceObj?.message ? String(bounceObj.message).slice(0, 500) : undefined;
    const rfcFromEvent = typeof data.message_id === 'string' && data.message_id.trim()
      ? data.message_id.trim()
      : undefined;

    await sbRest(supabaseUrl, serviceKey, `email_messages?id=eq.${msg.id}`, {
      method: 'PATCH',
      body: {
        delivery_status: effectiveStatus,
        ...(rfcFromEvent && !msg.rfc_message_id ? { rfc_message_id: rfcFromEvent } : {}),
        ...(nextStatus === 'delivered' ? { delivered_at: createdAt } : {}),
        ...(nextStatus === 'opened' ? { opened_at: createdAt } : {}),
        ...(nextStatus === 'clicked' ? { clicked_at: createdAt } : {}),
        ...(nextStatus === 'bounced' || nextStatus === 'complained'
          ? { bounced_at: createdAt, ...(bounceReason ? { bounce_reason: bounceReason } : {}) }
          : {}),
        raw_events: events,
      },
    });

    const threadPatch: Record<string, unknown> = {
      last_delivery_status: effectiveStatus,
      updated_at: new Date().toISOString(),
    };
    if (nextStatus === 'bounced' || nextStatus === 'complained') {
      threadPatch.status = 'bounced';
    }
    await sbRest(supabaseUrl, serviceKey, `email_threads?id=eq.${msg.thread_id}`, {
      method: 'PATCH',
      body: threadPatch,
    });

    return new Response(
      JSON.stringify({ ok: true, handled: eventType, status: effectiveStatus, matched: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
