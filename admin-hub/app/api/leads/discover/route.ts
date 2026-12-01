import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getLeadFinderProviderSummary } from '@/lib/connectors/lead-finder';
import {
  persistDiscoveredLeads,
  runLeadDiscovery,
  type DiscoveredLeadCandidate,
} from '@/lib/lead-finder/engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 120;

const DiscoverBodySchema = z.object({
  mode: z.literal('discover').optional().default('discover'),
  icp: z.string().trim().min(3, 'Describe the target business or ICP.'),
  location: z.string().trim().optional(),
  offer: z.string().trim().optional(),
  lookalikeUrl: z.string().trim().optional(),
  source: z.enum(['auto', 'firecrawl', 'exa', 'serper', 'google_places']).optional().default('auto'),
  limit: z.number().int().min(3).max(25).optional().default(10),
  autoSave: z.boolean().optional().default(false),
});

const CandidateSchema = z.object({
  id: z.string(),
  companyName: z.string(),
  contactName: z.string(),
  email: z.string(),
  emailStatus: z.enum(['verified_mx', 'unverified', 'none']),
  phone: z.string().nullable(),
  website: z.string().nullable(),
  domain: z.string().nullable(),
  linkedinUrl: z.string().nullable(),
  address: z.string().nullable(),
  latitude: z.number().nullable().optional().default(null),
  longitude: z.number().nullable().optional().default(null),
  category: z.string().nullable(),
  rating: z.number().nullable(),
  reviewCount: z.number().nullable(),
  source: z.enum(['firecrawl', 'exa', 'serper_places', 'serper_search', 'google_places']),
  techStack: z.array(z.string()),
  adSignals: z.array(z.string()),
  bookingTools: z.array(z.string()),
  painSignals: z.array(z.string()),
  loadMs: z.number().nullable(),
  aiScore: z.number(),
  priority: z.enum(['Hot', 'Warm', 'Cold']),
  problemStatement: z.string(),
  goals: z.string().nullable(),
  contributingFactors: z.array(z.string()),
  alreadyInCrm: z.boolean(),
});

const SaveBodySchema = z.object({
  mode: z.literal('save'),
  candidates: z.array(CandidateSchema).min(1, 'Select at least one lead to save.'),
});

/**
 * GET /api/leads/discover
 * Return configured free-tier discovery provider status (Serper, Exa, Google Places, Hunter).
 */
export async function GET() {
  const providers = await getLeadFinderProviderSummary();
  return NextResponse.json({ ok: true, providers });
}

/**
 * POST /api/leads/discover
 * `mode: 'discover'` runs multi-provider search + live website audit + MX check + AI ICP scoring.
 * `mode: 'save'` persists selected candidates into public.tedora_leads + public.lead_intelligence.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  if ((body as { mode?: unknown }).mode === 'save') {
    const parsedSave = SaveBodySchema.safeParse(body);
    if (!parsedSave.success) {
      return NextResponse.json(
        { error: 'Invalid candidates payload.', issues: parsedSave.error.flatten() },
        { status: 400 },
      );
    }

    const saved = await persistDiscoveredLeads(
      parsedSave.data.candidates as DiscoveredLeadCandidate[],
    );
    if (saved.inserted.length === 0 && saved.skippedExisting === 0 && saved.failed > 0) {
      return NextResponse.json({ error: 'Failed to persist leads to database.' }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      importedCount: saved.inserted.length,
      skippedExisting: saved.skippedExisting,
      failed: saved.failed,
      leads: saved.inserted,
      intelligence: saved.intelligence,
    });
  }

  const parsedDiscover = DiscoverBodySchema.safeParse(body);
  if (!parsedDiscover.success) {
    return NextResponse.json(
      { error: 'Please provide an ICP query of at least 3 characters.', issues: parsedDiscover.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const { candidates, providersUsed, warnings } = await runLeadDiscovery(parsedDiscover.data);
    let saved:
      | {
          importedCount: number;
          skippedExisting: number;
          leads: unknown[];
          intelligence: unknown[];
        }
      | undefined;

    if (parsedDiscover.data.autoSave) {
      const toSave = candidates.filter((c) => !c.alreadyInCrm);
      const res = await persistDiscoveredLeads(toSave);
      saved = {
        importedCount: res.inserted.length,
        skippedExisting: res.skippedExisting,
        leads: res.inserted,
        intelligence: res.intelligence,
      };
    }

    return NextResponse.json({
      ok: true,
      candidates,
      providersUsed,
      warnings,
      saved,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lead discovery failed.';
    const status = message.includes('No lead discovery API key configured') ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
