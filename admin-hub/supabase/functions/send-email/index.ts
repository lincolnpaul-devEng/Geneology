import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildHtmlBody(text: string, senderTitle: string): string {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#1f2937;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`,
    )
    .join('');

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#111827;">
      ${paragraphs}
      <div style="margin-top:28px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;">
        ${escapeHtml(senderTitle)}
      </div>
    </div>
  `.trim();
}

function isServiceRoleToken(token: string, expectedServiceKey: string | undefined): boolean {
  if (!token) return false;
  if (expectedServiceKey && token === expectedServiceKey) return true;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { role?: string; iss?: string };
    return payload.iss === 'supabase' && payload.role === 'service_role';
  } catch {
    return false;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  const authHeader = req.headers.get('authorization')?.trim() ?? '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';

  if (!isServiceRoleToken(bearer, serviceKey)) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const resendApiKey = Deno.env.get('RESEND_API_KEY')?.trim() ?? '';
  const defaultFromEmail = Deno.env.get('RESEND_FROM_EMAIL')?.trim() || 'lincoln@tedoraltd.com';
  const defaultFromName = Deno.env.get('RESEND_FROM_NAME')?.trim() || 'Tedora Limited';

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (payload.action === 'status') {
    return new Response(
      JSON.stringify({
        ok: true,
        configured: Boolean(resendApiKey),
        fromEmail: defaultFromEmail,
        fromName: defaultFromName,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  if (!resendApiKey) {
    return new Response(JSON.stringify({ ok: false, error: 'RESEND_API_KEY secret is not configured' }), {
      status: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const to = typeof payload.to === 'string' ? payload.to.trim() : '';
  const subject = typeof payload.subject === 'string' ? payload.subject.trim() : '';
  const text = typeof payload.text === 'string' ? payload.text : '';
  const htmlOverride = typeof payload.html === 'string' && payload.html.trim() ? payload.html : undefined;
  const replyTo = typeof payload.replyTo === 'string' && payload.replyTo.trim() ? payload.replyTo.trim() : defaultFromEmail;
  const fromName = typeof payload.fromName === 'string' && payload.fromName.trim() ? payload.fromName.trim() : defaultFromName;
  const inReplyTo = typeof payload.inReplyTo === 'string' && payload.inReplyTo.trim() ? payload.inReplyTo.trim() : undefined;
  const references = typeof payload.references === 'string' && payload.references.trim() ? payload.references.trim() : undefined;

  if (!to || !subject || !text.trim()) {
    return new Response(JSON.stringify({ ok: false, error: 'to, subject, and text are required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const from = `${fromName} <${defaultFromEmail}>`;
  const headers: Record<string, string> = {};
  if (inReplyTo) headers['In-Reply-To'] = inReplyTo;
  if (references || inReplyTo) headers['References'] = references || inReplyTo!;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: replyTo,
      subject,
      text,
      html: htmlOverride ?? buildHtmlBody(text, fromName),
      ...(Object.keys(headers).length > 0 ? { headers } : {}),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; error?: string };
  if (!res.ok) {
    return new Response(
      JSON.stringify({ ok: false, error: data.message || data.error || `Resend returned ${res.status}` }),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  return new Response(JSON.stringify({ ok: true, id: data.id ?? null, from }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
