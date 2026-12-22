// Campaign Splits: This run is the live run (or the newest) against the best run, Past runs picks a
// finished run from a rail. Fits the window; the live clock ticks once a second while visible.
import type { GameId } from '@uberexile/domain';
import type { SplitsState } from '@uberexile/domain/splits';
import { sessionStore } from '@/core/session/main';
import { useNow } from '@/shared/lib/use-now';
import { EmptyState, ListItem, ListRail, RailLayout } from '@/shared/ui';
import { formatSplit } from '../format';
import type { SplitsSettings } from '../settings';
import { type RunEntry, runView } from '../view';
import { RunAnswer } from './RunAnswer';
import { BestRunCard, RunsCard } from './SideCards';
import { SplitsTable } from './SplitsTable';
import { END_ZONE, START_ZONE, useLeagueRuns } from './use-runs';

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function CampaignSplitsPage() {
  const { game, state, entries, finished, current, past, settings, update } = useLeagueRuns();
  if (!current) {
    return (
      <EmptyState title="No run yet">
        A run starts when a new character enters {START_ZONE[game]}.
      </EmptyState>
    );
  }
  if (settings.view === 'past') {
    return past ? (
      <PastRuns
        picked={past}
        finished={finished}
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
  return <ThisRun entry={current} entries={entries} state={state} game={game} update={update} />;
}

interface ViewProps {
  entries: readonly RunEntry[];
  state: SplitsState;
  game: GameId;
  update(patch: Partial<SplitsSettings>): void;
}

function ThisRun({ entry, entries, state, game, update }: ViewProps & { entry: RunEntry }) {
  const now = useNow(entry.live ? 1_000 : 60_000);
  // Campaign zones and towns only: a hideout or a map says nothing about the run.
  const zone = sessionStore.useStore((s) =>
    s.zone && (s.zone.kind === 'town' || s.zone.kind === 'other') ? s.zone.name : null,
  );
  const view = runView(state, entry, entries, game, now);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <RunAnswer view={view} zone={entry.live ? zone : null} />
      <div className="grid min-h-0 flex-1 grid-cols-[1.7fr_1fr] grid-rows-[minmax(0,1fr)] gap-4">
        <SplitsTable rows={view.rows} />
        <div className="flex min-h-0 flex-col gap-4">
          <BestRunCard view={view} />
          <RunsCard
            entries={entries}
            act={view.act}
            onOpen={(e) => update({ view: 'past', pastRun: e.run.startedAt })}
          />
        </div>
      </div>
    </div>
  );
}

function PastRuns({
  picked,
  finished,
  entries,
  state,
  game,
  update,
}: ViewProps & { picked: RunEntry; finished: readonly RunEntry[] }) {
  const view = runView(state, picked, entries, game, Date.now());
  return (
    <RailLayout
      rail={
        <ListRail title="Past runs" aria-label="Past runs">
          {finished.map((e) => (
            <ListItem
              key={e.run.startedAt}
              picked={e === picked}
              onPick={() => update({ pastRun: e.run.startedAt })}
              label={
                <>
                  Run {e.number}
                  {e.best && <span className="ml-2 text-[11px] text-success">BEST</span>}
                </>
              }
              trailing={formatSplit(e.run.splits.at(-1) ?? 0)}
              detail={[e.run.characterClass, DATE.format(e.run.finishedAt ?? e.run.startedAt)]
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
