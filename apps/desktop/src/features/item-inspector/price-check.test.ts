import type { NinjaEntry, NinjaOverview, NinjaType } from '@uberexile/domain/market';
import { describe, expect, it, vi } from 'vitest';
import { inspectCopied, type PriceCheckDeps, priceItem, runPriceCheck } from './price-check';

// Synthetic clipboard texts and overview entries (shapes as in the recorded poe.ninja fixtures).
const TABULA = [
  'Item Class: Body Armours',
  'Rarity: Unique',
  'Tabula Rasa',
  'Simple Robe',
  '--------',
  'Sockets: W-W-W-W-W-W',
].join('\n');
const RARE = ['Item Class: Rings', 'Rarity: Rare', 'Doom Loop', 'Ruby Ring'].join('\n');
const DIVINE = [
  'Item Class: Stackable Currency',
  'Rarity: Currency',
  'Divine Orb',
  '--------',
  'Stack Size: 4/10',
].join('\n');

const entry = (over: Partial<NinjaEntry>): NinjaEntry => ({
  id: 'x',
  name: 'x',
  baseType: null,
  variant: null,
  links: null,
  gemLevel: null,
  gemQuality: null,
  chaos: 1,
  divine: null,
  listings: 100,
  sparkline: [0, 0, 0, 0, 0, 0, 10],
  ...over,
});
const overviewOf = (type: NinjaType, entries: NinjaEntry[]): NinjaOverview => ({
  game: 'poe1',
  league: 'Standard',
  type,
  divineChaos: 800,
  entries,
  fetchedAt: '2026-11-21T00:00:00Z',
});
const OVERVIEWS: Partial<Record<NinjaType, NinjaOverview>> = {
  UniqueArmour: overviewOf('UniqueArmour', [
    entry({
      id: 'tabula-rasa-simple-robe-6l',
      detailsId: 'tabula-rasa-simple-robe-6l',
      name: 'Tabula Rasa',
      baseType: 'Simple Robe',
      links: 6,
      chaos: 5,
    }),
  ]),
  Currency: overviewOf('Currency', [entry({ id: 'divine', name: 'Divine Orb', chaos: 800 })]),
};

function deps(
  text: string | null | Error,
  overviews = OVERVIEWS,
): PriceCheckDeps & { copies: boolean[] } {
  const copies: boolean[] = [];
  return {
    copies,
    copy: async (advanced) => {
      copies.push(advanced);
      if (text instanceof Error) throw text;
      return text;
    },
    game: () => 'poe1',
    league: () => 'Standard',
    overview: vi.fn(async (_g, _l, type: NinjaType) => {
      const o = overviews[type];
      if (!o) return overviewOf(type, []);
      return o;
    }),
    now: () => new Date('2026-11-21T12:00:00Z'),
  };
}

