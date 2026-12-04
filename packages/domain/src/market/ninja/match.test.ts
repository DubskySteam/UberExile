import { describe, expect, it } from 'vitest';
import { type ParsedItem, parseItem } from '../../item';
import { readFixture } from '../../test-utils/fixtures';
import { matchItem, matchItemAcross, ninjaTypesFor, type PriceMatch } from './match';
import {
  type NinjaOverview,
  type NinjaType,
  parseExchangeOverview,
  parseStashOverview,
} from './ninja';

// Items: syn-* clipboard fixtures (+ inline syn texts below). Prices: recorded poe.ninja Standard data.

function overview(file: string, type: NinjaType): NinjaOverview {
  const raw: unknown = JSON.parse(readFixture('poe1', 'market', file));
  const parsed = file.includes('exchange') ? parseExchangeOverview(raw) : parseStashOverview(raw);
  return { game: 'poe1', league: 'Standard', type, ...parsed, fetchedAt: '2026-11-21T00:00:00Z' };
}
const CURRENCY = overview('real-exchange-currency-standard.json', 'Currency');
const FRAGMENT = overview('real-exchange-fragment-standard.json', 'Fragment');
const CARDS = overview('real-exchange-divination-standard.json', 'DivinationCard');
const ARMOUR = overview('rec-stash-unique-armour-standard.json', 'UniqueArmour');
const GEMS = overview('rec-stash-skill-gem-standard.json', 'SkillGem');
const MAPS = overview('rec-stash-map-standard.json', 'Map');

function item(text: string): ParsedItem {
  const parsed = parseItem(text, 'poe1');
  if (!parsed) throw new Error(`not an item:\n${text}`);
  return parsed;
}
const fixtureItem = (name: string) => item(readFixture('poe1', 'items', `${name}.txt`));
const syn = (...lines: string[]) => item(lines.join('\n'));

const CARD = syn(
  'Item Class: Divination Cards',
  'Rarity: Divination Card',
  'Baited Expectations',
  '--------',
  'Stack Size: 3/8',
);
const FRAGMENT_ITEM = syn('Item Class: Map Fragments', 'Rarity: Normal', 'Blazing Fragment');
const CORRUPT_ARC = syn(
  'Item Class: Skill Gems',
  'Rarity: Gem',
  'Arc',
  '--------',
  'Level: 21 (Max)',
  'Quality: +23% (augmented)',
  '--------',
  'Corrupted',
);
const LOW_Q_ARC = syn(
  'Item Class: Skill Gems',
  'Rarity: Gem',
  'Arc',
  '--------',
  'Level: 20 (Max)',
  'Quality: +5% (augmented)',
);
const VAAL_TEMPLE = syn(
  'Item Class: Maps',
  'Rarity: Normal',
  'Vaal Temple Map',
  '--------',
  'Map Tier: 16',
);
const UNID_UNIQUE = syn(
  'Item Class: Body Armours',
  'Rarity: Unique',
  'Simple Robe',
  '--------',
  'Unidentified',
);

const price = (m: PriceMatch) =>
  m.ok ? [m.entry.id, m.quote.chaos, m.quantity, m.confidence] : m.reason;

