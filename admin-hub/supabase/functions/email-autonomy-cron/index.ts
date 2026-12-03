import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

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

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sbRest<T>(
  supabaseUrl: string,
  serviceKey: string,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T | null> {
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) return null;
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

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').trim().replace(/\/$/, '');
  const serviceKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
  const cronSecret = (Deno.env.get('EMAIL_CRON_SECRET') ?? '').trim();

  const headerSecret = req.headers.get('x-cron-secret')?.trim() ?? '';
  const authHeader = req.headers.get('authorization')?.trim() ?? '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';

  const secretOk = Boolean(cronSecret && headerSecret && constantTimeEqual(headerSecret, cronSecret));
  const serviceOk = isServiceRoleToken(bearer, serviceKey);

  if (!secretOk && !serviceOk) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const payload = (await req.json().catch(() => ({}))) as { job?: string };
  const job =
    payload.job === 'weekly_eval'
      ? 'weekly_eval'
      : payload.job === 'lead_finder_daily'
        ? 'lead_finder_daily'
        : 'tick';
  const nowIso = new Date().toISOString();

  // Direct DB hygiene inside Supabase even when the dashboard Next.js server isn't publicly reachable:
  // auto-pause any active sequences whose thread became replied, bounced, or do_not_contact.
  let autoPaused = 0;
  if (supabaseUrl && serviceKey) {
    if (job !== 'lead_finder_daily') {
      const activeSeqs =
        (await sbRest<Array<{ id: number; thread_id: number | null }>>(
          supabaseUrl,
          serviceKey,
          'email_sequences?select=id,thread_id&status=eq.active&thread_id=not.is.null&limit=100',
        )) ?? [];

      const threadIds = Array.from(new Set(activeSeqs.map((s) => s.thread_id).filter((id): id is number => Boolean(id))));
      if (threadIds.length > 0) {
        const threads =
          (await sbRest<Array<{ id: number; status: string; do_not_contact: boolean; reply_intent: string | null }>>(
            supabaseUrl,
            serviceKey,
            `email_threads?select=id,status,do_not_contact,reply_intent&id=in.(${threadIds.join(',')})`,
          )) ?? [];
        const blockedById = new Map(threads.map((t) => [t.id, t]));
        for (const seq of activeSeqs) {
          const thr = seq.thread_id ? blockedById.get(seq.thread_id) : undefined;
          if (thr && (thr.do_not_contact || thr.status === 'bounced' || thr.reply_intent === 'not_interested' || thr.reply_intent === 'unsubscribe')) {
            await sbRest(supabaseUrl, serviceKey, `email_sequences?id=eq.${seq.id}`, {
              method: 'PATCH',
              body: {
                status: thr.reply_intent === 'unsubscribe' ? 'unsubscribed' : 'paused',
                pause_reason: 'Auto-paused by pg_cron hygiene (do_not_contact / bounced / declined)',
                updated_at: nowIso,
              },
            });
            autoPaused++;
          }
        }
      }
    }

    const settingKey = job === 'lead_finder_daily' ? 'lead_finder:last_cron_tick' : 'autonomy:last_cron_tick';
    await fetch(`${supabaseUrl}/rest/v1/rpc/founderos_set_setting`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_key: settingKey, p_value: nowIso }),
    }).catch(() => null);
  }

  // Forward full tick / weekly evaluation / daily lead hunt to the Next.js server when APP_BASE_URL is configured.
  const appBase = (Deno.env.get('APP_BASE_URL') ?? '').trim().replace(/\/$/, '');
  let forwarded: { status: number; ok: boolean } | null = null;
  if (appBase && cronSecret) {
    const endpoint =
      job === 'weekly_eval'
        ? '/api/email/autonomy/evaluate'
        : job === 'lead_finder_daily'
          ? '/api/leads/autopilot/run'
          : '/api/email/autonomy/tick';
    const fwdRes = await fetch(`${appBase}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cron-secret': cronSecret,
      },
      body: JSON.stringify({ source: 'pg_cron', trigger: 'cron', job }),
    }).catch(() => null);
    if (fwdRes) {
      forwarded = { status: fwdRes.status, ok: fwdRes.ok };
    }
  }

  return new Response(
    JSON.stringify({ ok: true, job, autoPaused, forwarded, tickedAt: nowIso }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
});
