import { describe, expect, it } from 'vitest';
import type { FetchLike } from '../../net';
import { readFixture } from '../../test-utils/fixtures';
import { response } from '../../test-utils/http';
import {
  fetchTradeLeagues,
  isHardcoreLeague,
  isLeagueCacheFresh,
  LEAGUE_CACHE_TTL_MS,
  parseTradeLeagues,
  pickDefaultLeague,
  resolveLeague,
} from './leagues';

const poe1Json = JSON.parse(readFixture('poe1', 'trade', 'real-leagues.json'));
const poe2Json = JSON.parse(readFixture('poe2', 'trade', 'real-leagues.json'));
const L = (...ids: string[]) => ids.map((id) => ({ id, text: id }));

describe('parseTradeLeagues', () => {
  it('keeps PC realm leagues in API order (real PoE1 response)', () => {
    const ids = parseTradeLeagues('poe1', poe1Json).map((l) => l.id);
    expect(ids).toContain('Standard');
    expect(new Set(ids).size).toBe(ids.length); // xbox/sony duplicates dropped
  });

  it('reads the poe2 realm from the trade2 response', () => {
    expect(parseTradeLeagues('poe2', poe2Json).map((l) => l.id)).toContain('Standard');
    expect(parseTradeLeagues('poe1', poe2Json)).toEqual([]);
  });

  it('drops malformed entries and bodies', () => {
    expect(parseTradeLeagues('poe1', null)).toEqual([]);
    expect(parseTradeLeagues('poe1', { result: 'x' })).toEqual([]);
    const body = { result: [null, { id: '', realm: 'pc' }, { id: 'A', realm: 'pc' }, 3] };
    expect(parseTradeLeagues('poe1', body)).toEqual([{ id: 'A', text: 'A' }]);
  });
});

describe('pickDefaultLeague', () => {
  it('picks the temporary softcore league from real responses', () => {
    const d1 = pickDefaultLeague(parseTradeLeagues('poe1', poe1Json));
    expect(d1).not.toBe('Standard');
    expect(isHardcoreLeague(d1)).toBe(false);
    expect(d1).not.toMatch(/Ruthless/);
    expect(pickDefaultLeague(parseTradeLeagues('poe2', poe2Json))).not.toBe('Standard');
  });

  it('skips hardcore, HC and ruthless variants regardless of order', () => {
    const list = L(
      'Hardcore Covens',
      'HC Ruthless Covens',
      'Ruthless Covens',
      'Standard',
      'Covens',
    );
    expect(pickDefaultLeague(list)).toBe('Covens');
  });

  it('falls back to Standard between leagues or with no list', () => {
    expect(pickDefaultLeague(L('Standard', 'Hardcore', 'Ruthless', 'Hardcore Ruthless'))).toBe(
      'Standard',
    );
    expect(pickDefaultLeague([])).toBe('Standard');
  });
});

describe('resolveLeague', () => {
  const list = L('Covens', 'Hardcore Covens', 'Standard');
  it('keeps a choice that exists, or any choice when no list is known', () => {
    expect(resolveLeague('Hardcore Covens', list)).toBe('Hardcore Covens');
    expect(resolveLeague('Old League', [])).toBe('Old League');
  });
  it('uses the default for no choice or an ended league', () => {
    expect(resolveLeague(null, list)).toBe('Covens');
    expect(resolveLeague('Old League', list)).toBe('Covens');
    expect(resolveLeague(null, [])).toBe('Standard');
  });
});

describe('isLeagueCacheFresh', () => {
  it('is fresh for 24 h, not for future timestamps', () => {
    expect(isLeagueCacheFresh(1000, 1000 + LEAGUE_CACHE_TTL_MS - 1)).toBe(true);
    expect(isLeagueCacheFresh(1000, 1000 + LEAGUE_CACHE_TTL_MS)).toBe(false);
    expect(isLeagueCacheFresh(5000, 1000)).toBe(false);
  });
});

describe('fetchTradeLeagues', () => {
  it('requests the game-specific endpoint and parses it', async () => {
    const urls: string[] = [];
    const fetch: FetchLike = async (url) => {
      urls.push(url);
      return { ...response(200), json: async () => poe2Json };
    };
    const leagues = await fetchTradeLeagues(fetch, 'poe2');
    expect(urls).toEqual(['https://www.pathofexile.com/api/trade2/data/leagues']);
    expect(leagues.length).toBeGreaterThan(0);
  });

  it('throws on HTTP errors and empty bodies', async () => {
    await expect(fetchTradeLeagues(async () => response(503), 'poe1')).rejects.toThrow('503');
    await expect(fetchTradeLeagues(async () => response(200), 'poe1')).rejects.toThrow('empty');
  });
});
