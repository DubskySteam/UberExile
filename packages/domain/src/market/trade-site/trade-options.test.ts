import { describe, expect, it } from 'vitest';
import { type ParsedItem, parseItem } from '../../item';
import { readFixture } from '../../test-utils/fixtures';
import {
  defaultTradeOptions,
  type TradeSearchOptions,
  tradeCategoryFor,
  tradeQueryOptions,
} from './trade-options';
import { buildTradeQuery } from './trade-search';

const ring = (): ParsedItem => {
  const item = parseItem(readFixture('poe1', 'items', 'syn-rare-ring-advanced.txt'), 'poe1');
  if (!item) throw new Error('fixture is not an item');
  return item;
};

const magic = (): ParsedItem => ({
  ...ring(),
  rarity: 'Magic',
  name: null,
  baseType: 'Seething Two-Stone Ring of the Whale',
});

const build = (item: ParsedItem, o: TradeSearchOptions) =>
  buildTradeQuery(item, [], tradeQueryOptions(item, o)).query;

describe('tradeCategoryFor', () => {
  it('maps equipment classes to trade categories', () => {
    expect(tradeCategoryFor('poe1', 'Rings')).toBe('accessory.ring');
    expect(tradeCategoryFor('poe1', 'Body Armours')).toBe('armour.chest');
    expect(tradeCategoryFor('poe1', 'Two Hand Axes')).toBe('weapon.twoaxe');
    expect(tradeCategoryFor('poe1', 'Utility Flasks')).toBe('flask');
  });

  it('returns null for unknown classes, no class and PoE2', () => {
    expect(tradeCategoryFor('poe1', 'Maps')).toBeNull();
    expect(tradeCategoryFor('poe1', null)).toBeNull();
    expect(tradeCategoryFor('poe2', 'Rings')).toBeNull();
  });
});

describe('defaultTradeOptions', () => {
  it('searches by category; base, item level and level req start off but prefilled', () => {
    const item = ring();
    const o = defaultTradeOptions(item);
    expect(o).toEqual({
      category: 'accessory.ring',
      matchBase: false,
      ilvl: { enabled: false, min: item.itemLevel },
      reqLevel: { enabled: false, max: item.requirements.level ?? null },
    });
    const query = build(item, o);
    expect(query.type).toBeUndefined();
    expect(query.filters).toEqual({
      type_filters: {
        filters: { rarity: { option: 'rare' }, category: { option: 'accessory.ring' } },
      },
    });
  });

  it('keeps the base on when the class has no category', () => {
    const item = { ...ring(), itemClass: 'Something New' };
    const o = defaultTradeOptions(item);
    expect(o.category).toBeNull();
    expect(o.matchBase).toBe(true);
    expect(build(item, o).type).toBe('Two-Stone Ring');
  });

  it('never matches the base of a magic item (the line holds the affixes)', () => {
    const item = { ...magic(), itemClass: 'Something New' };
    expect(defaultTradeOptions(item).matchBase).toBe(false);
    expect(build(item, { ...defaultTradeOptions(item), matchBase: true }).type).toBeUndefined();
  });
});

describe('tradeQueryOptions', () => {
  const base = (): TradeSearchOptions => ({
    category: 'accessory.ring',
    matchBase: false,
    ilvl: { enabled: false, min: 84 },
    reqLevel: { enabled: false, max: 60 },
  });

  it('adds each option only when it is enabled', () => {
    const item = ring();
    const all = build(item, {
      ...base(),
      matchBase: true,
      ilvl: { enabled: true, min: 84 },
      reqLevel: { enabled: true, max: 60 },
    });
    expect(all.type).toBe('Two-Stone Ring');
    expect(all.filters?.misc_filters).toEqual({ filters: { ilvl: { min: 84 } } });
    expect(all.filters?.req_filters).toEqual({ filters: { lvl: { max: 60 } } });

    const none = build(item, base());
    expect(none.type).toBeUndefined();
    expect(none.filters?.misc_filters).toBeUndefined();
    expect(none.filters?.req_filters).toBeUndefined();
  });

  it('adds no number filter when the field is empty', () => {
    const query = build(ring(), {
      ...base(),
      ilvl: { enabled: true, min: null },
      reqLevel: { enabled: true, max: Number.NaN },
    });
    expect(query.filters?.misc_filters).toBeUndefined();
    expect(query.filters?.req_filters).toBeUndefined();
  });

  it('searches magic items by rarity + category', () => {
    const item = magic();
    expect(build(item, defaultTradeOptions(item)).filters?.type_filters).toEqual({
      filters: { rarity: { option: 'magic' }, category: { option: 'accessory.ring' } },
    });
  });
});
