// Overlay-safe: the Campaign Splits widget's synced store (name, state, reducer). The main window
// works the run out and syncs plain numbers; the widget only ticks the clock between log lines.

export const WIDGET_STORE = 'campaign-splits.widget';

export interface WidgetRow {
  act: number;
  segment: number;
  mark: 'best' | 'slower' | null;
  /** Against the best run at this split; null without one. */
  vsBest: number | null;
}

/**
 * The run the widget shows, as of its last log line: the one in progress (`live`); a run that
 * ended (`finished`, or `died` in Hardcore), until Get ready; the next one waiting for a new
 * character (`ready`); or nothing timed until Get ready (`idle`).
 */
export interface WidgetRun {
  status: 'live' | 'finished' | 'died' | 'ready' | 'idle';
  number: number;
  /** `SC`, `HC SSF` and so on. */
  category: string;
  /** The act being played, the first while ready, the last once finished, or where it died. */
  act: number;
  /** The campaign zone the character is in, when known; while ready, the zone that starts it. */
  zone: string | null;
  /** Play time at `lastAt`. */
  activeMs: number;
  /** Null unless live. */
  lastAt: number | null;
  /** Live, and the clock stands until the next zone: the game closed, or UberExile started. */
  paused: boolean;
  /** Finished, and the player is still in the zone it finished in. */
  endedHere: boolean;
  /** This run's last split: where the act being played started. */
  actStart: number;
  /** The fastest this act has gone, for how full the act is. */
  bestSegment: number | null;
  /** Where the best run started and spent this act, for where it was at this time. */
  bestRunAct: { start: number; segment: number } | null;
  /** Against the best run at the last split. */
  delta: number | null;
  /** The last acts done, oldest first. */
  rows: WidgetRow[];
  /** The best run's final time. */
  best: number | null;
  sumOfBest: number | null;
}

export interface SplitsWidgetState {
  layout: 'stacked' | 'across';
  run: WidgetRun | null;
}

export const INITIAL_WIDGET_STATE: SplitsWidgetState = { layout: 'stacked', run: null };

export const widgetReducers = {
  set: (_s: SplitsWidgetState, next: SplitsWidgetState): SplitsWidgetState => next,
};
