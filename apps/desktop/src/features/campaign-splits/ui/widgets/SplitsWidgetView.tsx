// The Campaign Splits widget as drawn: stacked (clock, act, the last acts, best and sum of best)
// or across (one line), for the run in progress, a run that ended (until Get ready), the next one
// getting ready, or nothing timed yet. Overlay-safe; the Overlays page uses it as the preview.
import { Timer } from 'lucide-react';
import { formatClock } from '@/shared/lib/time';
import { cn } from '@/shared/ui';
import { formatDelta, formatSplit } from '../../format';
import type { SplitsWidgetState, WidgetRow, WidgetRun } from '../../state';
import { type WidgetClock, widgetClock } from '../../widget-view';

const deltaTone = (ms: number | null) =>
  ms === null || Math.abs(ms) < 1000 ? undefined : ms < 0 ? 'text-success' : 'text-danger';

const FRAME = 'border border-accent/45 bg-panel/95 shadow-lg';

export function SplitsWidgetView({ state, now }: { state: SplitsWidgetState; now: number }) {
  const { run } = state;
  if (!run) return null;
  const clock = widgetClock(run, now);
  return state.layout === 'across' ? (
    <Across run={run} clock={clock} />
  ) : (
    <Stacked run={run} clock={clock} />
  );
}

function Delta({ ms, className }: { ms: number | null; className?: string }) {
  if (ms === null) return null;
  return <b className={cn('font-mono', deltaTone(ms), className)}>{formatDelta(ms)}</b>;
}

function Stacked({ run, clock }: { run: WidgetRun; clock: WidgetClock }) {
  return (
    <div className={cn('w-[300px] overflow-hidden rounded-xl text-[13px] text-text', FRAME)}>
      <div className="flex items-center gap-2 border-border border-b px-3.5 py-2 font-semibold text-[11px] text-accent tracking-[0.1em]">
        <Timer size={13} aria-hidden="true" />
        CAMPAIGN · RUN {run.number} · {run.category}
      </div>
      <div className={cn('px-3.5 pt-3', run.status === 'live' ? 'pb-1' : 'pb-2.5')}>
        <div className="flex items-baseline gap-2.5">
          <span className={cn('font-mono font-bold text-[34px] leading-none', clockTone(run))}>
            {formatSplit(clock.elapsed)}
          </span>
          <Delta ms={run.delta} className="text-lg" />
        </div>
        <div className="mt-1.5 flex gap-2 text-soft">
          <span
            className={cn(
              'min-w-0 truncate',
              run.status === 'died' && 'text-danger',
              run.status === 'finished' && 'text-success',
            )}
          >
            {statusLine(run)}
          </span>
          {run.status === 'live' && (
            <span className="ml-auto font-mono">{formatClock(clock.segment)}</span>
          )}
        </div>
        {run.status === 'live' && <ActBar clock={clock} />}
      </div>
      {run.rows.length > 0 && (
        <div className="flex flex-col px-3.5 pt-2 pb-2.5">
          {run.rows.map((r) => (
            <Row key={r.act} row={r} />
          ))}
        </div>
      )}
      {run.best !== null && (
        <div className="flex border-border border-t bg-bg px-3.5 py-2 font-mono text-[11px] text-muted">
          <span>best {formatSplit(run.best)}</span>
          {run.sumOfBest !== null && (
            <span className="ml-auto">sum of best {formatSplit(run.sumOfBest)}</span>
          )}
        </div>
      )}
    </div>
  );
}

/** Muted while nothing runs, and while the clock stands. */
function clockTone(run: WidgetRun): string {
  if (run.status === 'ready' || run.status === 'idle') return 'text-muted/55';
  return run.paused ? 'text-muted' : 'text-accent-strong';
}

/** What the run is doing: the act and zone, where it ended, or what starts the next one. */
function statusLine(run: WidgetRun): string {
  if (run.status === 'idle') return 'Get ready on the Splits page';
  if (run.status === 'ready') return `Ready · starts in ${run.zone ?? 'the first zone'}`;
  if (run.status === 'died') return `Died in Act ${run.act}`;
  if (run.status === 'finished') return 'Finished';
  if (run.paused) return `Act ${run.act} · paused until the next zone`;
  return [`Act ${run.act}`, run.zone].filter(Boolean).join(' · ');
}

/** The act being played against its best segment, and where the best run was in it. */
function ActBar({ clock }: { clock: WidgetClock }) {
  return (
    <div aria-hidden="true" className="relative mt-1.5 h-[5px] rounded-[3px] bg-bg">
      <i
        className="absolute inset-y-0 left-0 rounded-[3px] bg-accent-strong"
        style={{ width: `${clock.fill * 100}%` }}
      />
      {clock.bestAt !== null && (
        <i
          className="absolute -top-[3px] h-[11px] w-0.5 bg-text opacity-70"
          style={{ left: `${clock.bestAt * 100}%` }}
        />
      )}
    </div>
  );
}

function Row({ row: r }: { row: WidgetRow }) {
  return (
    <div className="grid h-[26px] grid-cols-[1fr_auto_64px] items-center gap-2.5 border-border/50 border-t font-mono">
      <span className="font-sans">Act {r.act}</span>
      <span
        className={cn(
          'font-semibold',
          r.mark === 'best' && 'text-accent-strong',
          r.mark === 'slower' && 'text-danger',
        )}
      >
        {formatClock(r.segment)}
      </span>
      <span className={cn('text-right', deltaTone(r.vsBest))}>
        {r.vsBest !== null ? formatDelta(r.vsBest) : ''}
      </span>
    </div>
  );
}

function Across({ run, clock }: { run: WidgetRun; clock: WidgetClock }) {
  return (
    <div
      className={cn(
        'flex items-center gap-3.5 whitespace-nowrap rounded-[9px] px-4 py-2 text-[13px] text-text',
        FRAME,
      )}
    >
      <Timer size={15} aria-hidden="true" className="text-accent" />
      <AcrossLabel run={run} />
      <span className={cn('font-bold font-mono text-[15px]', clockTone(run))}>
        {formatSplit(clock.elapsed)}
      </span>
      <Delta ms={run.delta} />
      {run.best !== null && <span className="text-muted">best {formatSplit(run.best)}</span>}
    </div>
  );
}

function AcrossLabel({ run }: { run: WidgetRun }) {
  switch (run.status) {
    case 'live':
      return (
        <b className="font-semibold">{run.paused ? `Act ${run.act} · paused` : `Act ${run.act}`}</b>
      );
    case 'died':
      return <b className="font-semibold text-danger">Died in Act {run.act}</b>;
    case 'finished':
      return <b className="font-semibold text-success">Finished</b>;
    default:
      return (
        <b className="font-semibold">
          {run.status === 'ready' ? 'Ready · ' : ''}Run {run.number} · {run.category}
        </b>
      );
  }
}
