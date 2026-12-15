import { describe, expect, it } from 'vitest';
import { INITIAL_TRADE_STATE, OVERLAY_TRADES, panelCards, tradeReducers } from './state';

describe('panelCards', () => {
  const open = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

  it('shows the newest up to the limit and counts the rest', () => {
    expect(panelCards(open, 3)).toEqual({ shown: ['a', 'b', 'c'], more: 4 });
    expect(panelCards(open.slice(0, 2), 3)).toEqual({ shown: ['a', 'b'], more: 0 });
  });

  it('keeps the limit inside the setting range', () => {
    expect(panelCards(open, 0).shown).toHaveLength(OVERLAY_TRADES.min);
    expect(panelCards([...open, ...open], 99).shown).toHaveLength(OVERLAY_TRADES.max);
  });
});

describe('setOverlay', () => {
  it('stores the limit and filter and leaves the state alone when they did not change', () => {
    const next = tradeReducers.setOverlay(INITIAL_TRADE_STATE, { trades: 3, filter: 'selling' });
    expect(next.overlayTrades).toBe(3);
    expect(next.overlayFilter).toBe('selling');
    expect(tradeReducers.setOverlay(next, { trades: 3, filter: 'selling' })).toBe(next);
    expect(tradeReducers.setOverlay(next, { trades: 3, filter: 'buying' }).overlayFilter).toBe(
      'buying',
    );
  });
});
