// Main window only: hosts the widget's synced store and keeps it in step with the run in progress,
// the zone and the widget's shape (the overlay can read none of them itself).
import type { GameId } from '@uberexile/domain';
import { categoryLabel, type SplitsState } from '@uberexile/domain/splits';
import type { FeatureContext } from '@/core/feature';
import { createSyncedStore } from '@/core/sync';
import { leagueSplits, type SplitsStore, splitsStore } from './runs-store';
import type { WidgetLayout } from './settings';
import {
  INITIAL_WIDGET_STATE,
  type SplitsWidgetState,
  WIDGET_STORE,
  type WidgetRun,
  widgetReducers,
} from './state';
import { heldRun, listRuns, type RunView, readyView, runView, START_ZONE } from './view';

export const widgetStore = createSyncedStore<SplitsWidgetState, typeof widgetReducers>(
  WIDGET_STORE,
  INITIAL_WIDGET_STATE,
  widgetReducers,
);

export type WidgetStore = Pick<typeof widgetStore, 'getState' | 'dispatch'>;

/** How many of the acts done the stacked widget lists. */
const ROWS = 3;

/** The widget's run from the page's view of it. */
export function widgetRun(
  s: SplitsState,
  view: RunView,
  zone: string | null,
  status: WidgetRun['status'],
): WidgetRun {
  const { run } = view.entry;
  const done = run.splits.length;
  const rows = view.rows;
  const bestStart = done > 0 ? (rows[done - 1]?.bestSplit ?? null) : 0;
  const bestEnd = rows[done]?.bestSplit ?? null;
  const best = view.comparison.best;
  return {
    status,
    number: view.entry.number,
    category: categoryLabel(run.category),
    act: view.act ?? (status === 'finished' ? done : 1),
    zone,
    activeMs: run.activeMs,
    lastAt: status === 'live' ? s.lastAt : null,
    paused: status === 'live' && s.paused,
    endedHere: status === 'finished' && run.finishedAt === s.areaAt,
    actStart: run.splits.at(-1) ?? 0,
    bestSegment: rows[done]?.bestSegment ?? null,
    bestRunAct:
      bestStart !== null && bestEnd !== null
        ? { start: bestStart, segment: bestEnd - bestStart }
        : null,
    delta: view.delta?.ms ?? null,
    rows: rows.slice(Math.max(0, done - ROWS), done).map((r) => ({
      act: r.act,
      segment: r.segment ?? 0,
      mark: r.mark,
      vsBest: r.vsBest,
    })),
    best: best ? (best.splits.at(-1) ?? null) : null,
    sumOfBest: view.comparison.sumOfBest,
  };
}

/** The widget's state for a league's runs. */
export function widgetState(
  s: SplitsState,
  game: GameId,
  zone: string | null,
  layout: WidgetLayout,
): SplitsWidgetState {
  const entries = listRuns(s);
  const live = entries.find((e) => e.live);
  // As on the page: after a run ended, that run until Get ready.
  const held = heldRun(s, entries);
  const at = s.lastAt ?? 0;
  const run = live
    ? widgetRun(s, runView(s, live, entries, game, at), zone, 'live')
    : held
      ? widgetRun(
          s,
          runView(s, held, entries, game, at),
          null,
          held.run.diedAt !== null ? 'died' : 'finished',
        )
      : widgetRun(s, readyView(s, entries, game), START_ZONE[game], s.armed ? 'ready' : 'idle');
  return { layout, run };
}

export interface WidgetSyncDeps {
  getLeague(game: GameId): string;
  getLayout(): WidgetLayout;
  getZone(): string | null;
  /** Calls `listener` when the settings, the league or the zone may have changed. */
  onChange(listener: () => void): () => void;
}

/** Pushes the widget's state now and whenever it changes. Returns a disposer. */
export function activateWidgetSync(
  ctx: Pick<FeatureContext, 'getGame'>,
  deps: WidgetSyncDeps,
  splits: SplitsStore = splitsStore,
  store: WidgetStore = widgetStore,
): () => void {
  let seen: readonly unknown[] = [];
  let last = '';
  const push = () => {
    const game = ctx.getGame();
    const value = splits.useStore.getState().value;
    const league = deps.getLeague(game);
    const zone = deps.getZone();
    const layout = deps.getLayout();
    // Most session and settings updates change none of these.
    const inputs = [value, game, league, zone, layout];
    if (inputs.every((v, i) => v === seen[i])) return;
    seen = inputs;
    const next = widgetState(leagueSplits(value, game, league), game, zone, layout);
    // A log line moves the run's clock, so each batch is sent once; a change elsewhere (another
    // league's runs, the same zone again) is not.
    const key = JSON.stringify(next);
    if (key === last) return;
    last = key;
    store.dispatch('set', next);
  };
  push();
  const offSplits = splits.useStore.subscribe(push);
  const offDeps = deps.onChange(push);
  return () => {
    offSplits();
    offDeps();
  };
}
