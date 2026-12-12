import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mapGoogleApiEvents } from '@/lib/connectors/calendly';

describe('mapGoogleApiEvents', () => {
  it('maps timed and all-day events, drops cancelled', () => {
    const ev = mapGoogleApiEvents([
      { id: 'a', summary: 'Call', start: { dateTime: '2026-12-14T09:00:00Z' }, end: { dateTime: '2026-12-14T10:00:00Z' }, hangoutLink: 'https://meet.google.com/x' },
      { id: 'b', summary: 'Holiday', start: { date: '2026-12-15' } },
      { id: 'c', status: 'cancelled', start: { dateTime: '2026-12-16T09:00:00Z' } },
    ]);
    expect(ev.map((e) => e.title)).toEqual(['Call', 'Holiday']);
    expect(ev[0].joinUrl).toContain('meet.google.com');
    expect(ev[1].allDay).toBe(true);
  });
});

describe('composio calendars use the board lookup', () => {
  beforeEach(() => { vi.resetModules(); delete process.env.CALENDLY_API_KEY; });
  it('finds a Calendly account via composioConnectedSlugs', async () => {
    vi.doMock('@/lib/composio-accounts', () => ({ composioConnectedSlugs: async () => new Map([['calendly', { id: 'ca_1', toolkitSlug: 'calendly', status: 'ACTIVE' }]]) }));
    const calls: string[] = [];
    vi.doMock('@/lib/composio', () => ({
      getComposio: () => null,
      composioProxyCall: async (a: { endpoint: string }) => {
        calls.push(a.endpoint);
        if (a.endpoint === '/users/me') return { data: { resource: { uri: 'u' } } };
        return { data: { collection: [{ uri: 'x/1', name: 'Demo', status: 'active', start_time: '2026-12-14T09:00:00Z' }] } };
      },
    }));
    const m = await import('@/lib/connectors/calendly');
    const r = await m.externalCalendars({ now: new Date('2026-12-13T00:00:00Z') });
    expect(r.state).toBe('connected');
    expect(calls).toContain('/users/me');
  });
  it('reports not_configured when nothing is connected', async () => {
    vi.doMock('@/lib/composio-accounts', () => ({ composioConnectedSlugs: async () => new Map() }));
    vi.doMock('@/lib/composio', () => ({ composioProxyCall: async () => ({}), getComposio: () => null }));
    const m = await import('@/lib/connectors/calendly');
    const r = await m.externalCalendars(); expect(r).toEqual({ state: 'not_configured' });
  });
});
