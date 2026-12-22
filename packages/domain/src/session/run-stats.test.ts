import { describe, expect, it } from 'vitest';
import { fastestRun, mapPaces, mostRunMaps, slowestRun } from './run-stats';

const MIN = 60_000;
const r = (name: string, startedAt: number, activeMs: number) => ({ name, startedAt, activeMs });

describe('fastestRun', () => {
  const runs = [r('Strand', 1, 6 * MIN), r('Dunes', 2, 4 * MIN), r('Strand', 3, 2 * MIN)];

  it('picks the shortest finished run', () => {
    expect(fastestRun(runs)?.startedAt).toBe(3);
  });

  it('ignores the running map and runs without time', () => {
    expect(fastestRun(runs, 3)?.startedAt).toBe(2);
    expect(fastestRun([r('Strand', 1, 0)])).toBeNull();
  });
});

describe('slowestRun', () => {
  const runs = [r('Strand', 1, 6 * MIN), r('Dunes', 2, 4 * MIN), r('Strand', 3, 9 * MIN)];

  it('picks the longest finished run', () => {
    expect(slowestRun(runs)?.startedAt).toBe(3);
  });

  it('ignores the running map and runs without time', () => {
    expect(slowestRun(runs, 3)?.startedAt).toBe(1);
    expect(slowestRun([r('Strand', 1, 0)])).toBeNull();
  });
});

describe('mapPaces', () => {
  it('gives each map its best and mean time over finished runs', () => {
    const out = mapPaces(
      [
        r('Strand', 1, 6 * MIN),
        r('Dunes', 2, 4 * MIN),
        r('Strand', 3, 2 * MIN),
        r('Strand', 4, 0),
        r('Dunes', 5, MIN),
      ],
      5,
    );
    expect(out.get('Strand')).toEqual({ bestMs: 2 * MIN, avgMs: 4 * MIN, count: 2 });
    expect(out.get('Dunes')).toEqual({ bestMs: 4 * MIN, avgMs: 4 * MIN, count: 1 });
  });

  it('has no entry for a map without a finished run', () => {
    expect(mapPaces([r('Beach', 1, 0), r('Strand', 2, 3 * MIN)], 2).size).toBe(0);
  });
});

describe('mostRunMaps', () => {
  it('groups by name, most run first, ties by name', () => {
    const out = mostRunMaps([
      r('Strand', 1, 4 * MIN),
      r('Dunes', 2, 5 * MIN),
      r('Strand', 3, 2 * MIN),
      r('Beach', 4, 0),
      r('Strand', 5, 0),
    ]);
    expect(out).toEqual([
      { name: 'Strand', count: 3, avgMs: 3 * MIN },
      { name: 'Beach', count: 1, avgMs: null },
      { name: 'Dunes', count: 1, avgMs: 5 * MIN },
    ]);
  });

  it('keeps at most `limit`', () => {
    expect(mostRunMaps([r('A', 1, 1), r('B', 2, 1), r('C', 3, 1)], 2)).toHaveLength(2);
  });
});