describe('runPriceCheck', () => {
  it('prices a 6-link unique with one copy', async () => {
    const d = deps(TABULA);
    const r = await runPriceCheck(d, false);
    expect(d.copies).toEqual([false]);
    expect(r).toMatchObject({ status: 'priced', title: 'Tabula Rasa', subtitle: 'Simple Robe' });
    expect(r.quote).toMatchObject({ chaos: 5, divine: 5 / 800, quantity: 1, confidence: 'high' });
    expect(r.quote?.points).toHaveLength(7);
    expect(r.quote?.ninjaUrl).toBe(
      'https://poe.ninja/poe1/economy/standard/unique-armours/tabula-rasa-simple-robe-6l',
    );
    expect(r.quote?.history).toEqual({
      type: 'UniqueArmour',
      detailsId: 'tabula-rasa-simple-robe-6l',
    });
  });

  it('uses the advanced copy when asked', async () => {
    const d = deps(TABULA);
    await runPriceCheck(d, true);
    expect(d.copies).toEqual([true]);
  });

  it('currency stacks report the quantity', async () => {
    const r = await runPriceCheck(deps(DIVINE), false);
    expect(r).toMatchObject({
      status: 'priced',
      title: 'Divine Orb',
      quote: { chaos: 800, quantity: 4 },
    });
  });

  it.each([
    ['rares are not priceable yet', RARE, /Not priceable yet/],
    ['nothing hovered', null, /Nothing copied/],
    ['clipboard is not an item', 'hello there', /not an item/],
  ])('%s', async (_label, text, message) => {
    const r = await runPriceCheck(deps(text), false);
    expect(r.status).toBe('unpriced');
    expect(r.message).toMatch(message);
  });

  it('missing entries say so for the league', async () => {
    const r = await runPriceCheck(deps(TABULA, {}), false);
    expect(r).toMatchObject({
      status: 'unpriced',
      message: 'No poe.ninja price for this item in Standard.',
    });
    expect(r.message).not.toMatch(/doesn't track/);
  });

  it('currency poe.ninja skips in a league is "not tracked", with a trade link', async () => {
    const wisdom = [
      'Item Class: Stackable Currency',
      'Rarity: Currency',
      'Scroll of Wisdom',
      '--------',
      'Stack Size: 12/40',
    ].join('\n');
    const r = await runPriceCheck(deps(wisdom, {}), false);
    expect(r.status).toBe('unpriced');
    expect(r.message).toBe(
      "poe.ninja doesn't track Scroll of Wisdom in Standard: it trades too rarely there. Check the trade site instead.",
    );
    expect(r.tradeUrl).toMatch(/^https:\/\/www\.pathofexile\.com\/trade\//);
  });

  it('a gem between listed levels carries the level its price is for', async () => {
    const gem = ['Item Class: Skill Gems', 'Rarity: Gem', 'Arc', '--------', 'Level: 13'].join(
      '\n',
    );
    const gems = {
      SkillGem: overviewOf('SkillGem', [
        entry({ id: 'arc-1', name: 'Arc', gemLevel: 1, chaos: 2 }),
      ]),
    };
    const r = await runPriceCheck(deps(gem, gems), false);
    expect(r).toMatchObject({
      status: 'priced',
      quote: { chaos: 2, confidence: 'low', gemLevelUsed: 1 },
    });
  });

  it('copy and network failures become an error popup', async () => {
    expect(await runPriceCheck(deps(new Error('game not running')), false)).toMatchObject({
      status: 'error',
      message: 'game not running',
    });
    const d = deps(TABULA);
    d.overview = async () => {
      throw new Error('poe.ninja unreachable');
    };
    expect(await runPriceCheck(d, false)).toMatchObject({
      status: 'error',
      message: 'poe.ninja unreachable',
    });
  });
});

describe('inspectCopied', () => {
  it('parses the item and never fetches a price', async () => {
    const d = deps(TABULA);
    const r = await inspectCopied(d, true);
    expect(d.copies).toEqual([true]);
    expect(d.overview).not.toHaveBeenCalled();
    expect(r).toMatchObject({ status: 'inspected', title: 'Tabula Rasa', subtitle: 'Simple Robe' });
    expect(r.item?.baseType).toBe('Simple Robe');
    expect(r.quote).toBeUndefined();
  });

  it('nothing copied / not an item / copy error carry no item', async () => {
    for (const text of [null, 'hello', new Error('game not running')]) {
      const d = deps(text);
      const r = await inspectCopied(d, false);
      expect(r.item).toBeUndefined();
      expect(r.status).not.toBe('inspected');
      expect(d.overview).not.toHaveBeenCalled();
    }
  });

  it('priceItem prices an inspected item and keeps it', async () => {
    const d = deps(DIVINE);
    const inspected = await inspectCopied(d, false);
    if (!inspected.item) throw new Error('missing item');
    const r = await priceItem(inspected.item, d);
    expect(r).toMatchObject({ status: 'priced', item: inspected.item });
    expect(r.quote?.quantity).toBe(4);
  });
});
