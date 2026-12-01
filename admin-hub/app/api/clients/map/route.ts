import { NextResponse } from 'next/server';
import { z } from 'zod';
import { buildPlacesQueryForLead, resolveLocationViaPlaces } from '@/lib/clients-map';
import { resolveGooglePlacesApiKey } from '@/lib/connectors/lead-finder';
import { fetchTedoraLeads, updateTedoraLead } from '@/lib/tedora-leads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const LocateOneSchema = z.object({
  mode: z.literal('locate_one'),
  leadId: z.string().min(1),
  query: z.string().trim().min(2, 'Enter a city, address, or place query.'),
});

const AutoLocateSchema = z.object({
  mode: z.literal('auto_locate'),
  limit: z.number().int().min(1).max(15).optional().default(10),
});

const PostSchema = z.discriminatedUnion('mode', [LocateOneSchema, AutoLocateSchema]);

/**
 * GET /api/clients/map
 * Return Google Maps & Places availability plus the runtime API key for Maps JS loader.
 */
export async function GET() {
  const key = await resolveGooglePlacesApiKey();
  return NextResponse.json({
    ok: true,
    configured: Boolean(key),
    mapsApiKey: key ?? null,
  });
}

/**
 * POST /api/clients/map
 * Geocode/locate one client (`mode: 'locate_one'`) or batch-locate unpinned clients
 * (`mode: 'auto_locate'`) via Google Places API (New) and persist into public.tedora_leads.
 */
export async function POST(req: Request) {
  const apiKey = await resolveGooglePlacesApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GOOGLE_PLACES_API_KEY is not configured. Add it in Connections (/integrations).' },
      { status: 400 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = PostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request payload.', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (parsed.data.mode === 'locate_one') {
    const resolved = await resolveLocationViaPlaces(apiKey, parsed.data.query);
    if (!resolved) {
      return NextResponse.json(
        { error: `Could not find "${parsed.data.query}" on Google Places.` },
        { status: 404 },
      );
    }

    const ok = await updateTedoraLead(parsed.data.leadId, {
      address: resolved.address,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
    });
    if (!ok) {
      return NextResponse.json({ error: 'Failed to save client coordinates.' }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      leadId: parsed.data.leadId,
      address: resolved.address,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
    });
  }

  const limit = Math.min(15, parsed.data.limit ?? 10);
  const allLeads = await fetchTedoraLeads();
  const candidates = allLeads
    .filter((l) => l.latitude == null || l.longitude == null)
    .map((l) => ({
      lead: l,
      query: buildPlacesQueryForLead({
        name: l.client_name,
        company: l.company_name,
        address: l.address,
        problem: l.problem_statement,
      }),
    }))
    .filter((item): item is { lead: (typeof allLeads)[number]; query: string } => Boolean(item.query))
    .slice(0, limit);

  const located: Array<{ id: string; address: string; latitude: number; longitude: number }> = [];
  let failedCount = 0;

  for (const item of candidates) {
    const resolved = await resolveLocationViaPlaces(apiKey, item.query);
    if (!resolved) {
      failedCount += 1;
      continue;
    }
    const ok = await updateTedoraLead(item.lead.id, {
      address: resolved.address,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
    });
    if (ok) {
      located.push({
        id: item.lead.id,
        address: resolved.address,
        latitude: resolved.latitude,
        longitude: resolved.longitude,
      });
    } else {
      failedCount += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    located,
    failedCount,
  });
}
