// Campaign Splits: This run is the live run against the best run, the run that just ended (until
// Get ready), or, between runs, the next one getting ready; Past runs picks an ended run from a
// rail. Fits the window; the live clock ticks once a second while visible.
import type { GameId } from '@uberexile/domain';
import type { SplitsState } from '@uberexile/domain/splits';
import { categoryLabel } from '@uberexile/domain/splits';
import { sessionStore } from '@/core/session/main';
import { useNow } from '@/shared/lib/use-now';
import { EmptyState, ListItem, ListRail, RailLayout } from '@/shared/ui';
import { formatSplit } from '../format';
import { getReadyFor, pickCategoryFor, stopLiveRun } from '../runs-store';
import type { SplitsSettings } from '../settings';
import { campaignZone, END_ZONE, type RunEntry, readyView, runTime, runView } from '../view';
import { ReadyCard } from './ReadyCard';
import { RunAnswer } from './RunAnswer';
import { BestRunCard, RunsCard } from './SideCards';
import { SplitsTable } from './SplitsTable';
import { useLeagueRuns } from './use-runs';

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function CampaignSplitsPage() {
  const { game, league, state, entries, ended, current, past, view, update } = useLeagueRuns();
  if (view === 'past') {
    return past ? (
      <PastRuns
        picked={past}
        ended={ended}
        entries={entries}
        state={state}
        game={game}
        update={update}
      />
    ) : (
      <EmptyState title="No finished run yet">
        A run is done when it reaches {END_ZONE[game]}.
      </EmptyState>
    );
  }
  if (!current) {
    return <ReadyRun entries={entries} state={state} game={game} league={league} update={update} />;
  }
  return <ThisRun entry={current} entries={entries} state={state} game={game} update={update} />;
}

interface ViewProps {
  entries: readonly RunEntry[];
  state: SplitsState;
  game: GameId;
  update(patch: Partial<SplitsSettings>): void;
}

function ReadyRun({ entries, state, game, league, update }: ViewProps & { league: string }) {
  const view = readyView(state, entries, game);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ReadyCard
        category={state.category}
        next={view.entry.number}
        game={game}
        armed={state.armed}
        onPick={(c) =>
          state.armed ? getReadyFor(game, league, c) : pickCategoryFor(game, league, c)
        }
        onReady={() => getReadyFor(game, league, state.category)}
        onCancel={() => stopLiveRun(game, league)}
      />
      <div className="grid min-h-0 flex-1 grid-cols-[1.7fr_1fr] grid-rows-[minmax(0,1fr)] gap-4">
        <SplitsTable rows={view.rows} />
        <div className="flex min-h-0 flex-col gap-4">
          <BestRunCard view={view} />
          <RunsCard
            entries={entries}
            act={null}
            category={state.category}
            onOpen={(e) => update({ view: 'past', pastRun: e.run.startedAt })}
          />
        </div>
      </div>
    </div>
  );
}

function ThisRun({ entry, entries, state, game, update }: ViewProps & { entry: RunEntry }) {
  const now = useNow(entry.live ? 1_000 : 60_000);
  const zone = sessionStore.useStore(campaignZone);
  const view = runView(state, entry, entries, game, now);
  // An ended run is shown until Get ready.
  const insight = view.paused
    ? 'Paused while the game was closed: the clock goes on in the next zone.'
    : !entry.live && state.held
      ? "Your next character isn't timed until you press Get ready."
      : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <RunAnswer view={view} zone={entry.live ? zone : null} insight={insight} />
      <div className="grid min-h-0 flex-1 grid-cols-[1.7fr_1fr] grid-rows-[minmax(0,1fr)] gap-4">
        <SplitsTable rows={view.rows} />
        <div className="flex min-h-0 flex-col gap-4">
          <BestRunCard view={view} />
          <RunsCard
            entries={entries}
            act={view.act}
            category={entry.run.category}
            onOpen={(e) => update({ view: 'past', pastRun: e.run.startedAt })}
          />
        </div>
      </div>
    </div>
  );
}

function PastRuns({
  picked,
  ended,
  entries,
  state,
  game,
  update,
}: ViewProps & { picked: RunEntry; ended: readonly RunEntry[] }) {
  const view = runView(state, picked, entries, game, Date.now());
  return (
    <RailLayout
      rail={
        <ListRail title="Past runs" aria-label="Past runs">
          {ended.map((e) => (
            <ListItem
              key={e.run.startedAt}
              picked={e === picked}
              onPick={() => update({ pastRun: e.run.startedAt })}
              label={
                <>
                  Run {e.number}
                  {e.best && <span className="ml-2 text-[11px] text-success">BEST</span>}
                  {e.run.diedAt !== null && (
                    <span className="ml-2 text-[11px] text-danger">DIED</span>
                  )}
                </>
              }
              trailing={formatSplit(runTime(e))}
              detail={[
                e.run.characterClass,
                categoryLabel(e.run.category),
                DATE.format(e.run.finishedAt ?? e.run.diedAt ?? e.run.startedAt),
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          ))}
        </ListRail>
      }
    >
      <RunAnswer view={view} zone={null} />
      <div className="flex min-h-0 flex-1 flex-col">
        <SplitsTable rows={view.rows} />
      </div>
    </RailLayout>
  );
}
