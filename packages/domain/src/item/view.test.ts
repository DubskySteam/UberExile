import { describe, expect, it } from 'vitest';
import { listFixturePairs, readFixture } from '../test-utils/fixtures';
import { parseItem } from './parse';
import type { ParsedItem } from './types';
import { itemView, type ViewBlock } from './view';

// Only syn-* item fixtures exist so far; real samples will replace them.

const fixture = (name: string): ParsedItem => {
  const item = parseItem(readFixture('poe1', 'items', `${name}.txt`), 'poe1');
  if (!item) throw new Error(`${name} must parse`);
  return item;
};
const kinds = (blocks: ViewBlock[]) =>
  blocks.map((b) => (b.kind === 'mods' ? `mods:${b.group}` : b.kind));
const block = <K extends ViewBlock['kind']>(blocks: ViewBlock[], kind: K) =>
  blocks.find((b): b is Extract<ViewBlock, { kind: K }> => b.kind === kind);

describe('itemView on every item fixture', () => {
  it.each(listFixturePairs('poe1', 'items'))('%s keeps every parsed mod exactly once', (name) => {
    const item = fixture(name);
    const view = itemView(item);
    const mods = view.blocks.flatMap((b) => (b.kind === 'mods' ? b.mods : []));
    expect(mods).toHaveLength(item.modifiers.length);
    expect(new Set(mods)).toEqual(new Set(item.modifiers));
    expect(view).toMatchObject({ baseType: item.baseType, name: item.name, rarity: item.rarity });
  });
});

describe('itemView blocks per item type', () => {
  it.each<[name: string, blocks: string[]]>([
    [
      'syn-rare-body-armour',
      [
        'properties',
        'requirements',
        'sockets',
        'itemLevel',
        'mods:implicit',
        'mods:explicit',
        'flags',
      ],
    ],
    [
      'syn-rare-ring-advanced',
      ['requirements', 'itemLevel', 'mods:implicit', 'mods:explicit', 'flags'],
    ],
    ['syn-unique-goldrim', ['properties', 'requirements', 'itemLevel', 'mods:explicit']],
    ['syn-unique-tabula-rasa', ['sockets', 'itemLevel', 'note']],
    ['syn-gem-arc', ['properties', 'requirements', 'description']],
    ['syn-currency-divine', ['properties', 'description']],
    ['syn-rare-map', ['properties', 'itemLevel', 'mods:explicit']],
  ])('%s', (name, expected) => {
    expect(kinds(itemView(fixture(name)).blocks)).toEqual(expected);
  });

  it('marks augmented values and keeps the label', () => {
    const props = block(itemView(fixture('syn-rare-body-armour')).blocks, 'properties');
    expect(props?.lines).toEqual([
      { label: 'Quality', value: '+20%', augmented: true },
      { label: 'Armour', value: '1022', augmented: true },
    ]);
  });

  it('map: tier, quantity, rarity and pack size as properties', () => {
    const props = block(itemView(fixture('syn-rare-map')).blocks, 'properties');
    expect(props?.lines.map((l) => [l.label, l.value])).toEqual([
      ['Map Tier', '16'],
      ['Item Quantity', '+72%'],
      ['Item Rarity', '+40%'],
      ['Monster Pack Size', '+25%'],
    ]);
  });

  it('gem: tag line without a label, stats, requirements text, no usage hint', () => {
    const view = itemView(fixture('syn-gem-arc'));
    const props = block(view.blocks, 'properties');
    expect(props?.lines[0]).toEqual({
      label: null,
      value: 'Spell, Lightning, Chaining',
      augmented: false,
    });
    expect(props?.lines).toContainEqual({ label: 'Level', value: '20 (Max)', augmented: false });
    expect(block(view.blocks, 'requirements')?.text).toBe('Requires Level 70, 155 Int');
    const text = view.blocks.flatMap((b) => (b.kind === 'description' ? b.lines : []));
    expect(text.join(' ')).toMatch(/^An arc of lightning/);
    expect(text.join(' ')).not.toMatch(/Place into/);
  });

  it('advanced ring: tiers + names on explicit mods, crafted grouped with explicit', () => {
    const all = itemView(fixture('syn-rare-ring-advanced')).blocks.flatMap((b) =>
      b.kind === 'mods' && b.group === 'explicit' ? b.mods : [],
    );
    expect(all[0]).toMatchObject({ name: 'Rotund', tier: 3 });
    expect(all.at(-1)).toMatchObject({ source: 'crafted' });
  });

  it('normal and magic items (inline synthetic text)', () => {
    const normal = parseItem(
      [
        'Item Class: Rings',
        'Rarity: Normal',
        'Iron Ring',
        '--------',
        'Item Level: 1',
        '--------',
        'Adds 1 to 4 Physical Damage to Attacks (implicit)',
      ].join('\n'),
      'poe1',
    );
    const magic = parseItem(
      [
        'Item Class: Rings',
        'Rarity: Magic',
        'Rotund Iron Ring of the Whelpling',
        '--------',
        'Item Level: 30',
        '--------',
        '+60 to maximum Life',
        '+10% to Fire Resistance',
      ].join('\n'),
      'poe1',
    );
    if (!normal || !magic) throw new Error('must parse');
    expect(kinds(itemView(normal).blocks)).toEqual(['itemLevel', 'mods:implicit']);
    expect(kinds(itemView(magic).blocks)).toEqual(['itemLevel', 'mods:explicit']);
    expect(itemView(magic).name).toBeNull();
  });

  // A section that is at least half 'Label: value' lines is a property section for the parser too,
  // so this uses one colon line out of three.
  it('a mod with a colon stays a mod (not a property section)', () => {
    const item = parseItem(
      [
        'Item Class: Rings',
        'Rarity: Magic',
        'Iron Ring of Fire',
        '--------',
        'Item Level: 30',
        '--------',
        'Trigger: Level 10 Fire Burst on Kill',
        '+10% to Cold Resistance',
        '+10% to Fire Resistance',
      ].join('\n'),
      'poe1',
    );
    if (!item) throw new Error('must parse');
    expect(kinds(itemView(item).blocks)).toEqual(['itemLevel', 'mods:explicit']);
  });

  it('CRLF input, unidentified + mirrored flags', () => {
    const item = parseItem(
      [
        'Item Class: Rings',
        'Rarity: Rare',
        'Ruby Ring',
        '--------',
        'Item Level: 80',
        '--------',
        'Unidentified',
        '--------',
        'Mirrored',
      ].join('\r\n'),
      'poe1',
    );
    if (!item) throw new Error('must parse');
    const view = itemView(item);
    expect(view.baseType).toBe('Ruby Ring');
    expect(block(view.blocks, 'flags')?.flags).toEqual(['Unidentified', 'Mirrored']);
  });

  it('divination card: stack size + description text', () => {
    const item = parseItem(
      [
        'Item Class: Divination Cards',
        'Rarity: Divination Card',
        'The Doctor',
        '--------',
        'Stack Size: 1/8',
        '--------',
        'Headhunter',
        'Leather Belt',
        '--------',
        'A synthetic flavour line.',
      ].join('\n'),
      'poe1',
    );
    if (!item) throw new Error('must parse');
    expect(kinds(itemView(item).blocks)).toEqual(['properties', 'description', 'description']);
  });
});
