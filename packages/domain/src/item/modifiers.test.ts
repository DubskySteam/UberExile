import { describe, expect, it } from 'vitest';
import { parseItem } from './index';

// Modifier edge cases not covered by the fixture pairs.
const parse = (rarity: string, ...sections: string[]) =>
  parseItem(
    [`Item Class: Rings\nRarity: ${rarity}\nX\nIron Ring`, ...sections].join('\n--------\n'),
    'poe1',
  );

describe('parseItem (poe1) modifiers', () => {
  it('maps every source tag and strips it from the text', () => {
    const item = parse(
      'Rare',
      'Item Level: 80',
      '40% increased Elemental Damage (enchant)',
      '+10 to Strength (fractured)\n+20 to Dexterity (crafted)\n+5 to Intelligence',
    );
    expect(item?.modifiers).toEqual([
      { source: 'enchant', text: '40% increased Elemental Damage' },
      { source: 'fractured', text: '+10 to Strength' },
      { source: 'crafted', text: '+20 to Dexterity' },
      { source: 'explicit', text: '+5 to Intelligence' },
    ]);
  });

  it('reads magic item mods and the unidentified flag', () => {
    const item = parse('Magic', 'Item Level: 1', '+8 to maximum Life', 'Unidentified');
    expect(item?.modifiers).toEqual([{ source: 'explicit', text: '+8 to maximum Life' }]);
    expect(item?.flags).toEqual({ corrupted: false, mirrored: false, unidentified: true });
  });

  it('reads several flags in one section and ignores influence lines', () => {
    const item = parse(
      'Rare',
      '+1 to Level of Socketed Gems',
      'Shaper Item',
      'Corrupted\nMirrored',
    );
    expect(item?.modifiers).toHaveLength(1);
    expect(item?.flags).toEqual({ corrupted: true, mirrored: true, unidentified: false });
  });

  it('strips negative roll ranges and skips reminder text in the advanced view', () => {
    const item = parse(
      'Rare',
      '{ Suffix Modifier "of Dread" (Tier: 2) — Speed }\n-3(-4--2)% to Cold Resistance\n(Reminder text here)',
    );
    expect(item?.modifiers).toEqual([
      { source: 'explicit', text: '-3% to Cold Resistance', tier: 2, name: 'of Dread' },
    ]);
  });

  it('applies one advanced header to every line of a hybrid mod', () => {
    const item = parse(
      'Rare',
      '{ Prefix Modifier "Hybrid" (Tier: 1) }\n+10 to Armour\n+5 to maximum Life',
    );
    expect(item?.modifiers.map((m) => m.name)).toEqual(['Hybrid', 'Hybrid']);
  });

  it('keeps a unique with no mods empty (flavour text only)', () => {
    expect(parse('Unique', 'Item Level: 70', 'Some flavour text.')?.modifiers).toEqual([]);
  });

  it('keeps the mods of a unique without flavour text', () => {
    const item = parse(
      'Unique',
      '+12% to all Elemental Resistances (implicit)',
      '+40 to maximum Life',
    );
    expect(item?.modifiers.map((m) => m.text)).toEqual([
      '+12% to all Elemental Resistances',
      '+40 to maximum Life',
    ]);
  });

  it('does not drop a mod section because one line has a colon', () => {
    const mods = parse(
      'Rare',
      '+20 to Strength\nTriggers Level 20 Spell: Summon\n+5 to Dexterity',
    )?.modifiers;
    expect(mods).toHaveLength(3);
  });

  it('skips flask property lines and keeps flask mods', () => {
    const item = parse(
      'Magic',
      'Recovers 1800 Life over 3.00 Seconds\nConsumes 15 of 45 Charges on use\nCurrently has 45 Charges',
      'Item Level: 80',
      '50% increased Life Recovery rate',
    );
    expect(item?.modifiers.map((m) => m.text)).toEqual(['50% increased Life Recovery rate']);
  });

  it('keeps only tagged lines on normal items', () => {
    const item = parse('Normal', '+15 to maximum Life (implicit)\nSome description text');
    expect(item?.modifiers).toEqual([{ source: 'implicit', text: '+15 to maximum Life' }]);
  });

  it('reads the source from the advanced header but not from the quoted name', () => {
    const item = parse(
      'Rare',
      '{ Prefix Modifier "Crafted Edge" (Tier: 1) }\n+10 to Armour\n{ Enchant Modifier }\n+1 to Level of Socketed Gems',
    );
    expect(item?.modifiers.map((m) => m.source)).toEqual(['explicit', 'enchant']);
  });

  it('keeps fully parenthesised lines outside the advanced view', () => {
    expect(parse('Rare', '(Some odd mod line)')?.modifiers).toHaveLength(1);
  });

  it('gives no mods for currency, gems and cards', () => {
    expect(parse('Divination Card', 'Stack Size: 1/5', 'Some reward text')?.modifiers).toEqual([]);
  });

  it('reads the note and leaves it null when absent', () => {
    expect(parse('Rare', 'Note: ~b/o 5 divine')?.note).toBe('~b/o 5 divine');
    expect(parse('Rare', 'Item Level: 1')?.note).toBeNull();
  });
});
