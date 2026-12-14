// Main window only: hosts the zone and session widget's synced store and keeps it in step with
// the settings and the shown character's level (the overlay can't read either itself).
import type { GameId } from '@uberexile/domain';
import type { FeatureContext } from '@/core/feature';
import { createSyncedStore } from '@/core/sync';
import type { DashboardSettings } from './settings';
import { INITIAL_WIDGET_STATE, WIDGET_STORE, type WidgetState, widgetReducers } from './state';

export const widgetStore = createSyncedStore<WidgetState, typeof widgetReducers>(
  WIDGET_STORE,
  INITIAL_WIDGET_STATE,
  widgetReducers,
);

export type WidgetStore = Pick<typeof widgetStore, 'getState' | 'dispatch'>;

export interface WidgetSyncDeps {
  getSettings(): DashboardSettings;
  /** Calls `listener` when any dashboard setting changes. Returns a disposer. */
  onSettingsChange(listener: () => void): () => void;
  getLevel(game: GameId): number | null;
  /** Calls `listener` when the session or the stored last character changes. Returns a disposer. */
  onCharacterChange(listener: () => void): () => void;
}

const sameStats = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/** Pushes the widget's settings and level now and on every change. Returns a disposer. */
export function activateWidgetSync(
  ctx: Pick<FeatureContext, 'getGame'>,
  deps: WidgetSyncDeps,
  store: WidgetStore = widgetStore,
): () => void {
  const push = () => {
    const settings = deps.getSettings();
    const next: WidgetState = {
      stats: settings.widgetStats,
      layout: settings.widgetLayout,
      level: deps.getLevel(ctx.getGame()),
    };
    const cur = store.getState();
    // The session changes on every log line; only a real change goes to the overlay.
    if (cur.layout === next.layout && cur.level === next.level && sameStats(cur.stats, next.stats))
      return;
    store.dispatch('set', next);
  };
  push();
  const offSettings = deps.onSettingsChange(push);
  const offCharacter = deps.onCharacterChange(push);
  return () => {
    offSettings();
    offCharacter();
  };
}
