import { describe, expect, it } from 'vitest';
import { TRADE_SITE_SUPPORT } from './games';
import { tradeExchangeUrl, tradeQueryUrl } from './trade-links';
import { tradeCategoryFor } from './trade-options';

describe('trade site per game', () => {
  it('supports item search and links for both games', () => {
    expect(TRADE_SITE_SUPPORT.poe1).toMatchObject({ itemSearch: true, pageRealm: null });
    expect(TRADE_SITE_SUPPORT.poe2).toMatchObject({ itemSearch: true, pageRealm: 'poe2' });
  });

  it('puts the realm into PoE2 page links only', () => {
    expect(tradeExchangeUrl('poe2', 'Standard', 'divine')).toMatch(
      /^https:\/\/www\.pathofexile\.com\/trade2\/exchange\/poe2\/Standard\?q=/,
    );
    expect(tradeQueryUrl('poe2', 'Standard', { query: {} })).toMatch(
      /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/Standard\?q=/,
    );
    expect(tradeQueryUrl('poe1', 'Standard', { query: {} })).toMatch(
      /^https:\/\/www\.pathofexile\.com\/trade\/search\/Standard\?q=/,
    );
  });

  it('maps item classes per game', () => {
    expect(tradeCategoryFor('poe2', 'Crossbows')).toBe('weapon.crossbow');
    expect(tradeCategoryFor('poe1', 'Crossbows')).toBeNull();
    expect(tradeCategoryFor('poe2', 'Jewels')).toBe('jewel');
    expect(tradeCategoryFor('poe1', 'Jewels')).toBe('jewel.base');
  });

  it('maps the PoE2 1.0 shield classes to the one shield category', () => {
    for (const itemClass of ['Crest Shields', 'Targes', 'Tower Shields', 'Shields']) {
      expect(tradeCategoryFor('poe2', itemClass)).toBe('armour.shield');
    }
  });
});
