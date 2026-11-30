import { describe, expect, it } from 'vitest';
import { ninjaLeagueSlug, ninjaPageUrl } from './ninja-links';

describe('ninjaLeagueSlug', () => {
  it.each([
    ['Standard', 'standard'],
    ['Hardcore', 'hardcore'],
    ['Covens', 'covens'],
    ['Hardcore Covens', 'covenshc'],
  ])('%s → %s', (league, slug) => expect(ninjaLeagueSlug(league)).toBe(slug));

  it.each(['SSF Covens', 'HC SSF Covens', 'Ruthless Covens', ''])('%s → null', (league) =>
    expect(ninjaLeagueSlug(league)).toBeNull(),
  );
});

describe('ninjaPageUrl', () => {
  it('builds item pages from detailsId (currency + unique, verified 2026-11-22)', () => {
    expect(ninjaPageUrl('poe1', 'Standard', 'Currency', 'divine-orb')).toBe(
      'https://poe.ninja/poe1/economy/standard/currency/divine-orb',
    );
    expect(ninjaPageUrl('poe1', 'Standard', 'UniqueArmour', 'demigods-beacon-golden-flame')).toBe(
      'https://poe.ninja/poe1/economy/standard/unique-armours/demigods-beacon-golden-flame',
    );
    expect(ninjaPageUrl('poe1', 'Hardcore Covens', 'Currency', 'divine-orb')).toBe(
      'https://poe.ninja/poe1/economy/covenshc/currency/divine-orb',
    );
  });

  it('falls back to the category page without a detailsId', () => {
    expect(ninjaPageUrl('poe1', 'Covens', 'DivinationCard', null)).toBe(
      'https://poe.ninja/poe1/economy/covens/divination-cards',
    );
  });

  it('gives null for PoE2 and leagues poe.ninja does not list', () => {
    expect(ninjaPageUrl('poe2', 'Standard', 'Currency', 'divine-orb')).toBeNull();
    expect(ninjaPageUrl('poe1', 'SSF Standard', 'Currency', 'divine-orb')).toBeNull();
  });
});
