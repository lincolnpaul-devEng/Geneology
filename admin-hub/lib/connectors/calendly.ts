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

/** A GET against the Calendly API, via the personal token or the Composio connection. Null when neither exists. */
async function getter(): Promise<{ get: Getter; via: 'token' | 'composio' } | null> {
  const token = calendlyToken();
  if (token) {
    return {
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
    };
  }
  try {
    const { getActiveComposioAccount, composioProxyCall } = await import('@/lib/composio');
    const acc = await getActiveComposioAccount('calendly');
    if (!acc || acc.status !== 'ACTIVE') return null;
    return {
      via: 'composio',
      get: async (path, query) => {
        const raw = await composioProxyCall({
          endpoint: path,
          method: 'GET',
          toolkitSlug: 'calendly',
          connectedAccountId: acc.id,
          parameters: Object.entries(query ?? {}).map(([name, value]) => ({ in: 'query' as const, name, value })),
        });
        return (raw as { data?: unknown })?.data ?? raw;
      },
    };
  } catch {
    return null;
  }
}

export type CalendlyResult =
  | { state: 'not_configured' }
  | { state: 'error'; error: string }
  | { state: 'connected'; via: 'token' | 'composio'; events: CalEvent[] };

/** Booked Calendly events in [now, now+days]. Never throws. */
export async function calendlyUpcoming(opts: { days?: number; now?: Date; limit?: number } = {}): Promise<CalendlyResult> {
  const { days = 7, now = new Date(), limit = 100 } = opts;
  const g = await getter();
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
