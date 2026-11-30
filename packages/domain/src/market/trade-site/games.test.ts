import { describe, expect, it } from 'vitest';
import { TRADE_SITE_SUPPORT } from './games';
import { tradeExchangeUrl, tradeQueryUrl } from './trade-links';
import { tradeCategoryFor } from './trade-options';

describe('trade site per game', () => {
  it('supports item search and links for PoE1 only', () => {
    expect(TRADE_SITE_SUPPORT.poe1).toMatchObject({ itemSearch: true });
    expect(TRADE_SITE_SUPPORT.poe1.pageBase).not.toBeNull();
    expect(TRADE_SITE_SUPPORT.poe2).toEqual({ pageBase: null, itemSearch: false });
  });

  it('builds no links or categories for PoE2', () => {
    expect(tradeExchangeUrl('poe2', 'Standard', 'divine')).toBeNull();
    expect(tradeQueryUrl('poe2', 'Standard', { query: {} })).toBeNull();
    expect(tradeCategoryFor('poe2', 'Daggers')).toBeNull();
    expect(tradeCategoryFor('poe1', 'Daggers')).not.toBeNull();
  });
});
