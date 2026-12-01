// Price chart for one quote (Recharts). Colours come from the design tokens. Fills the
// height its parent gives it (at least 12rem), the header wraps instead of clipping the unit
// toggle, and the Y axis is sized to its labels.
import { useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Segmented } from '@/shared/ui';
import { yAxisWidth } from '../chart-axis';
import { formatChaos, formatDivine } from '../format';
import { chartRows, divineRate } from '../recent-items';
import type { PopupQuote } from '../state';

type Unit = 'chaos' | 'divine';

export function PriceChart({ quote, label }: { quote: PopupQuote; label: string }) {
  const [unit, setUnit] = useState<Unit>('chaos');
  const canDivine = divineRate(quote) !== null;
  const shown: Unit = canDivine ? unit : 'chaos';
  const rows = chartRows(quote, shown);
  const fmt = (v: number) => (shown === 'chaos' ? `${formatChaos(v)} c` : `${formatDivine(v)} div`);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted">{label}</span>
        <Segmented<Unit>
          className="shrink-0"
          aria-label="Chart unit"
          value={shown}
          onChange={setUnit}
          options={[
            { value: 'chaos', label: 'Chaos' },
            { value: 'divine', label: 'Divine', title: canDivine ? undefined : 'No divine rate' },
          ]}
        />
      </div>
      {rows.length < 2 ? (
        <p className="py-8 text-center text-sm text-muted">Not enough price history.</p>
      ) : (
        <div className="min-h-48 w-full min-w-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => d.slice(5)}
                stroke="var(--color-muted)"
                fontSize={11}
                minTickGap={16}
                interval="preserveStartEnd"
              />
              <YAxis
                width={yAxisWidth(rows.map((r) => fmt(r.value)))}
                tickFormatter={fmt}
                stroke="var(--color-muted)"
                fontSize={11}
                domain={['auto', 'auto']}
              />
              <Tooltip
                formatter={(v) => fmt(Number(v))}
                contentStyle={{
                  background: 'var(--color-panel)',
                  border: '1px solid var(--color-border)',
                  fontSize: 12,
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={shown === 'chaos' ? 'var(--color-chaos)' : 'var(--color-divine)'}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
