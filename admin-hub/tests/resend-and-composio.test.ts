import { afterEach, describe, expect, test, vi } from 'vitest';
import { sendEmailDirect } from '@/lib/connectors/email';
import { buildProfessionalEmailHtml, sendViaResend } from '@/lib/connectors/resend';
import { composioToolkitFor } from '@/lib/composio-shared';
import type { ComposioAccountInfo } from '@/lib/composio-accounts';
import { connectionCatalog } from '@/lib/integrations-catalog';
import {
  deleteSetting,
  getAllSettings,
  getSettingsWithPrefix,
  setSetting,
} from '@/lib/settings-store';
import type { ConnectorStatus } from '@/lib/connectors/types';

const prevDatabaseUrl = process.env.DATABASE_URL;
const prevSupabaseUrl = process.env.SUPABASE_URL;
const prevServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

afterEach(() => {
  if (prevDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = prevDatabaseUrl;
  if (prevSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = prevSupabaseUrl;
  if (prevServiceRoleKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = prevServiceRoleKey;
  vi.restoreAllMocks();
});

describe('Resend connector & primary outbound routing', () => {
  test('buildProfessionalEmailHtml escapes HTML entities and wraps paragraphs cleanly', () => {
    const html = buildProfessionalEmailHtml('Hello <Team>\n\nNext steps: click & confirm.', 'Tedora Limited');
    expect(html).toContain('Hello &lt;Team&gt;');
    expect(html).toContain('Next steps: click &amp; confirm.');
    expect(html).toContain('Tedora Limited');
    expect(html).not.toContain('<Team>');
  });

  test('sendViaResend sends directly via api.resend.com when RESEND_API_KEY is present', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 're_direct_123' }), { status: 200 }),
    );

    const res = await sendViaResend(
      {
        to: 'dara@northwind.example',
        subject: 'Re: Proposal',
        text: 'Looking forward to Thursday.',
        inReplyTo: '<msg-42@northwind.example>',
      },
      {
        RESEND_API_KEY: 're_test_key',
        RESEND_FROM_EMAIL: 'contact@tedoraltd.com',
        RESEND_FROM_NAME: 'Tedora',
      },
    );

    expect(res).toEqual({
      ok: true,
      mode: 'resend',
      messageId: 're_direct_123',
      from: 'Tedora <contact@tedoraltd.com>',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    expect(body.from).toBe('Tedora <contact@tedoraltd.com>');
    expect(body.headers).toEqual({
      'In-Reply-To': '<msg-42@northwind.example>',
      References: '<msg-42@northwind.example>',
    });
  });

  test('sendViaResend routes through Supabase send-email edge function when only SUPABASE_URL + service key exist', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, id: 're_edge_456', from: 'Velo <contact@tedoraltd.com>' }), {
        status: 200,
      }),
    );

    const res = await sendViaResend(
      {
        to: 'ops@kestrel.example',
        subject: 'Discovery Recap',
        text: 'Summary attached below.',
      },
      {
        SUPABASE_URL: 'https://demo.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'sb-service-role-test',
      },
    );

    expect(res).toEqual({
      ok: true,
      mode: 'resend',
      messageId: 're_edge_456',
      from: 'Velo <contact@tedoraltd.com>',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://demo.supabase.co/functions/v1/send-email');
  });

  test('sendEmailDirect prefers Resend first and falls back cleanly when unconfigured', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 're_primary_789' }), { status: 200 }),
    );

    const sent = await sendEmailDirect(
      {
        to: 'dara@northwind.example',
        subject: 'Intro',
        body: 'Hello from Resend.',
      },
      {
        RESEND_API_KEY: 're_test_key',
        RESEND_FROM_EMAIL: 'contact@tedoraltd.com',
      },
    );
    expect(sent).toEqual({ ok: true, mode: 'resend', messageId: 're_primary_789' });

    const missing = await sendEmailDirect(
      {
        to: 'dara@northwind.example',
        subject: 'Intro',
        body: 'Should fail honestly.',
      },
      {},
    );
    expect(missing.ok).toBe(false);
  });
});

describe('Composio slug mapping & catalog persistence', () => {
  test('composioToolkitFor maps googlecalendar cleanly', () => {
    expect(composioToolkitFor('googlecalendar')).toBe('googlecalendar');
    expect(composioToolkitFor('calendly')).toBe('calendly');
    expect(composioToolkitFor('figma')).toBe('figma');
    expect(composioToolkitFor('gmail')).toBe('gmail');
  });

  test('connectionCatalog marks Resend and Composio-backed accounts as connected', () => {
    const statuses: ConnectorStatus[] = [
      { id: 'resend', name: 'Resend', kind: 'email', state: 'connected', detail: 'contact@tedoraltd.com' },
    ];
    const composioAccounts = new Map<string, ComposioAccountInfo>([
      ['gmail', { id: 'ca_gmail', toolkitSlug: 'gmail', status: 'ACTIVE' }],
      ['calendly', { id: 'ca_cal', toolkitSlug: 'calendly', status: 'ACTIVE' }],
      ['figma', { id: 'ca_fig', toolkitSlug: 'figma', status: 'ACTIVE' }],
      ['googlecalendar', { id: 'ca_gcal', toolkitSlug: 'googlecalendar', status: 'ACTIVE' }],
    ]);

    const entries = connectionCatalog(statuses, {}, composioAccounts);
    const bySlug = new Map(entries.map((e) => [e.slug, e]));

    expect(bySlug.get('resend')?.connected).toBe(true);
    expect(bySlug.get('gmail')?.connected).toBe(true);
    expect(bySlug.get('calendly')?.connected).toBe(true);
    expect(bySlug.get('figma')?.connected).toBe(true);
    expect(bySlug.get('googlecalendar')?.connected).toBe(true);
    expect(bySlug.get('googlecalendar')?.composioAccount?.id).toBe('ca_gcal');
  });
});

describe('settings-store REST RPC fallback when DATABASE_URL is absent', () => {
  test('reads, writes, lists by prefix, and deletes via Supabase RPC endpoints', async () => {
    delete process.env.DATABASE_URL;
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb-service-test';

    const store = new Map<string, string>();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const fn = String(url).split('/').pop();
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, string | null>;
      if (fn === 'founderos_set_setting') {
        store.set(String(body.p_key), String(body.p_value));
        return new Response(JSON.stringify(true), { status: 200 });
      }
      if (fn === 'founderos_get_settings') {
        const prefix = body.p_prefix;
        const rows = [...store.entries()]
          .filter(([k]) => !prefix || k.startsWith(prefix))
          .map(([key, value]) => ({ key, value }));
        return new Response(JSON.stringify(rows), { status: 200 });
      }
      if (fn === 'founderos_delete_setting') {
        store.delete(String(body.p_key));
        return new Response(JSON.stringify(true), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    });

    expect(await setSetting('composio:gmail', '{"id":"ca_1","status":"ACTIVE"}')).toBe(true);
    expect(await setSetting('NOTION_API_KEY', 'ntn_test')).toBe(true);

    expect(await getAllSettings()).toEqual({
      'composio:gmail': '{"id":"ca_1","status":"ACTIVE"}',
      NOTION_API_KEY: 'ntn_test',
    });
    expect(await getSettingsWithPrefix('composio:')).toEqual({
      'composio:gmail': '{"id":"ca_1","status":"ACTIVE"}',
    });

    expect(await deleteSetting('composio:gmail')).toBe(true);
    expect(await getSettingsWithPrefix('composio:')).toEqual({});
    expect(fetchMock).toHaveBeenCalled();
  });
});
