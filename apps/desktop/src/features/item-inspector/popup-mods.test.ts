import type { TradeFilterRow } from '@uberexile/domain/market';
import { describe, expect, it } from 'vitest';
import { changePercent } from './format';
import { displayOrder, modsChanged, rowsKey, shortStat, tierFor, withEnabled } from './popup-mods';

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

describe('tierFor', () => {
  it('finds the tier of the item mod with the same text and source', () => {
    const item = {
      modifiers: [
        { source: 'explicit' as const, text: '+64 to maximum Life', tier: 3 },
        { source: 'implicit' as const, text: '+64 to maximum Life' },
      ],
    };
    expect(tierFor(item, { text: '+64 to maximum Life', source: 'explicit' })).toBe(3);
    expect(tierFor(item, { text: '+64 to maximum Life', source: 'implicit' })).toBeUndefined();
    expect(tierFor(undefined, { text: 'x', source: 'explicit' })).toBeUndefined();
  });
});

describe('changePercent', () => {
  it('compares the first and the last point', () => {
    expect(changePercent([{ chaos: 10 }, { chaos: 12 }, { chaos: 11 }])).toBeCloseTo(10);
    expect(changePercent([{ chaos: 10 }])).toBeNull();
    expect(changePercent([{ chaos: 0 }, { chaos: 5 }])).toBeNull();
  });
});

describe('shortStat', () => {
  const short = (statText: string | null, text = 'item text') => shortStat({ statText, text });
  it('cuts the long words of the trade wording', () => {
    expect(short('+# to maximum Life')).toBe('+# max Life');
    expect(short('Adds # to # Physical Damage to Attacks')).toBe('# to # Phys to Attacks');
    expect(short('+#% to all Elemental Resistances')).toBe('+#% all Ele Res');
    expect(short('+#% to Lightning Resistance')).toBe('+#% Lightning Res');
    expect(short('+#% to Fire and Cold Resistances')).toBe('+#% Fire & Cold Res');
    expect(short('#% increased Movement Speed')).toBe('#% inc Move Speed');
    expect(short('+# to Evasion Rating (Local)')).toBe('+# Evasion');
  });
  it("falls back to the item's text without a stat", () => {
    expect(short(null, '+64 to maximum Life')).toBe('+64 to maximum Life');
  });
});

describe('displayOrder', () => {
  it('puts explicit mods first, then crafted, the implicit last, stable within a source', () => {
    const rows = [
      { source: 'implicit' as const },
      { source: 'explicit' as const },
      { source: 'crafted' as const },
      { source: 'explicit' as const },
      { source: 'enchant' as const },
    ];
    expect(displayOrder(rows)).toEqual([1, 3, 2, 0, 4]);
  });
});
