// Game-server latency stats. Pure: the samples come from the ICMP probe in the native layer.

/** One probe; `rttMs` null = no reply within the timeout (lost). */
export interface LatencySample {
  seq: number;
  rttMs: number | null;
}

export interface LatencyStats {
  sent: number;
  lost: number;
  /** 0..100. */
  lossPct: number;
  min: number | null;
  avg: number | null;
  median: number | null;
  p95: number | null;
  max: number | null;
  /** Mean absolute difference between consecutive replies. */
  jitter: number | null;
  /** Replies above SPIKE_FACTOR × median. */
  spikes: number;
}

export type LatencyVerdict = 'good' | 'ok' | 'bad' | 'unknown';

export const SPIKE_FACTOR = 2;

/** Nearest-rank percentile of an ascending list. */
function percentile(sorted: readonly number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1] ?? null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function latencyStats(samples: readonly LatencySample[]): LatencyStats {
  const replies = samples.flatMap((s) => (s.rttMs === null ? [] : [s.rttMs]));
  const sorted = [...replies].sort((a, b) => a - b);
  const sent = samples.length;
  const lost = sent - replies.length;
  const median = percentile(sorted, 50);
  let jitter: number | null = null;
  if (replies.length > 1) {
    let sum = 0;
    for (let i = 1; i < replies.length; i++)
      sum += Math.abs((replies[i] ?? 0) - (replies[i - 1] ?? 0));
    jitter = round1(sum / (replies.length - 1));
  }
  return {
    sent,
    lost,
    lossPct: sent === 0 ? 0 : round1((lost / sent) * 100),
    min: sorted[0] ?? null,
    avg: replies.length ? round1(replies.reduce((a, b) => a + b, 0) / replies.length) : null,
    median,
    p95: percentile(sorted, 95),
    max: sorted.at(-1) ?? null,
    jitter,
    spikes: median === null ? 0 : replies.filter((r) => r > SPIKE_FACTOR * median).length,
  };
}

/**
 * Rough rating for an action game: good = p95 < 80 ms, jitter < 15 ms, no loss; bad = p95 ≥ 150 ms,
 * jitter ≥ 40 ms or loss ≥ 2 %; else ok. Fewer than 5 probes, or no reply at all → unknown/bad.
 */
export function latencyVerdict(s: LatencyStats): LatencyVerdict {
  if (s.sent > 0 && s.lost === s.sent) return 'bad';
  if (s.sent < 5 || s.p95 === null) return 'unknown';
  const jitter = s.jitter ?? 0;
  if (s.p95 >= 150 || jitter >= 40 || s.lossPct >= 2) return 'bad';
  if (s.p95 < 80 && jitter < 15 && s.lost === 0) return 'good';
  return 'ok';
}
