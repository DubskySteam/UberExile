import type { TradeFilterRow } from '@uberexile/domain/market';
import { describe, expect, it } from 'vitest';
import { modsChanged, rowsKey, withEnabled } from './popup-mods';

const row = (statId: string, enabled: boolean, min: number | null = 1): TradeFilterRow => ({
  text: statId,
  source: 'explicit',
  statId,
  statText: statId,
  values: [1],
  value: 1,
  enabled,
  min,
});
const rows = [row('life', true), row('res', true), row('impl', false)];

describe('popup mods', () => {
  it('sees a change only when a tick differs from the searched rows', () => {
    expect(modsChanged(rows, [true, true, false])).toBe(false);
    expect(modsChanged(rows, [true, false, false])).toBe(true);
    // Ticks for other rows never count as a change.
    expect(modsChanged(rows, [false])).toBe(false);
  });

  it('applies the ticks and keeps untouched rows as they are', () => {
    const next = withEnabled(rows, [true, false, true]);
    expect(next?.map((r) => r.enabled)).toEqual([true, false, true]);
    expect(next?.[0]).toBe(rows[0]);
    expect(withEnabled(rows, [true])).toBeNull();
  });

  it('keys a draft by the check and the searched rows', () => {
    const key = rowsKey(1, rows);
    expect(rowsKey(1, [...rows])).toBe(key);
    expect(rowsKey(2, rows)).not.toBe(key);
    expect(rowsKey(1, withEnabled(rows, [true, false, false]) ?? [])).not.toBe(key);
    expect(
      rowsKey(1, [row('life', true, 5), rows[1] as TradeFilterRow, rows[2] as TradeFilterRow]),
    ).not.toBe(key);
  });
});
