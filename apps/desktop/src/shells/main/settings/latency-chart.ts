// Rows for LatencyChart: pure, so it is tested without Recharts.
import type { LatencySample } from '@uberexile/domain/net';

export interface LatencyRow {
  seq: number;
  rtt: number | null;
  lost: number | null;
}

export function chartRows(samples: readonly LatencySample[]): { rows: LatencyRow[]; top: number } {
  const replies = samples.flatMap((s) => (s.rttMs === null ? [] : [s.rttMs]));
  // Headroom above the highest reply so the lost marks never sit on the line.
  const top = Math.max(50, Math.ceil((Math.max(0, ...replies) * 1.2) / 10) * 10);
  const rows = samples.map((s) => ({
    seq: s.seq + 1,
    rtt: s.rttMs,
    lost: s.rttMs === null ? top : null,
  }));
  return { rows, top };
}
