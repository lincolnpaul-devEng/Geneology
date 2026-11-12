import { getDb } from '@/lib/data';
import { getSql, pgConfigured } from '@/lib/db/pg';
import { funnelPgRepos } from '@/lib/db/pg/repos/funnel';
import type { FunnelContact, FunnelJourney, FunnelTouch, FunnelVenture } from '@/lib/schemas';

/**
 * The migration seam for funnel data (CLOUD_MIGRATION.md phase 2, slice 1):
 * consumers call these async methods and don't care where the rows live.
 * DATABASE_URL set → the cloud store (Supabase Postgres, founderos schema);
 * otherwise the local SQLite store, wrapped to the same async surface. The
 * backend flips with one env var; no consumer changes.
 *
 * Demo/seeding code (lib/demo/*) keeps writing the local store directly — it
 * builds the machine-local demo world, never the cloud one.
 */
export interface FunnelStore {
  insertContact(c: FunnelContact): Promise<void>;
  insertTouch(t: FunnelTouch): Promise<void>;
  journeys(venture?: FunnelVenture): Promise<FunnelJourney[]>;
}

export function funnelStore(): FunnelStore {
  if (pgConfigured()) {
    const pg = funnelPgRepos(getSql());
    return pg.funnel;
  }
  const local = getDb().funnel;
  return {
    async insertContact(c: FunnelContact): Promise<void> {
      local.insertContact(c);
    },
    async insertTouch(t: FunnelTouch): Promise<void> {
      local.insertTouch(t);
    },
    async journeys(venture?: FunnelVenture): Promise<FunnelJourney[]> {
      return local.journeys(venture);
    },
  };
}
