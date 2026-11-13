import { afterEach, describe, expect, test, vi } from 'vitest';
import { sendMagicLink } from '@/lib/auth-supabase';

describe('sendMagicLink', () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousAnonKey = process.env.SUPABASE_ANON_KEY;
  const previousFetch = globalThis.fetch;

  afterEach(() => {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousAnonKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = previousAnonKey;
    globalThis.fetch = previousFetch;
    vi.restoreAllMocks();
  });

  test('sends the callback as Supabase Auth redirect_to query parameter', async () => {
    process.env.SUPABASE_URL = 'https://project.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'test-anon-key';
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await sendMagicLink('operator@example.com', 'https://admin.example.com/auth/callback');

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const url = new URL(requestUrl);
    expect(url.pathname).toBe('/auth/v1/otp');
    expect(url.searchParams.get('redirect_to')).toBe('https://admin.example.com/auth/callback');
    expect(JSON.parse(String(requestInit.body))).toEqual({ email: 'operator@example.com', gotrue_meta_security: {} });
  });
});
