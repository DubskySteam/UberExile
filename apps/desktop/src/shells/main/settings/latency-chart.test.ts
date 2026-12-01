import { describe, expect, it } from 'vitest';
import { chartRows } from './latency-chart';

describe('chartRows', () => {
  it('numbers probes from 1 and marks lost ones at the top edge', () => {
    const { rows, top } = chartRows([
      { seq: 0, rttMs: 20 },
      { seq: 1, rttMs: null },
      { seq: 2, rttMs: 90 },
    ]);
    expect(top).toBe(110); // 90 × 1.2 rounded up to 10
    expect(rows).toEqual([
      { seq: 1, rtt: 20, lost: null },
      { seq: 2, rtt: null, lost: 110 },
      { seq: 3, rtt: 90, lost: null },
    ]);
  });

  it('keeps at least 50 ms of axis, also when everything was lost', () => {
    expect(chartRows([{ seq: 0, rttMs: 12 }]).top).toBe(50);
    expect(chartRows([{ seq: 0, rttMs: null }]).top).toBe(50);
  });
});
