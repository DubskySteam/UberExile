// History tab, bottom right: sales on each of the last 7 days as bars (the best day lit), the
// count over each bar and what the day earned under its name.
import type { DayTotals } from '@uberexile/domain/whisper-trade';
import { Card, cn } from '@/shared/ui';
import { formatShort, shortDayLabel } from './history-format';

export function PerDayCard({
  days,
  today,
  best,
}: {
  days: readonly DayTotals[];
  today: string;
  /** Day key of the best day, lit. */
  best: string | null;
}) {
  const max = Math.max(1, ...days.map((d) => d.trades));
  const aria = days.map((d) => `${shortDayLabel(d.day, today)} ${d.trades}`).join(', ');
  return (
    <Card
      title="Per day"
      actions={<span className="text-xs text-muted">sales, and what they earned</span>}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div
        role="img"
        aria-label={`Sales per day: ${aria}`}
        className="grid min-h-0 flex-1 grid-cols-7 items-end gap-2.5"
      >
        {days.map((d) => {
          const lit = d.day === best;
          return (
            <div key={d.day} className="flex h-full flex-col items-center justify-end gap-[5px]">
              <b
                className={cn(
                  'font-mono text-[13px] font-semibold',
                  lit ? 'text-accent-strong' : 'text-text/85',
                )}
              >
                {d.trades}
              </b>
              <i
                className={cn(
                  'block w-full max-w-[46px] rounded-t-[5px] rounded-b-[2px]',
                  d.trades === 0
                    ? 'bg-border/70'
                    : lit
                      ? 'bg-linear-to-b from-accent-strong to-accent/80 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent-strong)_25%,transparent)]'
                      : 'bg-accent/60',
                )}
                style={{ height: d.trades > 0 ? `${(d.trades / max) * 84}%` : 3 }}
              />
            </div>
          );
        })}
      </div>
      <div
        className="mt-2.5 grid shrink-0 grid-cols-7 gap-2.5 text-center text-xs"
        aria-hidden="true"
      >
        {days.map((d) => (
          <div key={d.day} className="flex min-w-0 flex-col gap-px">
            <span
              className={cn('font-semibold', d.day === today ? 'text-accent-strong' : 'text-soft')}
            >
              {shortDayLabel(d.day, today)}
            </span>
            <span className="truncate font-mono text-[11px] text-muted">
              {d.earned.length > 0 ? formatShort(d.earned) : '–'}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