describe('matchItem: table per category', () => {
  it.each([
    ['currency stack (divine)', fixtureItem('syn-currency-divine'), CURRENCY, ['divine', 838.3]],
    ['divination card (per card, stack 3)', CARD, CARDS, ['baited-expectations', 30.5, 3]],
    ['fragment', FRAGMENT_ITEM, FRAGMENT, ['blazing-fragment']],
    [
      '6-link unique',
      fixtureItem('syn-unique-tabula-rasa'),
      ARMOUR,
      ['tabula-rasa-simple-robe-6l', 5, 1],
    ],
    ['unlinked unique', fixtureItem('syn-unique-goldrim'), ARMOUR, ['goldrim-leather-cap', 3, 1]],
    ['gem 20/20', fixtureItem('syn-gem-arc'), GEMS, ['arc-20-20', 100, 1]],
    ['corrupted gem 21/23c', CORRUPT_ARC, GEMS, ['arc-21-23c', 4275, 1]],
    ['gem below a quality bucket → no-quality variant', LOW_Q_ARC, GEMS, ['arc-20', 68, 1]],
    [
      'map by name, newest generation (unverified rule)',
      VAAL_TEMPLE,
      MAPS,
      ['vaal-temple-map-t0-gen-23', 42, 1, 'low'],
    ],
  ] as const)('%s', (_label, it_, ov, expected) => {
    const result = price(matchItem(it_, ov));
    expect(Array.isArray(result) ? result.slice(0, expected.length) : result).toEqual(expected);
  });

  it.each([
    ['rare armour', fixtureItem('syn-rare-body-armour'), ARMOUR, 'not-priceable'],
    ['rare ring', fixtureItem('syn-rare-ring-advanced'), ARMOUR, 'not-priceable'],
    ['unidentified unique', UNID_UNIQUE, ARMOUR, 'unidentified'],
    ['unique missing from the overview', fixtureItem('syn-unique-goldrim'), GEMS, 'not-found'],
    [
      'synthetic Strand map (no such entry in current data)',
      fixtureItem('syn-rare-map'),
      MAPS,
      'not-found',
    ],
  ] as const)('%s → %s', (_label, it_, ov, reason) => {
    expect(matchItem(it_, ov)).toEqual({ ok: false, reason });
  });

  it('5-link Shavronne picks the 5L line, not the 6L or unlinked one', () => {
    const shav = syn(
      'Item Class: Body Armours',
      'Rarity: Unique',
      "Shavronne's Wrappings",
      "Occultist's Vestment",
      '--------',
      'Sockets: B-B-B-B-B B',
    );
    expect(price(matchItem(shav, ARMOUR))).toEqual([
      'shavronnes-wrappings-occultists-vestment-5l',
      52.4,
      1,
      'high',
    ]);
  });

  it('quotes carry the divine value and the snapshot', () => {
    const m = matchItem(fixtureItem('syn-unique-tabula-rasa'), ARMOUR);
    if (!m.ok) throw new Error('expected a match');
    expect(m.quote).toMatchObject({ source: 'poe.ninja', league: 'Standard', listings: 1034 });
    expect(m.quote.divine).toBeCloseTo(0.01, 6);
  });
});

describe('ninjaTypesFor / matchItemAcross', () => {
  it('maps categories to overview types', () => {
    expect(ninjaTypesFor(fixtureItem('syn-unique-goldrim'), 'poe1')).toEqual(['UniqueArmour']);
    expect(ninjaTypesFor(fixtureItem('syn-gem-arc'), 'poe1')).toEqual(['SkillGem']);
    expect(ninjaTypesFor(fixtureItem('syn-currency-divine'), 'poe1')[0]).toBe('Currency');
    expect(ninjaTypesFor(fixtureItem('syn-rare-body-armour'), 'poe1')).toEqual([]);
  });

  it('empty overview list: priceable → not-found, rare → not-priceable', () => {
    expect(matchItemAcross(fixtureItem('syn-unique-goldrim'), [])).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(matchItemAcross(fixtureItem('syn-rare-body-armour'), [])).toEqual({
      ok: false,
      reason: 'not-priceable',
    });
  });

  it('tries overviews in order and stops at the first match', () => {
    const goldrim = fixtureItem('syn-unique-goldrim');
    expect(price(matchItemAcross(goldrim, [GEMS, ARMOUR]))).toEqual([
      'goldrim-leather-cap',
      3,
      1,
      'high',
    ]);
    expect(matchItemAcross(goldrim, [GEMS])).toEqual({ ok: false, reason: 'not-found' });
    expect(matchItemAcross(fixtureItem('syn-rare-body-armour'), [ARMOUR])).toEqual({
      ok: false,
      reason: 'not-priceable',
    });
  });
});

describe('matchItem: gems between listed levels', () => {
  const arc = (level: number, ...extra: string[]) =>
    syn('Item Class: Skill Gems', 'Rarity: Gem', 'Arc', '--------', `Level: ${level}`, ...extra);

  it('prices a level-13 gem as the highest listed level below it, with low confidence', () => {
    const result = matchItem(arc(13), GEMS);
    expect(price(result)).toEqual(['arc-1', 1, 1, 'low']);
    expect(result.ok && result.gemLevelUsed).toBe(1);
  });

  it('keeps the quality bucket rule at the fallback level', () => {
    expect(price(matchItem(arc(13, 'Quality: +20% (augmented)'), GEMS))).toEqual([
      'arc-1-20',
      6.4,
      1,
      'low',
    ]);
  });

  it('uses the exact line when the level is listed', () => {
    const result = matchItem(fixtureItem('syn-gem-arc'), GEMS);
    expect(price(result)).toEqual(['arc-20-20', 100, 1, 'high']);
    expect(result.ok && result.gemLevelUsed).toBeUndefined();
  });

  it('never prices a corrupted gem from an uncorrupted line', () => {
    // Below level 20 Arc has only one corrupted line (1/23c); the uncorrupted `arc-1` must lose.
    expect(price(matchItem(arc(13, '--------', 'Corrupted'), GEMS))).toEqual([
      'arc-1-23c',
      3.8,
      1,
      'low',
    ]);
  });
});
