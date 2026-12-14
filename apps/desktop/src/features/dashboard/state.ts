// Overlay-safe: the zone and session widget's synced store (name, state, reducers). The main
// window hosts it (widget-store.ts) and keeps it in step; the widget mirrors it.
import { DEFAULT_WIDGET_STATS, type SessionStat, type WidgetLayout } from './session-widget';

export const WIDGET_STORE = 'dashboard.widget';

export interface WidgetState {
  stats: SessionStat[];
  layout: WidgetLayout;
  /** The shown character's level, including the stored last character. */
  level: number | null;
}

export const INITIAL_WIDGET_STATE: WidgetState = {
  stats: [...DEFAULT_WIDGET_STATS],
  layout: 'horizontal',
  level: null,
};

export const widgetReducers = {
  set: (_s: WidgetState, next: WidgetState): WidgetState => next,
};
