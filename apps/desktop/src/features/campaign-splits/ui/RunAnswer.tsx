// The answer card: where the run is and its clock, how it stands against the best run, one cell
// per act (done, running with its share of the best segment, to do), and the insight.
import { AnswerCard, CardTitle, cn, Insight } from '@/shared/ui';
import { formatDelta, formatSplit } from '../format';
import type { RunView, ViewRow } from '../view';

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function RunAnswer({
  view,
  zone,
  insight = view.insight,
}: {
  view: RunView;
  zone: string | null;
  /** In place of the run's own insight. */
  insight?: string | null;
}) {
  const { delta, act, entry } = view;
  const { finishedAt, diedAt } = entry.run;
  const title = view.died
    ? `Died in Act ${act ?? ''}${diedAt ? ` · ${DATE.format(diedAt)}` : ''}`
    : act === null
      ? `Finished${finishedAt ? ` · ${DATE.format(finishedAt)}` : ''}`
      : [`Act ${act}`, zone].filter(Boolean).join(' · ');
  return (
    <AnswerCard
      aria-label={entry.live ? 'Live run' : `Run ${entry.number}`}
      className="grid grid-cols-[0.9fr_1.6fr] items-center gap-7"
    >
      <div className="min-w-0">
        <CardTitle as="div">{title}</CardTitle>
        <div
          className={cn(
            'mt-1 font-mono text-[50px] leading-[1.05] font-bold',
            view.paused ? 'text-muted' : 'text-accent-strong',
          )}
        >
          {formatSplit(view.elapsed)}
        </div>
        {delta && (
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <b
              className={cn(
                'font-mono text-[22px]',
                delta.ms < 0 ? 'text-success' : delta.ms > 0 ? 'text-danger' : 'text-text',
              )}
            >
              {formatDelta(delta.ms)}
            </b>
            <span className="text-[13px] text-muted">
              vs your {view.isBest ? 'next best' : 'best'} run
              {act !== null && !view.died && `, after Act ${delta.afterAct}`}
            </span>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-2.5">
        <ActBar rows={view.rows} fill={view.fill} bestAt={view.bestAt} />
        {insight && <Insight className="mt-4">{insight}</Insight>}
      </div>
    </AnswerCard>
  );
}

function ActBar({
  rows,
  fill,
  bestAt,
}: {
  rows: readonly ViewRow[];
  fill: number;
  bestAt: number | null;
}) {
  return (
    <div aria-hidden="true" className="relative">
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}
      >
        {rows.map((r) => (
          <div
            key={r.act}
            className={cn(
              'relative flex h-[26px] items-center justify-center rounded-[5px] border',
              r.state === 'done' && 'border-accent bg-accent text-bg',
              r.state === 'running' &&
                'border-accent-strong bg-bg text-accent-strong before:absolute before:-inset-px before:rounded-[5px] before:opacity-0 before:shadow-glow motion-safe:before:animate-glow',
              r.state === 'died' && 'border-danger bg-bg text-danger',
              r.state === 'todo' && 'border-border bg-bg text-muted/70',
            )}
          >
            {r.state === 'running' && (
              <span className="absolute inset-0 overflow-hidden rounded-[4px]">
                <i
                  className="absolute inset-y-0 left-0 bg-accent-strong/35"
                  style={{ width: `${fill * 100}%` }}
                />
              </span>
            )}
            <span className="relative font-mono text-xs font-semibold">{r.act}</span>
          </div>
        ))}
      </div>
      {bestAt !== null && (
        <>
          <i
            className="absolute -top-[7px] h-10 w-0.5 bg-text opacity-70"
            style={{ left: `${bestAt * 100}%` }}
          />
          <span
            className="absolute top-[34px] -translate-x-1/2 text-[11px] whitespace-nowrap text-soft"
            style={{ left: `${bestAt * 100}%` }}
          >
            best run was here
          </span>
        </>
      )}
    </div>
  );
}
