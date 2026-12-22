// Main window only: hosts the widget's synced store and keeps it in step with the run in progress,
// the zone and the widget's shape (the overlay can read none of them itself).
import type { GameId } from '@uberexile/domain';
import { BREAK_AFTER_MS, type SplitsState } from '@uberexile/domain/splits';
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
import { listRuns, type RunView, runView } from './view';

export const widgetStore = createSyncedStore<SplitsWidgetState, typeof widgetReducers>(
  WIDGET_STORE,
  INITIAL_WIDGET_STATE,
  widgetReducers,
);

export type WidgetStore = Pick<typeof widgetStore, 'getState' | 'dispatch'>;

/** How many of the acts done the stacked widget lists. */
const ROWS = 3;

/** The run in progress for the widget; null when no run is live. */
export function widgetRun(
  s: SplitsState,
  view: RunView | null,
  zone: string | null,
): WidgetRun | null {
  if (!view?.entry.live || view.act === null) return null;
  const { run } = view.entry;
  const done = run.splits.length;
  const rows = view.rows;
  const bestStart = done > 0 ? (rows[done - 1]?.bestSplit ?? null) : 0;
  const bestEnd = rows[done]?.bestSplit ?? null;
  const best = view.comparison.best;
  return {
    number: view.entry.number,
    act: view.act,
    zone,
    activeMs: run.activeMs,
    lastAt: s.lastAt,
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
  const view = live ? runView(s, live, entries, game, s.lastAt ?? 0) : null;
  return { layout, pauseAfterMs: BREAK_AFTER_MS, run: widgetRun(s, view, zone) };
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
