/**
 * The funnel board's data half: CRM reads (Attio ∪ GHL live when keyed), the
 * Trakyo touch merge, and the seeded local journeys fallback, shaped exactly
 * the way GET /api/funnel answers. The route and the SSE `funnel` topic share
 * it, so a pushed update and a reload can never disagree.
 */
import { funnelSummary, splitFunnelJourneys } from '@/lib/funnel';
import { attioFunnelJourneys } from '@/lib/funnel-live';
import { ghlFunnelJourneys } from '@/lib/funnel-ghl';
import { tedoraFunnelJourneys } from '@/lib/connectors/tedora';
import { mergeTrakyoTouches, trakyoTouches } from '@/lib/funnel-trakyo';
import { funnelStore } from '@/lib/funnel-store';
import type { FunnelJourney, FunnelVenture } from '@/lib/schemas';

export type FunnelLiveBody = {
  summary: ReturnType<typeof funnelSummary>;
  journeys: FunnelJourney[];
  archived: FunnelJourney[];
  source: string;
  excluded?: number;
  total?: number;
};

export async function funnelResponseBody(now: Date, venture?: FunnelVenture): Promise<FunnelLiveBody> {
  // Live Attio ∪ GHL ∪ Tedora when available. Quiet >90d splits into `archived`.
  const [attioLive, ghlLive, tedoraLive] = await Promise.all([
    attioFunnelJourneys(now),
    ghlFunnelJourneys(now),
    tedoraFunnelJourneys(now),
  ]);
  const liveJourneys = [
    ...(attioLive?.journeys ?? []),
    ...(ghlLive?.journeys ?? []),
    ...(tedoraLive?.journeys ?? []),
  ];
  const isLive = liveJourneys.length > 0;
  const all = isLive
    ? mergeTrakyoTouches(liveJourneys, await trakyoTouches()).filter((j) => !venture || j.venture === venture)
    : await funnelStore().journeys(venture);
  const { active, archived } = splitFunnelJourneys(all, now);
  return {
    summary: funnelSummary(active),
    journeys: active,
    archived,
    source: isLive
      ? [
          attioLive?.journeys.length ? 'attio' : null,
          ghlLive?.journeys.length ? 'ghl' : null,
          tedoraLive?.journeys.length ? 'tedora' : null,
        ]
          .filter(Boolean)
          .join('+')
      : 'seed',
    ...(isLive
      ? {
          excluded: (attioLive?.closedLost ?? 0) + (ghlLive?.excluded ?? 0) + (tedoraLive?.closedLost ?? 0),
          total: (attioLive?.total ?? 0) + (ghlLive?.total ?? 0) + (tedoraLive?.total ?? 0),
        }
      : {}),
  };
}
