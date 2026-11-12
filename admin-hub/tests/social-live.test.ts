import { afterEach, describe, expect, it } from 'vitest';
import { openDb } from '@/lib/db';
import { dataStore, type DataStore } from '@/lib/data-store';
import { syncFromZernioLive } from '@/lib/social-live';

let db: DataStore;
let raw: ReturnType<typeof openDb> | undefined;
afterEach(() => raw?.close());

const LIVE = {
  instagram: { handle: '@glados.ai', followers: 41200 },
  tiktok: { handle: '@glados.ai', followers: 8600 },
  youtube: { handle: '@gladosai', followers: 920 },
  facebook: { handle: 'Casey Morgan', followers: 42 }, // untracked -> skipped
};

describe('syncFromZernioLive', () => {
  it('snapshots live follower counts for tracked platforms', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const recorded = await syncFromZernioLive(db, { today: '2026-06-19', source: async () => LIVE });
    expect(recorded).toBe(3); // facebook is not a tracked platform
    expect(await db.social.snapshots('instagram')).toEqual([
      { platform: 'instagram', capturedAt: '2026-06-19', followers: 41200, source: 'zernio-config' },
    ]);
    expect((await db.social.snapshots('youtube'))[0].followers).toBe(920);
  });

  it('falls back to the static config when the live API yields nothing', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const recorded = await syncFromZernioLive(db, {
      today: '2026-06-19',
      source: async () => ({}),
      fallback: () => ({ twitter: { followers: 3350 } }),
    });
    expect(recorded).toBe(1);
    expect((await db.social.snapshots('twitter'))[0].followers).toBe(3350);
  });

  it('falls back when the live API throws', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const recorded = await syncFromZernioLive(db, {
      today: '2026-06-19',
      source: async () => {
        throw new Error('network down');
      },
      fallback: () => ({ linkedin: { followers: 1510 } }),
    });
    expect(recorded).toBe(1);
    expect((await db.social.snapshots('linkedin'))[0].followers).toBe(1510);
  });
});
