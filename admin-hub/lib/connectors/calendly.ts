import type { CalEvent } from '@/lib/connectors/gcal';
import { resolveCred } from '@/lib/creds';

/**
 * Calendly as a calendar source. The Week and the calendar status used to read
 * only Google CalDAV (INBOX_* Gmail app passwords), so a connected Calendly
 * never showed up. Two ways in, tried in this order:
 *   1. a personal access token (CALENDLY_API_KEY), called directly;
 *   2. the Calendly account connected through Composio on /integrations.
 * Read-only: scheduled (booked) events in a window.
 */

const API = 'https://api.calendly.com';
const COLOR = '#ffc53d';

export type CalendlyRaw = {
  uri?: string;
  name?: string;
  status?: string;
  start_time?: string;
  end_time?: string;
  location?: { type?: string; join_url?: string; location?: string } | null;
};

export function mapCalendlyEvents(rows: CalendlyRaw[]): CalEvent[] {
  const out: CalEvent[] = [];
  for (const r of rows) {
    if (!r.start_time || r.status === 'canceled') continue;
    out.push({
      id: `calendly:${(r.uri ?? r.start_time).split('/').pop()}`,
      account: 'Calendly',
      color: COLOR,
      title: r.name?.trim() || 'Calendly meeting',
      start: new Date(r.start_time).toISOString(),
      end: r.end_time ? new Date(r.end_time).toISOString() : null,
      allDay: false,
      location: r.location?.location?.trim() || null,
      joinUrl: r.location?.join_url?.trim() || null,
    });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

export function calendlyToken(): string | null {
  return (resolveCred('CALENDLY_API_KEY', ['CALENDLY_TOKEN']) || '').trim() || null;
}

type Getter = (path: string, query?: Record<string, string>) => Promise<unknown>;

type Source = { get: Getter; via: 'token' | 'composio' };

/**
 * A GET against the Calendly API, via the personal token or the Composio connection.
 * The Composio account comes from the same lookup the /integrations board uses
 * (composioConnectedSlugs), not a user-filtered search, so a connection the board shows as
 * connected is always found here.
 */
async function getter(): Promise<{ source: Source | null; error?: string }> {
  const token = calendlyToken();
  if (token) {
    return {
      source: {
        via: 'token',
        get: async (path, query) => {
          const qs = query ? `?${new URLSearchParams(query).toString()}` : '';
          const res = await fetch(`${API}${path}${qs}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) throw Object.assign(new Error(`Calendly returned ${res.status}`), { status: res.status });
          return res.json();
        },
      },
    };
  }
  const composio = await composioSource('calendly', 'calendly');
  return composio;
}

/** A proxy getter for a connected Composio toolkit (hub slug -> account id). */
export async function composioSource(hubSlug: string, toolkitSlug: string): Promise<{ source: Source | null; error?: string }> {
  try {
    const { composioConnectedSlugs } = await import('@/lib/composio-accounts');
    const { composioProxyCall } = await import('@/lib/composio');
    const accounts = await composioConnectedSlugs();
    const acc = accounts.get(hubSlug) ?? (hubSlug === 'googlecalendar' ? accounts.get('google-calendar') : undefined);
    if (!acc) return { source: null };
    return {
      source: {
        via: 'composio',
        get: async (path, query) => {
          const raw = await composioProxyCall({
            endpoint: path,
            method: 'GET',
            toolkitSlug,
            connectedAccountId: acc.id,
            parameters: Object.entries(query ?? {}).map(([name, value]) => ({ in: 'query' as const, name, value })),
          });
          return (raw as { data?: unknown })?.data ?? raw;
        },
      },
    };
  } catch (err) {
    return { source: null, error: `Could not look up your connected apps: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export type CalendlyResult =
  | { state: 'not_configured' }
  | { state: 'error'; error: string }
  | { state: 'connected'; via: 'token' | 'composio'; events: CalEvent[] };

/** Booked Calendly events in [now, now+days]. Never throws. */
export async function calendlyUpcoming(opts: { days?: number; now?: Date; limit?: number } = {}): Promise<CalendlyResult> {
  const { days = 7, now = new Date(), limit = 100 } = opts;
  const found = await getter();
  if (found.error) return { state: 'error', error: found.error };
  const g = found.source;
  if (!g) return { state: 'not_configured' };
  try {
    const me = (await g.get('/users/me')) as { resource?: { uri?: string } };
    const user = me?.resource?.uri;
    if (!user) return { state: 'error', error: 'Calendly did not return your user.' };
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const end = new Date(start.getTime() + days * 86_400_000);
    const data = (await g.get('/scheduled_events', {
      user,
      status: 'active',
      min_start_time: start.toISOString(),
      max_start_time: end.toISOString(),
      sort: 'start_time:asc',
      count: String(Math.min(100, limit)),
    })) as { collection?: CalendlyRaw[] };
    return { state: 'connected', via: g.via, events: mapCalendlyEvents(data.collection ?? []).slice(0, limit) };
  } catch (err) {
    const status = (err as { status?: number }).status;
    const msg =
      status === 401 || status === 403
        ? 'Calendly rejected the credential. Reconnect Calendly on /integrations or re-paste CALENDLY_API_KEY.'
        : `Calendly read failed: ${err instanceof Error ? err.message : String(err)}`;
    return { state: 'error', error: msg };
  }
}

type GcalRaw = {
  id?: string;
  summary?: string;
  status?: string;
  location?: string;
  hangoutLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};

export function mapGoogleApiEvents(rows: GcalRaw[]): CalEvent[] {
  const out: CalEvent[] = [];
  for (const r of rows) {
    const s = r.start?.dateTime ?? r.start?.date;
    if (!s || r.status === 'cancelled') continue;
    const e = r.end?.dateTime ?? r.end?.date;
    out.push({
      id: `gcal-composio:${r.id ?? s}`,
      account: 'Google Calendar',
      color: '#5ec9f8',
      title: r.summary?.trim() || 'Busy',
      start: new Date(s).toISOString(),
      end: e ? new Date(e).toISOString() : null,
      allDay: !r.start?.dateTime,
      location: r.location?.trim() || null,
      joinUrl: r.hangoutLink?.trim() || null,
    });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** Google Calendar connected through Composio (toolkit googlecalendar). Never throws. */
export async function composioGoogleUpcoming(opts: { days?: number; now?: Date; limit?: number } = {}): Promise<CalendlyResult> {
  const { days = 7, now = new Date(), limit = 100 } = opts;
  const found = await composioSource('googlecalendar', 'googlecalendar');
  if (found.error) return { state: 'error', error: found.error };
  if (!found.source) return { state: 'not_configured' };
  try {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const end = new Date(start.getTime() + days * 86_400_000);
    const data = (await found.source.get('/calendar/v3/calendars/primary/events', {
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: String(Math.min(250, limit)),
    })) as { items?: GcalRaw[] };
    return { state: 'connected', via: 'composio', events: mapGoogleApiEvents(data.items ?? []).slice(0, limit) };
  } catch (err) {
    return { state: 'error', error: `Google Calendar read failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/** Every external calendar (Calendly + Composio Google Calendar) folded into one result. */
export async function externalCalendars(opts: { days?: number; now?: Date; limit?: number } = {}): Promise<CalendlyResult & { sources?: string[] }> {
  const [c, g] = await Promise.all([
    calendlyUpcoming(opts).catch((e): CalendlyResult => ({ state: 'error', error: String(e) })),
    composioGoogleUpcoming(opts).catch((e): CalendlyResult => ({ state: 'error', error: String(e) })),
  ]);
  const on = [
    ...(c.state === 'connected' ? [{ name: 'Calendly', r: c }] : []),
    ...(g.state === 'connected' ? [{ name: 'Google Calendar', r: g }] : []),
  ];
  if (on.length === 0) {
    const err = [c, g].find((x) => x.state === 'error');
    return err ?? { state: 'not_configured' };
  }
  const events = on.flatMap((x) => x.r.events).sort((a, b) => a.start.localeCompare(b.start));
  return { state: 'connected', via: on[0].r.via, events: events.slice(0, opts.limit ?? 100), sources: on.map((x) => x.name) };
}
