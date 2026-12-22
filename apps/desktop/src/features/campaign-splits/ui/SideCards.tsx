// Right of the splits: the run being raced (its time, sum of best, what is left on the table) and
// every run of the league, what Discord shows of the run and the way into Export.
import { ArrowRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { campaignShare } from '@/core/session/main';
import { formatClock } from '@/shared/lib/time';
import { Button, Card, cn } from '@/shared/ui';
import { formatSplit } from '../format';
import type { RunEntry, RunView } from '../view';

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
  onOpen,
}: {
  entries: readonly RunEntry[];
  /** The act the live run is in. */
  act: number | null;
  onOpen(entry: RunEntry): void;
}) {
  const go = useNav((s) => s.go);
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
                <span className={cn('ml-auto font-mono', e.live && 'text-muted')}>
                  {e.live ? `Act ${act ?? ''}` : formatSplit(e.run.splits.at(-1) ?? 0)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-auto border-t border-border/70 pt-2.5">
          {shown && (
            <p className="mb-2.5 text-[13px] text-muted">
              Discord shows <b className="font-semibold text-text">{shown}</b>
            </p>
          )}
          <Button onClick={() => go(EXPORT_PAGE, EXPORT_PICK)}>
            Open in Export
            <ArrowRight size={14} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
