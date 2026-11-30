import { describe, expect, it } from 'vitest';
import type { FetchLike, FetchLikeResponse } from '../../net';
import { readFixture } from '../../test-utils/fixtures';
import { NinjaError } from './ninja';
import {
  fetchNinjaHistory,
  ninjaHistoryUrl,
  parseExchangeHistory,
  parseStashHistory,
} from './ninja-history';

const fixture = (name: string): unknown => JSON.parse(readFixture('poe1', 'market', name));
const DIVINE = 'rec-details-exchange-divine-standard.json';
const ALCH = 'rec-details-exchange-alchemy-standard.json';
const BEACON = 'rec-details-stash-demigods-beacon-standard.json';
const TODAY = new Date('2026-11-26T09:00:00Z');

function fakeFetch(body: unknown, status = 200): FetchLike & { urls: string[] } {
  const urls: string[] = [];
  const fn = async (url: string): Promise<FetchLikeResponse> => {
    urls.push(url);
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: () => null },
      json: async () => {
        if (body instanceof Error) throw body;
        return body;
      },
      text: async () => JSON.stringify(body),
    };
  };
  return Object.assign(fn, { urls });
}

describe('ninjaHistoryUrl', () => {
  it('uses the details endpoint per overview kind, keyed by detailsId', () => {
    expect(ninjaHistoryUrl('poe1', 'Hardcore Covens', 'Currency', 'divine-orb')).toBe(
      'https://poe.ninja/poe1/api/economy/exchange/current/details?league=Hardcore%20Covens&type=Currency&id=divine-orb',
    );
    expect(
      ninjaHistoryUrl('poe1', 'Standard', 'UniqueArmour', 'demigods-beacon-golden-flame'),
    ).toBe(
      'https://poe.ninja/poe1/api/economy/stash/current/item/details?league=Standard&type=UniqueArmour&id=demigods-beacon-golden-flame',
    );
  });
});

describe('parseExchangeHistory', () => {
  it('reads the chaos pair oldest first, one point per day', () => {
    const points = parseExchangeHistory(fixture(DIVINE));
    expect(points).toHaveLength(8);
    expect(points[0]).toEqual({ date: '2026-11-19', chaos: 814.9 });
    expect(points.at(-1)).toEqual({ date: '2026-11-26', chaos: 836.6 });
  });

  it('ignores other pairs (divine) and returns chaos rates', () => {
    const points = parseExchangeHistory(fixture(ALCH));
    expect(points.map((p) => p.date)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
    ]);
    expect(points.map((p) => p.chaos)).toEqual([0.003437, 0.002547, 0.00499, 0.01]);
  });

  it('returns no points without a chaos pair', () => {
    expect(parseExchangeHistory({ pairs: [{ id: 'divine', history: [] }] })).toEqual([]);
  });

  it('throws a typed schema error for an unexpected shape', () => {
    expect(() => parseExchangeHistory({ nope: 1 })).toThrow(NinjaError);
  });
});

describe('parseStashHistory', () => {
  it('dates points by daysAgo from today (UTC), oldest first', () => {
    const points = parseStashHistory(fixture(BEACON), TODAY);
    expect(points).toHaveLength(8);
    expect(points[0]).toEqual({ date: '2026-11-19', chaos: 8360271 });
    expect(points.at(-1)).toEqual({ date: '2026-11-26', chaos: 8731908 });
  });

  it('skips days without a value', () => {
    const raw = {
      history: [
        { daysAgo: 1, value: null },
        { daysAgo: 0, value: 5 },
      ],
    };
    expect(parseStashHistory(raw, TODAY)).toEqual([{ date: '2026-11-26', chaos: 5 }]);
  });
});

describe('fetchNinjaHistory', () => {
  it('fetches the stash details and parses the history', async () => {
    const fetch = fakeFetch(fixture(BEACON));
    const points = await fetchNinjaHistory(
      fetch,
      'poe1',
      'Standard',
      'UniqueArmour',
      'demigods-beacon-golden-flame',
      () => TODAY,
    );
    expect(fetch.urls[0]).toContain('/stash/current/item/details?');
    expect(points.at(-1)?.chaos).toBe(8731908);
  });

  it('turns HTTP, network and PoE2 failures into NinjaError', async () => {
    await expect(
      fetchNinjaHistory(fakeFetch({}, 404), 'poe1', 'Standard', 'Currency', 'x'),
    ).rejects.toMatchObject({ kind: 'http', status: 404 });
    const down: FetchLike = async () => {
      throw new Error('offline');
    };
    await expect(
      fetchNinjaHistory(down, 'poe1', 'Standard', 'Currency', 'x'),
    ).rejects.toMatchObject({ kind: 'network' });
    await expect(
      fetchNinjaHistory(fakeFetch({}), 'poe2', 'Standard', 'Currency', 'x'),
    ).rejects.toMatchObject({ kind: 'unsupported-game' });
  });
});
