import { describe, expect, it } from 'vitest';
import { buyersHere, playerInsight, tradeStatus } from './open-tab';

const day = (ms: number) => `day ${ms}`;

describe('tradeStatus', () => {
  it('says what each side waits for', () => {
    expect(tradeStatus({ direction: 'incoming', state: 'new' }, true)).toEqual({
      text: 'waiting for your invite',
      here: false,
    });
    expect(tradeStatus({ direction: 'outgoing', state: 'new' }, true).text).toBe(
      'you whispered, waiting for an invite',
    );
  });

  it('names the hideout only when the player is in one', () => {
    expect(tradeStatus({ direction: 'incoming', state: 'in-area' }, true)).toEqual({
      text: 'in your hideout',
      here: true,
    });
    expect(tradeStatus({ direction: 'incoming', state: 'in-area' }, false).text).toBe(
      'in your area',
    );
  });
});

describe('buyersHere', () => {
  it('counts each buyer in the area or at the trade window once', () => {
    expect(
      buyersHere([
        { direction: 'incoming', state: 'in-area', player: 'A' },
        { direction: 'incoming', state: 'trading', player: 'A' },
        { direction: 'incoming', state: 'trading', player: 'B' },
        { direction: 'incoming', state: 'new', player: 'C' },
        { direction: 'outgoing', state: 'in-area', player: 'D' },
      ]),
    ).toBe(2);
  });
});

describe('playerInsight', () => {
  const history = [
    { direction: 'incoming' as const, player: 'A', finishedAt: 10 },
    { direction: 'incoming' as const, player: 'A', finishedAt: 30 },
    { direction: 'outgoing' as const, player: 'B', finishedAt: 20 },
    { direction: 'incoming' as const, player: 'C', finishedAt: 5 },
  ];

  it('counts earlier trades the same way round, with the latest day', () => {
    expect(playerInsight({ direction: 'incoming', player: 'A' }, history, day)).toBe(
      'Bought from you twice before, last on day 30.',
    );
  });

  it('falls back to trades the other way round, then to the first trade', () => {
    expect(playerInsight({ direction: 'incoming', player: 'B' }, history, day)).toBe(
      'Sold to you once before, last on day 20.',
    );
    expect(playerInsight({ direction: 'outgoing', player: 'Z' }, history, day)).toBe(
      'First trade with Z.',
    );
  });
});
