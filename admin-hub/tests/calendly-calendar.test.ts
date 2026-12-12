import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { calendlyUpcoming, mapCalendlyEvents } from '@/lib/connectors/calendly';
import { calendarStatus, upcomingEvents } from '@/lib/connectors/gcal';

const raw = [
  { uri: 'https://api.calendly.com/scheduled_events/AAA', name: 'Intro call', status: 'active', start_time: '2026-12-14T09:00:00Z', end_time: '2026-12-14T09:30:00Z', location: { type: 'google_conference', join_url: 'https://meet.google.com/abc-defg-hij' } },
  { uri: 'https://api.calendly.com/scheduled_events/BBB', name: 'Cancelled', status: 'canceled', start_time: '2026-12-14T10:00:00Z' },
];

function mockCalendly(events = raw) {
  return vi.fn(async (url: string) => {
    const u = String(url);
    if (u.includes('/users/me')) return new Response(JSON.stringify({ resource: { uri: 'https://api.calendly.com/users/U1' } }), { status: 200 });
    if (u.includes('/scheduled_events')) return new Response(JSON.stringify({ collection: events }), { status: 200 });
    return new Response('{}', { status: 404 });
  });
}

const prev = process.env.CALENDLY_API_KEY;
beforeEach(() => {
  process.env.CALENDLY_API_KEY = 'test-token';
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (prev === undefined) delete process.env.CALENDLY_API_KEY;
  else process.env.CALENDLY_API_KEY = prev;
});

describe('Calendly as a calendar source', () => {
  test('maps booked events, drops cancelled ones, keeps the join link', () => {
    const ev = mapCalendlyEvents(raw);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ title: 'Intro call', account: 'Calendly', joinUrl: 'https://meet.google.com/abc-defg-hij', allDay: false });
  });

  test('reads the window through the API with the token', async () => {
    const f = mockCalendly();
    vi.stubGlobal('fetch', f);
    const res = await calendlyUpcoming({ days: 7, now: new Date('2026-12-12T08:00:00Z') });
    expect(res.state).toBe('connected');
    const url = String(f.mock.calls.find((c) => String(c[0]).includes('/scheduled_events'))![0]);
    expect(url).toContain('min_start_time=2026-12-12');
    expect(url).toContain('user=https%3A%2F%2Fapi.calendly.com%2Fusers%2FU1');
  });

  test('a rejected token says how to fix it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    const res = await calendlyUpcoming();
    expect(res).toMatchObject({ state: 'error' });
    expect((res as { error: string }).error).toMatch(/Reconnect Calendly|CALENDLY_API_KEY/);
  });

  test('with no token and no Composio account it is not configured', async () => {
    delete process.env.CALENDLY_API_KEY;
    expect((await calendlyUpcoming()).state).toBe('not_configured');
  });
});

describe('the Week and calendar status see Calendly', () => {
  test('no Google inboxes but Calendly connected -> status connected and events appear', async () => {
    vi.stubGlobal('fetch', mockCalendly());
    const status = await calendarStatus({});
    expect(status.state).toBe('connected');
    expect(status.detail).toMatch(/Calendly/);
    const events = await upcomingEvents({}, { days: 7, now: new Date('2026-12-12T08:00:00Z') });
    expect(events.map((e) => e.title)).toContain('Intro call');
  });

  test('nothing connected still says Not configured with a way forward', async () => {
    delete process.env.CALENDLY_API_KEY;
    const status = await calendarStatus({});
    expect(status.state).toBe('not_configured');
    expect(status.detail).toMatch(/Calendly/);
  });
});
