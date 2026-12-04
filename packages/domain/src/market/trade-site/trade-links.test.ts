import { describe, expect, it } from 'vitest';
import type { ItemRarity, ParsedItem } from '../../item';
import { tradeExchangeUrl, tradeSearchUrl } from './trade-links';

// Synthetic items (only the fields the builder reads matter).
function item(rarity: ItemRarity | null, baseType: string, name: string | null = null): ParsedItem {
  return {
    game: 'poe1',
    itemClass: null,
    rarity,
    name,
    baseType,
    itemLevel: null,
    quality: null,
    gemLevel: null,
    stackSize: null,
    requirements: {} as ParsedItem['requirements'],
    sockets: null,
    modifiers: [],
    flags: { corrupted: false, mirrored: false, unidentified: false },
    note: null,
    sections: [],
  };
}

const query = (url: string | null) => {
  if (!url) throw new Error('no url');
  return JSON.parse(decodeURIComponent(new URL(url).search.slice(3))) as unknown;
};

describe('tradeSearchUrl', () => {
  it('builds the browser-verified unique search URL (2026-11-26)', () => {
    expect(tradeSearchUrl('poe1', 'Standard', item('Unique', 'Simple Robe', 'Tabula Rasa'))).toBe(
      'https://www.pathofexile.com/trade/search/Standard?q=%7B%22query%22%3A%7B%22status%22%3A%7B%22option%22%3A%22available%22%7D%2C%22name%22%3A%22Tabula%20Rasa%22%2C%22type%22%3A%22Simple%20Robe%22%7D%7D',
    );
  });

  it('sends known currency to the browser-verified exchange URL', () => {
    expect(tradeSearchUrl('poe1', 'Standard', item('Currency', 'Divine Orb'))).toBe(
      'https://www.pathofexile.com/trade/exchange/Standard?q=%7B%22exchange%22%3A%7B%22status%22%3A%7B%22option%22%3A%22online%22%7D%2C%22have%22%3A%5B%22chaos%22%5D%2C%22want%22%3A%5B%22divine%22%5D%7D%7D',
    );
  });

  it('prices Chaos Orb in divine instead of chaos → chaos', () => {
    expect(query(tradeSearchUrl('poe1', 'Standard', item('Currency', 'Chaos Orb')))).toEqual({
      exchange: { status: { option: 'online' }, have: ['divine'], want: ['chaos'] },
    });
  });

  it('encodes league ids with spaces', () => {
    const url = tradeSearchUrl('poe1', 'Hardcore Covens', item('Currency', 'Divine Orb'));
    expect(url).toMatch(/^https:\/\/www\.pathofexile\.com\/trade\/exchange\/Hardcore%20Covens\?q=/);
  });

  it('searches unknown currency, cards and gems by type', () => {
    for (const it of [
      item('Currency', 'Stacked Deck'),
      item('Divination Card', 'The Doctor'),
      item('Gem', 'Arc'),
    ]) {
      expect(query(tradeSearchUrl('poe1', 'Standard', it))).toEqual({
        query: { status: { option: 'available' }, type: it.baseType },
      });
    }
  });

  it('gives null for rare/magic/normal, nameless uniques, PoE2 and empty leagues', () => {
    expect(
      tradeSearchUrl('poe1', 'Standard', item('Rare', 'Simple Robe', 'Doom Shell')),
    ).toBeNull();
    expect(tradeSearchUrl('poe1', 'Standard', item('Magic', 'Simple Robe'))).toBeNull();
    expect(tradeSearchUrl('poe1', 'Standard', item('Normal', 'Simple Robe'))).toBeNull();
    expect(tradeSearchUrl('poe1', 'Standard', item('Unique', 'Simple Robe'))).toBeNull();
    expect(tradeSearchUrl('poe2', 'Standard', item('Currency', 'Divine Orb'))).toBeNull();
    expect(tradeSearchUrl('poe1', ' ', item('Currency', 'Divine Orb'))).toBeNull();
    expect(tradeSearchUrl('poe1', 'SSF Standard', item('Currency', 'Divine Orb'))).toBeNull();
    expect(tradeSearchUrl('poe1', 'Standard', item(null, 'Simple Robe'))).toBeNull();
  });
});

describe('tradeExchangeUrl', () => {
  it('defaults to paying chaos', () => {
    expect(query(tradeExchangeUrl('poe1', 'Standard', 'exalted'))).toEqual({
      exchange: { status: { option: 'online' }, have: ['chaos'], want: ['exalted'] },
    });
  });
});
