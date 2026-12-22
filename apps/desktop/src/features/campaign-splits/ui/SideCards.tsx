// Right of the splits: the run being raced (its time, sum of best, what is left on the table) and
// every run of the league, what Discord shows of the run and the way into Export.
import { type RunCategory, sameCategory } from '@uberexile/domain/splits';
import { ArrowRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { campaignShare } from '@/core/session/main';
import { formatClock } from '@/shared/lib/time';
import { Button, Card, cn } from '@/shared/ui';
import { categoryLabel, formatSplit } from '../format';
import { type RunEntry, type RunView, runTime } from '../view';

/** Export's page (its frozen feature id) and the image it opens with. */
const EXPORT_PAGE = 'export';
const EXPORT_PICK = 'campaign-run';

export function BestRunCard({ view }: { view: RunView }) {
  const { best, sumOfBest, possibleSave } = view.comparison;
  const title = best
    ? `${view.isBest ? 'Next best' : 'Best run'} · Run ${view.bestNumber}`
    : 'Best run';
  return (
    <Card title={title} aria-label="Best run" className="shrink-0">
      {best ? (
        <span className="font-mono text-[30px] leading-tight font-bold">
          {formatSplit(best.splits.at(-1) ?? 0)}
        </span>
      ) : (
        <p className="text-[13px] text-muted">Finish a run to race it.</p>
      )}
      {sumOfBest !== null && (
        <Line label="Sum of best segments" className="mt-1 [&_b]:text-accent-strong">
          {formatSplit(sumOfBest)}
        </Line>
      )}
      {possibleSave !== null && (
        <Line label="Time left on the table">{formatClock(possibleSave)}</Line>
      )}
    </Card>
  );
}

function Line({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: string;
}) {
  return (
    <div className={cn('flex text-[13px]', className)}>
      <span className="text-muted">{label}</span>
      <b className="ml-auto font-mono">{children}</b>
    </div>
  );
}

export function RunsCard({
  entries,
  act,
  category,
  onOpen,
}: {
  entries: readonly RunEntry[];
  /** The act the live run is in. */
  act: number | null;
  /** The shown run's, or the next one's. */
  category: RunCategory;
  onOpen(entry: RunEntry): void;
}) {
  const go = useNav((s) => s.go);
  // Every run says its category once they aren't all the shown one's.
  const labelled = entries.some((e) => !sameCategory(e.run.category, category));
  const finished = entries.some((e) => e.run.finishedAt !== null);
  // Set by Discord Presence while one of its lines holds the run.
  const shown = campaignShare((s) => s.shownInDiscord);
  return (
    <Card fill title="Runs" aria-label="Runs" className="flex-1">
      <div className="flex h-full flex-col">
        <ul className="flex flex-col">
          {entries.map((e) => (
            <li key={e.run.startedAt}>
              <button
                type="button"
                disabled={e.live}
                onClick={() => onOpen(e)}
                title={e.live ? undefined : `Open run ${e.number} in Past runs`}
                className="flex h-[26px] w-full items-center rounded-md px-1 text-left text-[13px] enabled:hover:bg-panel-2"
              >
                <span>Run {e.number}</span>
                {e.live && <span className="ml-2 text-[11px] text-accent-strong">LIVE</span>}
                {e.best && <span className="ml-2 text-[11px] text-success">BEST</span>}
                {e.run.diedAt !== null && (
                  <span className="ml-2 text-[11px] text-danger">DIED</span>
                )}
                {labelled && (
                  <span className="ml-auto text-[11px] text-muted">
                    {categoryLabel(e.run.category)}
                  </span>
                )}
                <span
                  className={cn('font-mono', labelled ? 'ml-3' : 'ml-auto', e.live && 'text-muted')}
                >
                  {e.live ? `Act ${act ?? ''}` : formatSplit(runTime(e))}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {entries.length === 0 && (
          <p className="text-[13px] text-muted">No runs in this league yet.</p>
        )}
        {(shown || finished) && (
          <div className="mt-auto border-t border-border/70 pt-2.5">
            {shown && (
              <p className="mb-2.5 text-[13px] text-muted">
                Discord shows <b className="font-semibold text-text">{shown}</b>
              </p>
            )}
            {/* Export draws finished runs only. */}
            {finished && (
              <Button onClick={() => go(EXPORT_PAGE, EXPORT_PICK)}>
                Open in Export
                <ArrowRight size={14} aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
