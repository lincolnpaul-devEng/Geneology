import type { ConnectorStatus } from '@/lib/connectors/types';
import { refreshSettingsCache, resolveCred } from '@/lib/creds';
import { isFilming } from '@/lib/demo-mode';
import { TTL, swr } from '@/lib/swr';
import { resilientFetch } from '@/lib/net/resilient-fetch';

export type SendViaResendParams = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  fromName?: string;
  inReplyTo?: string;
  references?: string;
};

export type SendViaResendResult = {
  ok: boolean;
  mode?: 'resend';
  messageId?: string;
  from?: string;
  error?: string;
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Build a clean, minimal HTML email from plain text without raw HTML injection. */
export function buildProfessionalEmailHtml(text: string, brandName = 'Tedora Limited'): string {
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

  return [
    `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#111827;">`,
    paragraphs,
    `<div style="margin-top:28px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;">${escapeHtml(brandName)}</div>`,
    `</div>`,
  ].join('');
}

function resolveOption(
  name: string,
  env?: Record<string, string | undefined>,
): string | undefined {
  if (env !== undefined) {
    const val = env[name]?.trim();
    return val || undefined;
  }
  return resolveCred(name, [])?.trim() || undefined;
}

/**
 * Send a professional outbound email through Resend:
 * 1. Direct `RESEND_API_KEY` when set in `.env.local` / `process.env` / `founderos.settings`
 * 2. Connected Supabase `send-email` Edge Function (backed by Supabase Vault `RESEND_API_KEY`)
 */
export async function sendViaResend(
  params: SendViaResendParams,
  env?: Record<string, string | undefined>,
): Promise<SendViaResendResult> {
  const to = params.to.trim();
  const subject = params.subject.trim() || '(no subject)';
  const text = params.text;
  if (!to || !text.trim()) {
    return { ok: false, error: 'Recipient and body are required' };
  }

  if (env === undefined && !resolveCred('RESEND_API_KEY', [])) {
    await refreshSettingsCache().catch(() => {});
  }

  const fromEmail = resolveOption('RESEND_FROM_EMAIL', env) || 'lincoln@tedoraltd.com';
  const defaultFromName = resolveOption('RESEND_FROM_NAME', env) || 'Tedora Limited';
  const fromName = params.fromName?.trim() || defaultFromName;
  const replyTo = params.replyTo?.trim() || fromEmail;
  const html = params.html?.trim() || buildProfessionalEmailHtml(text, fromName);

  const directKey = resolveOption('RESEND_API_KEY', env);
  if (directKey) {
    const headers: Record<string, string> = {};
    if (params.inReplyTo?.trim()) headers['In-Reply-To'] = params.inReplyTo.trim();
    if (params.references?.trim() || params.inReplyTo?.trim()) {
      headers['References'] = params.references?.trim() || params.inReplyTo!.trim();
    }

    try {
      const from = `${fromName} <${fromEmail}>`;
      const res = await resilientFetch(
        'https://api.resend.com/emails',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${directKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [to],
            reply_to: replyTo,
            subject,
            text,
            html,
            ...(Object.keys(headers).length > 0 ? { headers } : {}),
          }),
        },
        {
          provider: 'resend',
          operation: 'email.send',
          retryOnPost: false,
          maxRetries: 0,
          baseTimeoutMs: 15_000,
        },
      );
      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; error?: string };
      if (!res.ok) {
        return { ok: false, error: data.message || data.error || `Resend returned ${res.status}` };
      }
      return { ok: true, mode: 'resend', messageId: data.id ?? 'sent', from };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  const supabaseUrl =
    resolveOption('SUPABASE_URL', env) || resolveOption('NEXT_PUBLIC_SUPABASE_URL', env);
  const serviceKey = resolveOption('SUPABASE_SERVICE_ROLE_KEY', env);

  if (supabaseUrl && serviceKey) {
    try {
      const res = await resilientFetch(
        `${supabaseUrl.replace(/\/$/, '')}/functions/v1/send-email`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to,
            subject,
            text,
            html,
            replyTo,
            fromName,
            inReplyTo: params.inReplyTo,
            references: params.references,
          }),
        },
        {
          provider: 'resend',
          operation: 'email.edge_send',
          retryOnPost: false,
          maxRetries: 0,
          baseTimeoutMs: 15_000,
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        from?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || `Resend edge function returned ${res.status}` };
      }
      return { ok: true, mode: 'resend', messageId: data.id ?? 'sent', from: data.from };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  return { ok: false, error: 'Resend is not configured' };
}

export async function resendStatus(env?: Record<string, string | undefined>): Promise<ConnectorStatus> {
  const base = { id: 'resend', name: 'Resend', kind: 'email' } as const;
  if (isFilming()) {
    return {
      ...base,
      state: 'connected',
      detail: 'Resend (lincoln@tedoraltd.com) · professional outbound email active',
    };
  }

  if (env === undefined && !resolveCred('RESEND_API_KEY', [])) {
    await refreshSettingsCache().catch(() => {});
  }

  const fromEmail = resolveOption('RESEND_FROM_EMAIL', env) || 'lincoln@tedoraltd.com';
  const directKey = resolveOption('RESEND_API_KEY', env);
  if (directKey) {
    return {
      ...base,
      state: 'connected',
      detail: `Resend (${fromEmail}) · professional outbound email active`,
    };
  }

  const supabaseUrl =
    resolveOption('SUPABASE_URL', env) || resolveOption('NEXT_PUBLIC_SUPABASE_URL', env);
  const serviceKey = resolveOption('SUPABASE_SERVICE_ROLE_KEY', env);

  if (supabaseUrl && serviceKey) {
    const check = async (): Promise<ConnectorStatus> => {
      try {
        const res = await fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/send-email`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ action: 'status' }),
          signal: AbortSignal.timeout(8_000),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          configured?: boolean;
          fromEmail?: string;
          error?: string;
        };
        if (res.ok && data.ok && data.configured) {
          return {
            ...base,
            state: 'connected',
            detail: `Resend (${data.fromEmail || fromEmail}) · connected via Supabase`,
          };
        }
        return {
          ...base,
          state: 'not_configured',
          detail: data.error || 'Add RESEND_API_KEY in Connections or Supabase Edge Secrets.',
        };
      } catch (err) {
        return {
          ...base,
          state: 'error',
          detail: err instanceof Error ? err.message : String(err),
        };
      }
    };

    if (env !== undefined) return check();
    return swr('connector:resend:supabase', TTL.connector, check);
  }

  return {
    ...base,
    state: 'not_configured',
    detail: 'Set RESEND_API_KEY (or connect Supabase Edge send-email) for professional outbound email.',
  };
}
