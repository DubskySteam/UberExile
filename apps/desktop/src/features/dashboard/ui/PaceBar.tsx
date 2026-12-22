// The zone timer's bar: the live run's time, with marks for the map's best (green) and average
// in the chosen period, labelled underneath. Two labels that would overlap become one.
import type { MapPace } from '@uberexile/domain/session';
import type { ReactNode } from 'react';
import { formatClock } from '@/shared/lib/time';
import { cn } from '@/shared/ui';
import { paceLabels, paceMarks } from '../answer';

export function PaceBar({ liveMs, pace }: { liveMs: number; pace: MapPace | null }) {
  const m = paceMarks(liveMs, pace);
  return (
    <div aria-hidden="true">
      <div className="relative mt-3.5 h-2 rounded-full border border-border bg-bg/60">
        <i
          className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-accent/60 to-accent-strong"
          style={{ width: `${m.fillPct}%` }}
        />
        {m.bestPct !== null && <Mark pct={m.bestPct} className="bg-success" />}
        {m.avgPct !== null && <Mark pct={m.avgPct} className="bg-text" />}
      </div>
      {pace && m.bestPct !== null && m.avgPct !== null && (
        <Labels pace={pace} spots={paceLabels(m.bestPct, m.avgPct)} />
      )}
    </div>
  );
}

function Labels({ pace, spots }: { pace: MapPace; spots: ReturnType<typeof paceLabels> }) {
  const best = <span className="text-success">best {formatClock(pace.bestMs)}</span>;
  const avg = <span>avg {formatClock(pace.avgMs)}</span>;
  return (
    <div className="relative mt-1.5 h-3.5 font-mono text-[11px] text-muted">
      {spots.merged ? (
        <Label pct={spots.at}>
          {best} · {avg}
        </Label>
      ) : (
        <>
          <Label pct={spots.best}>{best}</Label>
          <Label pct={spots.avg}>{avg}</Label>
        </>
      )}
    </div>
  );
}

function Mark({ pct, className }: { pct: number; className: string }) {
  return (
    <b className={cn('absolute -top-[5px] h-4 w-0.5', className)} style={{ left: `${pct}%` }} />
  );
}

function Label({ pct, children }: { pct: number; children: ReactNode }) {
  return (
    <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct}%` }}>
      {children}
    </span>
  );
}
