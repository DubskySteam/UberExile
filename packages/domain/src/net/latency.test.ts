import { describe, expect, it } from 'vitest';
import { type LatencySample, latencyStats, latencyVerdict } from './latency';

const run = (rtts: (number | null)[]): LatencySample[] =>
  rtts.map((rttMs, seq) => ({ seq, rttMs }));

describe('latencyStats', () => {
  it('is empty without samples', () => {
    expect(latencyStats([])).toEqual({
      sent: 0,
      lost: 0,
      lossPct: 0,
      min: null,
      avg: null,
      median: null,
      p95: null,
      max: null,
      jitter: null,
      spikes: 0,
    });
  });

  it('counts loss, min/avg/p95/max, jitter and spikes', () => {
    const s = latencyStats(run([20, 22, null, 18, 60, 20, null, 20, 21, 19]));
    expect(s).toMatchObject({ sent: 10, lost: 2, lossPct: 20, min: 18, max: 60, median: 20 });
    expect(s.avg).toBe(25);
    expect(s.p95).toBe(60);
    // |22-20| + |18-22| + |60-18| + |20-60| + 0 + |21-20| + |19-21| = 91 over 7 steps
    expect(s.jitter).toBe(13);
    expect(s.spikes).toBe(1);
  });

  it('all lost: no times, 100 % loss', () => {
    expect(latencyStats(run([null, null, null]))).toMatchObject({
      sent: 3,
      lost: 3,
      lossPct: 100,
      avg: null,
      jitter: null,
    });
  });
});

describe('latencyVerdict', () => {
  it('rates steady low ping good, loss or high p95 bad, short runs unknown', () => {
    expect(latencyVerdict(latencyStats(run([19, 20, 19, 21, 20, 19])))).toBe('good');
    expect(latencyVerdict(latencyStats(run([90, 95, 92, 91, 94])))).toBe('ok');
    expect(latencyVerdict(latencyStats(run([20, 20, 20, 20, 20, 20, 20, 20, 20, null])))).toBe(
      'bad',
    );
    expect(latencyVerdict(latencyStats(run([160, 170, 165, 160, 158])))).toBe('bad');
    expect(latencyVerdict(latencyStats(run([20, 20])))).toBe('unknown');
    expect(latencyVerdict(latencyStats(run([null, null])))).toBe('bad');
  });
});
