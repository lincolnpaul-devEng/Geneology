import { afterEach, describe, expect, it } from 'vitest';
import { openDb } from '@/lib/db';
import { dataStore, type DataStore } from '@/lib/data-store';
import { buildEmailList, syncBeehiivEmail } from '@/lib/email-list';

let db: DataStore;
let raw: ReturnType<typeof openDb> | undefined;
afterEach(() => raw?.close());

describe('syncBeehiivEmail', () => {
  it('snapshots the live Beehiiv count so buildEmailList prefers it', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const ok = await syncBeehiivEmail(db, { today: '2026-06-19', source: async () => 5123 });
    expect(ok).toBe(true);
    expect((await buildEmailList(db)).subscribers).toBe(5123);
  });

  it('is a no-op (no fake number) when Beehiiv yields null', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const ok = await syncBeehiivEmail(db, { today: '2026-06-19', source: async () => null });
    expect(ok).toBe(false);
    expect((await buildEmailList(db)).subscribers).toBeNull(); // stays honest-empty (no seed in :memory:)
  });

  it('is a no-op when the source throws', async () => {
    raw = openDb(':memory:');
    db = dataStore(raw);
    const ok = await syncBeehiivEmail(db, {
      today: '2026-06-19',
      source: async () => {
        throw new Error('beehiiv down');
      },
    });
    expect(ok).toBe(false);
  });
});
