import { describe, expect, it } from 'vitest';
import { parseLogEvent } from '../log';
import { listFixturePairs, readExpected, readFixture } from '../test-utils/fixtures';
import { currencyId, currencyName, parseTradeWhisper, type TradeRequest } from './index';

// Fixture harness: whispers/<name>.txt has one whisper text per line; expected = one entry per line.
for (const game of ['poe1', 'poe2'] as const) {
  describe.each(listFixturePairs(game, 'whispers'))(`${game} whisper fixture %s`, (name) => {
    it('parses every whisper as expected', () => {
      const lines = readFixture(game, 'whispers', `${name}.txt`)
        .split('\n')
        .filter((l) => l.trim().length > 0);
      const expected = readExpected<(TradeRequest | null)[]>(game, 'whispers', name);
      expect(lines.map((l) => parseTradeWhisper(l, game))).toEqual(expected);
    });
  });
}

describe('parseTradeWhisper', () => {
  it('parses a guild-tagged sender from the log fixture', () => {
    const line = readFixture('poe1', 'logs', 'syn-basic.txt')
      .split('\n')
      .find((l) => l.includes('<GLD>'));
    const parsed = parseLogEvent(line ?? '', 'poe1');
    if (parsed?.event.type !== 'whisper.received') throw new Error('expected a whisper');
    expect(parsed.event.guild).toBe('GLD');
    expect(parseTradeWhisper(parsed.event.text, 'poe1')).toMatchObject({
      kind: 'bulk',
      want: { amount: 100, currency: 'chaos' },
      offer: { amount: 1, currency: 'divine' },
    });
  });

  it('tolerates CR, BOM and trailing spaces', () => {
    const text =
      '﻿Hi, I would like to buy your Goldrim Leather Cap listed for 2 chaos in Standard  \r';
    expect(parseTradeWhisper(text, 'poe1')).toMatchObject({
      league: 'Standard',
      price: { amount: 2 },
    });
  });

  it('stash-less item whisper: the whole rest is the league (documented limitation)', () => {
    const text =
      'Hi, I would like to buy your Goldrim Leather Cap listed for 1 chaos in Standard ty';
    expect(parseTradeWhisper(text, 'poe1')).toMatchObject({ league: 'Standard ty', note: null });
  });

  it('poe2 shares the poe1 bulk template (no PoE2 bulk whisper seen yet)', () => {
    const text = "Hi, I'd like to buy your 10 Exalted Orb for my 1 Divine Orb in Standard.";
    expect(parseTradeWhisper(text, 'poe2')).toMatchObject({
      kind: 'bulk',
      want: { amount: 10, currency: 'exalted' },
      offer: { amount: 1, currency: 'divine' },
    });
  });

  it('returns null for empty and non-trade text', () => {
    expect(parseTradeWhisper('', 'poe1')).toBeNull();
    expect(parseTradeWhisper('Hi, I would like to buy your', 'poe1')).toBeNull();
  });
});

describe('currency table', () => {
  it('maps ids and full names to the id', () => {
    expect(currencyId('chaos', 'poe1')).toBe('chaos');
    expect(currencyId('Chaos Orb', 'poe1')).toBe('chaos');
    expect(currencyId("jeweller's orb", 'poe1')).toBe('jewellers');
    expect(currencyId('Shiny Thing', 'poe1')).toBeNull();
    expect(currencyName('divine', 'poe1')).toBe('Divine Orb');
  });
});
