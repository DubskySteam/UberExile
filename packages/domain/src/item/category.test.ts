import { describe, expect, it } from 'vitest';
import { listFixturePairs, readFixture } from '../test-utils/fixtures';
import { classifyItem, type ItemCategory } from './category';
import { parseItem } from './index';
import type { ParsedItem } from './types';

// Every poe1 item fixture must have an entry here (asserted below), so new fixtures can't skip classification.
const FIXTURE_CATEGORY: Record<string, ItemCategory> = {
  'syn-currency-divine': 'currency',
  'syn-gem-arc': 'skill-gem',
  'syn-rare-body-armour': 'rare',
  'syn-rare-map': 'map',
  'syn-rare-ring-advanced': 'rare',
  'syn-unique-goldrim': 'unique-armour',
  'syn-unique-tabula-rasa': 'unique-armour',
};

describe('classifyItem fixtures (poe1)', () => {
  const names = listFixturePairs('poe1', 'items');

  it('has an expected category for every fixture', () => {
    expect(Object.keys(FIXTURE_CATEGORY).sort()).toEqual([...names].sort());
  });

  it.each(names)('%s', (name) => {
    const item = parseItem(readFixture('poe1', 'items', `${name}.txt`), 'poe1');
    expect(item && classifyItem(item, 'poe1')).toBe(FIXTURE_CATEGORY[name]);
  });
});

const item = (over: Partial<ParsedItem>): ParsedItem => ({
  ...(parseItem('Rarity: Normal\nX', 'poe1') as ParsedItem),
  ...over,
});

describe('classifyItem table', () => {
  it.each<[string, Partial<ParsedItem>, ItemCategory]>([
    ['support gem by class', { itemClass: 'Support Gems', rarity: 'Gem' }, 'support-gem'],
    [
      'support gem by name',
      { itemClass: null, rarity: 'Gem', baseType: 'Added Fire Damage Support' },
      'support-gem',
    ],
    ['skill gem without class', { itemClass: null, rarity: 'Gem', baseType: 'Arc' }, 'skill-gem'],
    ['fragment', { itemClass: 'Map Fragments', rarity: 'Normal' }, 'fragment'],
    [
      'divination card',
      { itemClass: 'Divination Cards', rarity: 'Divination Card' },
      'divination-card',
    ],
    ['card without class', { itemClass: null, rarity: 'Divination Card' }, 'divination-card'],
    ['normal map', { itemClass: 'Maps', rarity: 'Normal' }, 'map'],
    ['unique map', { itemClass: 'Maps', rarity: 'Unique' }, 'unique-map'],
    ['unique weapon', { itemClass: 'Bows', rarity: 'Unique' }, 'unique-weapon'],
    ['unique accessory', { itemClass: 'Rings', rarity: 'Unique' }, 'unique-accessory'],
    ['unique flask', { itemClass: 'Utility Flasks', rarity: 'Unique' }, 'unique-flask'],
    ['unique jewel', { itemClass: 'Abyss Jewels', rarity: 'Unique' }, 'unique-jewel'],
    ['unique unknown class', { itemClass: 'Trinkets', rarity: 'Unique' }, 'unique-other'],
    ['magic', { itemClass: 'Rings', rarity: 'Magic' }, 'magic'],
    ['normal', { itemClass: 'Rings', rarity: 'Normal' }, 'normal'],
    ['quest item', { itemClass: 'Quest Items', rarity: 'Quest' }, 'other'],
    ['unknown rarity', { itemClass: null, rarity: null }, 'other'],
  ])('%s', (_label, over, expected) => {
    expect(classifyItem(item(over), 'poe1')).toBe(expected);
  });
});
