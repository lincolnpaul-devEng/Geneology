export type LeadGeoInput = {
  name: string;
  company: string | null;
  address?: string | null;
  problem?: string | null;
};

/**
 * Derive a Google Places Text Search query for a client/lead from explicit address,
 * extracted Location/Country tags inside problem notes, or clean company name.
 */
export function buildPlacesQueryForLead(lead: LeadGeoInput): string | null {
  if (lead.address && lead.address.trim()) {
    return lead.address.trim();
  }

  const baseName = (lead.company || lead.name || '').replace(/\s+Team$/i, '').trim();
  const problem = lead.problem ?? '';

  const locMatch = problem.match(/(?:^|\s|\u00b7)Location:\s*([^\u00b7|;\n]+)/i);
  const countryMatch = problem.match(/(?:^|\s|\u00b7)Country:\s*([^\u00b7|;\n]+)/i);
  const extractedPlace = (locMatch?.[1] || countryMatch?.[1] || '').trim();

  if (extractedPlace) {
    if (baseName && baseName.length <= 70) {
      return `${baseName}, ${extractedPlace}`;
    }
    return extractedPlace;
  }

  if (!baseName || baseName.length > 70) {
    return null;
  }

  // Skip obvious news headline-style company strings
  if (/^(?:how|why|inside|behind|\d+\s+bogus)\b/i.test(baseName)) {
    return null;
  }

  return baseName;
}

export async function resolveLocationViaPlaces(
  apiKey: string,
  query: string,
): Promise<{ address: string; latitude: number; longitude: number } | null> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return null;

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        textQuery: cleanQuery,
        maxResultCount: 1,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      places?: Array<{
        formattedAddress?: string;
        displayName?: { text?: string };
        location?: { latitude?: number; longitude?: number };
      }>;
    };
    const first = data.places?.[0];
    const lat = first?.location?.latitude;
    const lng = first?.location?.longitude;
    if (typeof lat !== 'number' || typeof lng !== 'number') return null;
    return {
      address: first?.formattedAddress?.trim() || first?.displayName?.text?.trim() || cleanQuery,
      latitude: lat,
      longitude: lng,
    };
  } catch {
    return null;
  }
}

export function pinColorForLead(status: string, priority: string): string {
  const s = (status || '').toLowerCase();
  const p = (priority || '').toLowerCase();
  if (s === 'signed') return '#22c55e';
  if (p === 'hot') return '#ef4444';
  if (p === 'warm' || s === 'scheduled' || s === 'negotiating' || s === 'proposal_sent') {
    return '#f59e0b';
  }
  return '#3b82f6';
}
