import { describe, expect, it } from 'vitest';
import { listFixturePairs, readExpected, readFixture } from '../test-utils/fixtures';
import { parseItem, splitSections } from './index';
import { parseSockets } from './properties';
import type { ParsedItem } from './types';

// Fixture harness: every items/<name>.txt with a <name>.expected.json is parsed and compared.
// Expected files omit `sections` (mechanical, covered by the splitSections tests below).
describe.each(listFixturePairs('poe1', 'items'))('poe1 item fixture %s', (name) => {
  it('parses as expected', () => {
    const item = parseItem(readFixture('poe1', 'items', `${name}.txt`), 'poe1');
    expect(item).not.toBeNull();
    const { sections: _sections, ...rest } = item as ParsedItem;
    expect(rest).toEqual(readExpected<Omit<ParsedItem, 'sections'>>('poe1', 'items', name));
  });
});

describe('splitSections', () => {
  it('normalises BOM, CRLF and trailing spaces and splits on the separator', () => {
    const text = `${String.fromCharCode(0xfeff)}Rarity: Rare  \r\nDoom Shell\r\nAstral Plate\r\n-------- \r\nSockets: R-G-B \r\n\r\n`;
    expect(splitSections(text)).toEqual([
      ['Rarity: Rare', 'Doom Shell', 'Astral Plate'],
      ['Sockets: R-G-B'],
    ]);
  });

  it('drops empty sections', () => {
    expect(splitSections('a\n--------\n--------\nb\n--------\n')).toEqual([['a'], ['b']]);
  });
});

describe('parseItem (poe1) header', () => {
  it('reads a magic item as a single base type line without name', () => {
    const item = parseItem(
      'Item Class: Rings\nRarity: Magic\nSapphire Ring of the Whelpling\n--------\nItem Level: 60',
      'poe1',
    );
    expect(item).toMatchObject({
      itemClass: 'Rings',
      rarity: 'Magic',
      name: null,
      baseType: 'Sapphire Ring of the Whelpling',
    });
  });

  it('works without an Item Class line (older clients)', () => {
    expect(parseItem('Rarity: Normal\nIron Ring', 'poe1')).toMatchObject({
      itemClass: null,
      rarity: 'Normal',
      baseType: 'Iron Ring',
    });
  });

  it('keeps an unknown rarity as null instead of rejecting the item', () => {
    expect(parseItem('Rarity: Exalted\nThing', 'poe1')).toMatchObject({
      rarity: null,
      baseType: 'Thing',
    });
  });

  it('sets the game id', () => {
    expect(parseItem('Rarity: Normal\nIron Ring', 'poe2')?.game).toBe('poe2');
  });
});

describe('parseItem returns null for non-item text', () => {
  it.each([
    ['empty', ''],
    ['whitespace', ' \r\n \n'],
    ['random text', 'hello world\nthis is not an item'],
    [
      'Client.txt line',
      "2026/11/21 14:03:12 123456789 cff94598 [INFO Client 12345] : You have entered Lioneye's Watch.",
    ],
    ['rarity without base type', 'Item Class: Rings\nRarity: Rare'],
    ['rarity outside the header', 'Some text\n--------\nRarity: Rare\nIron Ring'],
  ])('%s', (_label, text) => {
    expect(parseItem(text, 'poe1')).toBeNull();
  });
});

describe('parseItem (poe1) properties', () => {
  const item = (body: string) =>
    parseItem(`Item Class: Rings\nRarity: Rare\nX\nIron Ring\n--------\n${body}`, 'poe1');

  it('reads the compact "Requires" line', () => {
    expect(item('Requires Level 62, 180 Str, 40 Int')?.requirements).toEqual({
      level: 62,
      str: 180,
      int: 40,
    });
    expect(item('Requires: Level 12, 33 Dex')?.requirements).toEqual({ level: 12, dex: 33 });
    expect(item('Requires 40 Dex')?.requirements).toEqual({ dex: 40 });
  });

  it('reads block requirements marked as unmet', () => {
    expect(item('Requirements:\nLevel: 70 (unmet)\nDex: 111 (unmet)')?.requirements).toEqual({
      level: 70,
      dex: 111,
    });
  });

  it('ignores "Level:" outside the requirements block for non-gems', () => {
    expect(item('Level: 20')).toMatchObject({ gemLevel: null, requirements: {} });
  });

  it('reads stack sizes with thousands separators', () => {
    expect(item('Stack Size: 1,234/5,000')?.stackSize).toBe(1234);
  });

  it('parses abyssal and delve sockets and drops unknown tokens', () => {
    expect(parseSockets('A-DV R-?-G ')).toEqual([
      ['A', 'DV'],
      ['R', 'G'],
    ]);
    expect(parseSockets('??')).toBeNull();
  });

  it('keeps the first value when a keyword repeats', () => {
    expect(item('Item Level: 84\n--------\nItem Level: 1')?.itemLevel).toBe(84);
  });
});
