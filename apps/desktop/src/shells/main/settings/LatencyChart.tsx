// Live round-trip chart for the game-server monitor (Recharts, like the price chart). Lost
// probes are red marks on the top edge; the line breaks there.
import type { LatencySample } from '@uberexile/domain/net';
import { ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts';
import { chartRows } from './latency-chart';

export function LatencyChart({ samples }: { samples: readonly LatencySample[] }) {
  const { rows, top } = chartRows(samples);
  return (
    <div className="h-48 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="seq"
            type="number"
            domain={[1, 'dataMax']}
            allowDecimals={false}
            stroke="var(--color-muted)"
            fontSize={11}
            tickFormatter={(s: number) => `${s}s`}
          />
          <YAxis
            width={44}
            domain={[0, top]}
            stroke="var(--color-muted)"
            fontSize={11}
            tickFormatter={(v: number) => `${v} ms`}
          />
          <Tooltip
            formatter={(v, name) => (name === 'lost' ? ['no reply', 'probe'] : [`${v} ms`, 'ping'])}
            labelFormatter={(s) => `probe ${s}`}
            contentStyle={{
              background: 'var(--color-panel)',
              border: '1px solid var(--color-border)',
              fontSize: 12,
            }}
          />
          <Line
            dataKey="rtt"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
          <Scatter dataKey="lost" fill="var(--color-danger)" isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
