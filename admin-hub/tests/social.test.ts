import { afterEach, describe, expect, test } from 'vitest';
import { openDb } from '@/lib/db';
import { dataStore, type DataStore } from '@/lib/data-store';
import { seedDatabase } from '@/lib/seed';
import { SocialAccountSchema, SocialSnapshotSchema, type SocialSnapshot } from '@/lib/schemas';
import {
  allTimeGrowthPct,
  buildSocialDashboard,
  growthPct,
  platformDetail,
  syncSocialSnapshots,
} from '@/lib/social';

let db: DataStore;

let raw: ReturnType<typeof openDb> | undefined;
afterEach(() => {
  raw?.close();
});

const snap = (platform: string, capturedAt: string, followers: number): SocialSnapshot =>
  SocialSnapshotSchema.parse({ platform, capturedAt, followers, source: 'test' });

describe('social schemas', () => {
  test('accepts the five tracked platforms only', () => {
    expect(() =>
      SocialAccountSchema.parse({ platform: 'myspace', handle: '@x', url: null, order: 1 }),
    ).toThrow();
    expect(() =>
      SocialAccountSchema.parse({ platform: 'instagram', handle: '@glados.ai', url: null, order: 1 }),
    ).not.toThrow();
  });

  test('snapshots require a YYYY-MM-DD capture date', () => {
    expect(() => snap('instagram', 'June 13', 100)).toThrow();
    expect(() => snap('instagram', '2026-06-13', 100)).not.toThrow();
  });
});

describe('social repo', () => {
  test('round-trips accounts ordered by their order column', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    await db.social.upsertAccount({ platform: 'tiktok', handle: '@glados.ai', url: null, order: 2 });
    await db.social.upsertAccount({ platform: 'instagram', handle: '@glados.ai', url: null, order: 1 });
    expect((await db.social.accounts()).map((a) => a.platform)).toEqual(['instagram', 'tiktok']);
  });

  test('upserting the same platform replaces instead of duplicating', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    await db.social.upsertAccount({ platform: 'twitter', handle: '@old', url: null, order: 1 });
    await db.social.upsertAccount({ platform: 'twitter', handle: '@Gladosai', url: null, order: 1 });
    expect(await db.social.accounts()).toHaveLength(1);
    expect((await db.social.accounts())[0].handle).toBe('@Gladosai');
  });

  test('returns snapshots for a platform in chronological order', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    await db.social.insertSnapshot(snap('instagram', '2026-06-10', 40000));
    await db.social.insertSnapshot(snap('instagram', '2026-06-01', 39000));
    await db.social.insertSnapshot(snap('tiktok', '2026-06-10', 9900));
    expect((await db.social.snapshots('instagram')).map((s) => s.capturedAt)).toEqual([
      '2026-06-01',
      '2026-06-10',
    ]);
  });

  test('same-day snapshot for a platform replaces the earlier capture', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    await db.social.insertSnapshot(snap('instagram', '2026-06-13', 40000));
    await db.social.insertSnapshot(snap('instagram', '2026-06-13', 40100));
    const rows = await db.social.snapshots('instagram');
    expect(rows).toHaveLength(1);
    expect(rows[0].followers).toBe(40100);
  });

  test('latest() returns the newest snapshot per platform', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    await db.social.insertSnapshot(snap('instagram', '2026-06-01', 39000));
    await db.social.insertSnapshot(snap('instagram', '2026-06-10', 40000));
    await db.social.insertSnapshot(snap('tiktok', '2026-06-05', 9900));
    const latest = await db.social.latest();
    expect(latest).toHaveLength(2);
    expect(latest.find((s) => s.platform === 'instagram')?.followers).toBe(40000);
  });
});

describe('growthPct', () => {
  test('computes percentage growth across the window', () => {
    const series = [snap('instagram', '2026-06-01', 1000), snap('instagram', '2026-06-08', 1100)];
    expect(growthPct(series, 7)).toBeCloseTo(10);
  });

  test('uses the most recent snapshot at or before the window start as baseline', () => {
    const series = [
      snap('instagram', '2026-06-01', 1000),
      snap('instagram', '2026-06-05', 1050),
      snap('instagram', '2026-06-12', 1155),
    ];
    expect(growthPct(series, 7)).toBeCloseTo(10);
  });

  test('is null when history does not reach back far enough', () => {
    const series = [snap('instagram', '2026-06-12', 1000), snap('instagram', '2026-06-13', 1010)];
    expect(growthPct(series, 7)).toBeNull();
  });

  test('is null with fewer than two snapshots or a zero baseline', () => {
    expect(growthPct([snap('instagram', '2026-06-13', 1000)], 7)).toBeNull();
    expect(growthPct([], 7)).toBeNull();
    expect(
      growthPct([snap('youtube', '2026-06-01', 0), snap('youtube', '2026-06-08', 50)], 7),
    ).toBeNull();
  });

  test('allTimeGrowthPct compares earliest to latest', () => {
    const series = [snap('tiktok', '2026-01-01', 5000), snap('tiktok', '2026-06-13', 12000)];
    expect(allTimeGrowthPct(series)).toBeCloseTo(140);
    expect(allTimeGrowthPct([snap('tiktok', '2026-06-13', 12000)])).toBeNull();
  });
});

describe('syncSocialSnapshots', () => {
  test('records a snapshot today for every tracked platform with a follower count', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const recorded = await syncSocialSnapshots(
      db,
      {
        instagram: { handle: '@glados.ai', followers: 42000 },
        tiktok: { handle: '@glados.ai', followers: 12000 },
        facebook: { handle: 'Casey Morgan', followers: 100 }, // untracked platform
        linkedin: { handle: 'Casey Morgan' }, // no follower count yet
      },
      '2026-06-13',
    );
    expect(recorded).toBe(2);
    expect(await db.social.snapshots('instagram')).toEqual([
      { platform: 'instagram', capturedAt: '2026-06-13', followers: 42000, source: 'zernio-config' },
    ]);
    expect(await db.social.snapshots('linkedin')).toEqual([]);
  });

  test('re-syncing the same day overwrites rather than duplicates', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    await syncSocialSnapshots(db, { instagram: { followers: 42000 } }, '2026-06-13');
    await syncSocialSnapshots(db, { instagram: { followers: 40100 } }, '2026-06-13');
    const rows = await db.social.snapshots('instagram');
    expect(rows).toHaveLength(1);
    expect(rows[0].followers).toBe(40100);
  });
});

describe('buildSocialDashboard', () => {
  test('a fresh install has no accounts, no followers and no platform detail', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    seedDatabase(raw!);
    const dash = await buildSocialDashboard(db);
    expect(dash.platforms).toEqual([]);
    expect(dash.totalFollowers).toBe(0);
    expect(await platformDetail(db, 'instagram')).toBeNull();
    expect(await db.social.accounts()).toEqual([]);
  });

});

describe('platformDetail', () => {

  test('is null for a platform that is not tracked', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    seedDatabase(raw!);
    expect(await platformDetail(db, 'myspace' as never)).toBeNull();
  });
});

describe('seeded social data', () => {

  test('re-seeding does not duplicate accounts or snapshots', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    seedDatabase(raw!);
    const accounts = (await db.social.accounts()).length;
    const igSnaps = (await db.social.snapshots('instagram')).length;
    seedDatabase(raw!);
    expect((await db.social.accounts()).length).toBe(accounts);
    expect((await db.social.snapshots('instagram')).length).toBe(igSnaps);
  });
});
