// What Settings → Data lists: the app's files grouped by what they hold, with sizes.
import type { StorageEntry, StorageLocation } from '@/core/ipc';

export type StorageRowId =
  | 'settings'
  | 'trades'
  | 'runs'
  | 'splits'
  | 'pins'
  | 'app'
  | 'logs'
  | 'webView'
  | 'exports';

export interface StorageRow {
  id: StorageRowId;
  title: string;
  /** What it holds, in a few words. */
  hint: string;
  bytes: number;
  /** "1,204 trades", "3 images"; null when there is nothing to count. */
  count: string | null;
  location: StorageLocation;
}

/** Data files that get a row of their own; every other file in the data folder is "Other". */
const FILE_ROWS: Record<string, StorageRowId> = {
  'settings.json': 'settings',
  'trade-history.json': 'trades',
  'map-history.json': 'runs',
  'campaign-splits.json': 'splits',
  'inspector-pins.json': 'pins',
};

const ROWS: { id: StorageRowId; title: string; hint: string; location: StorageLocation }[] = [
  { id: 'trades', title: 'Trade history', hint: 'Finished trades', location: 'appData' },
  { id: 'runs', title: 'Map runs', hint: 'Runs and play sessions', location: 'appData' },
  { id: 'splits', title: 'Campaign runs', hint: 'Campaign Splits timings', location: 'appData' },
  { id: 'settings', title: 'Settings', hint: 'Your choices in every tool', location: 'appData' },
  {
    id: 'pins',
    title: 'Pinned items',
    hint: 'Items pinned in the Item Inspector',
    location: 'appData',
  },
  {
    id: 'app',
    title: 'Other app data',
    hint: 'League list, last character, notices',
    location: 'appData',
  },
  { id: 'logs', title: 'App log', hint: 'Errors and crashes, for bug reports', location: 'logs' },
  {
    id: 'webView',
    title: 'Browser cache',
    hint: 'The window’s web engine: cache and storage',
    location: 'webView',
  },
  {
    id: 'exports',
    title: 'Exported images',
    hint: 'Saved to Pictures\\UberExile',
    location: 'exports',
  },
];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** One row per kind, in a fixed order; `counts` are the stored entries the app knows of. */
export function storageRows(
  entries: readonly StorageEntry[],
  counts: { trades?: number; runs?: number; splits?: number },
): StorageRow[] {
  const bytes = new Map<StorageRowId, number>();
  const files = new Map<StorageRowId, number>();
  for (const e of entries) {
    const id: StorageRowId = e.location === 'appData' ? (FILE_ROWS[e.name] ?? 'app') : e.location;
    bytes.set(id, (bytes.get(id) ?? 0) + (e.bytes ?? 0));
    files.set(id, (files.get(id) ?? 0) + e.files);
  }
  const count = (id: StorageRowId): string | null => {
    if (id === 'trades' && counts.trades !== undefined) return plural(counts.trades, 'trade');
    if (id === 'runs' && counts.runs !== undefined) return plural(counts.runs, 'run');
    if (id === 'splits' && counts.splits !== undefined) return plural(counts.splits, 'run');
    if (id === 'exports') return plural(files.get(id) ?? 0, 'image');
    return null;
  };
  return ROWS.map((r) => ({ ...r, bytes: bytes.get(r.id) ?? 0, count: count(r.id) }));
}

export const totalBytes = (rows: readonly StorageRow[]): number =>
  rows.reduce((sum, r) => sum + r.bytes, 0);

/** `0 B`, `512 B`, `4.2 KB`, `61 MB`, `1.2 GB` (1 KB = 1024 B, like Explorer). */
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = Math.max(0, bytes);
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  const digits = i === 0 || v >= 10 ? 0 : 1;
  return `${v.toFixed(digits)} ${units[i]}`;
}
