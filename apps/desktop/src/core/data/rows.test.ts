import { describe, expect, it } from 'vitest';
import type { StorageEntry } from '@/core/ipc';
import { formatBytes, storageRows, totalBytes } from './rows';

const file = (name: string, bytes: number): StorageEntry => ({
  location: 'appData',
  name,
  bytes,
  files: 1,
});

const entries: StorageEntry[] = [
  file('settings.json', 5_000),
  file('trade-history.json', 400_000),
  file('map-history.json', 180_000),
  file('campaign-splits.json', 3_000),
  file('leagues-cache.json', 1_000),
  file('notices.json', 2),
  { location: 'logs', name: '', bytes: 2_000_000, files: 3 },
  { location: 'webView', name: '', bytes: 60_000_000, files: 900 },
  { location: 'exports', name: '', bytes: 450_000, files: 3 },
];

describe('storage rows', () => {
  it('groups files by what they hold, unknown data files under "Other"', () => {
    const rows = storageRows(entries, { trades: 1204, runs: 1, splits: 3 });
    const by = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(by.trades).toMatchObject({ bytes: 400_000, count: '1,204 trades' });
    expect(by.runs).toMatchObject({ bytes: 180_000, count: '1 run' });
    expect(by.splits).toMatchObject({ bytes: 3_000, count: '3 runs' });
    expect(by.app).toMatchObject({ bytes: 1_002, count: null });
    expect(by.exports).toMatchObject({ bytes: 450_000, count: '3 images' });
    expect(totalBytes(rows)).toBe(63_039_002);
  });

  it('shows every kind, also when its file or folder is missing', () => {
    const rows = storageRows([], {});
    expect(rows.map((r) => r.id)).toEqual([
      'trades',
      'runs',
      'splits',
      'settings',
      'pins',
      'app',
      'logs',
      'webView',
      'exports',
    ]);
    expect(rows.every((r) => r.bytes === 0)).toBe(true);
    // Counts the app doesn't know yet (features not started) stay out.
    expect(rows.find((r) => r.id === 'trades')?.count).toBeNull();
  });

  it('formats sizes like Explorer', () => {
    expect([0, 512, 4_300, 61_400_000, 1_300_000_000].map(formatBytes)).toEqual([
      '0 B',
      '512 B',
      '4.2 KB',
      '59 MB',
      '1.2 GB',
    ]);
  });
});
