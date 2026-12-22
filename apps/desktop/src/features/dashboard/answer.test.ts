import { describe, expect, it } from 'vitest';
import { paceInsight, paceLabels, paceMarks, zoneTitle } from './answer';

const SEC = 1000;
const pace = { bestMs: 302 * SEC, avgMs: 409 * SEC, count: 7 };

describe('paceMarks', () => {
  it('scales the bar past the largest time and marks best and average', () => {
    const m = paceMarks(252 * SEC, pace);
    const scale = 409 * 1.3;
    expect(m.fillPct).toBeCloseTo((252 / scale) * 100);
    expect(m.bestPct).toBeCloseTo((302 / scale) * 100);
    expect(m.avgPct).toBeCloseTo((409 / scale) * 100);
  });

  it('keeps the live time inside the bar once it passes the average', () => {
    expect(paceMarks(600 * SEC, pace).fillPct).toBeCloseTo(100 / 1.3);
  });

  it('has no marks without a pace and an empty bar at zero', () => {
    expect(paceMarks(0, null)).toEqual({ fillPct: 0, bestPct: null, avgPct: null });
  });
});

describe('paceLabels', () => {
  it('keeps labels apart when their marks are far enough apart', () => {
    expect(paceLabels(30, 60)).toEqual({ merged: false, best: 30, avg: 60 });
  });

  it('shares one label between close marks and keeps labels off the ends', () => {
    expect(paceLabels(40, 50)).toEqual({ merged: true, at: 45 });
    expect(paceLabels(2, 97)).toEqual({ merged: false, best: 8, avg: 92 });
  });
});

describe('paceInsight', () => {
  it('counts down to the fastest run, then to the average, then past it', () => {
    expect(paceInsight('Dunes', 252 * SEC, pace, 'week')).toBe(
      '50s left to beat your fastest Dunes.',
    );
    expect(paceInsight('Dunes', 350 * SEC, pace, 'week')).toBe(
      '59s left to beat your Dunes average.',
    );
    expect(paceInsight('Dunes', 500 * SEC, pace, 'week')).toBe('1m 31s over your Dunes average.');
  });

  it('names the period for a first run', () => {
    expect(paceInsight('Strand', SEC, null, 'session')).toBe('Your first Strand this session.');
    expect(paceInsight('Strand', SEC, null, 'week')).toBe('Your first Strand in the last 7 days.');
  });
});

describe('zoneTitle', () => {
  it('names the kind of zone', () => {
    expect([zoneTitle('map'), zoneTitle('hideout'), zoneTitle('other'), zoneTitle(null)]).toEqual([
      'In map',
      'In hideout',
      'In zone',
      'In zone',
    ]);
  });
});
