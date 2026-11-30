import { describe, expect, it } from 'vitest';
import type { GameId } from '../game';
import { listFixturePairs, readFixture } from '../test-utils/fixtures';
import { parseItem } from './parse';
import { itemToText } from './text';

// Only syn-* item fixtures exist so far (see view.test.ts).
const cases: [GameId, string][] = (['poe1', 'poe2'] as const).flatMap((game) =>
  listFixturePairs(game, 'items').map((name): [GameId, string] => [game, name]),
);

describe('itemToText', () => {
  it('has item fixtures to check', () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  it.each(cases)('%s/%s round-trips through parseItem', (game, name) => {
    const item = parseItem(readFixture(game, 'items', `${name}.txt`), game);
    expect(item).not.toBeNull();
    if (!item) return;
    expect(parseItem(itemToText(item), game)).toEqual(item);
  });

  it('separates sections with the in-game separator', () => {
    expect(
      itemToText({ sections: [['Rarity: Currency', 'Divine Orb'], ['Stack Size: 1/10']] }),
    ).toBe('Rarity: Currency\nDivine Orb\n--------\nStack Size: 1/10');
  });
});
