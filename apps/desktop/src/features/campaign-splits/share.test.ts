import { SOFTCORE_TRADE, type SplitRun, type SplitsState } from '@uberexile/domain/splits';
import { describe, expect, it } from 'vitest';
import type { CampaignProgress } from '@/core/session/main';
import { activateCampaignShare, campaignProgress } from './share';
import { INITIAL_WIDGET_STATE, type SplitsWidgetState } from './state';
import { widgetState } from './widget-sync';

const MIN = 60_000;
const run = (startedAt: number, perAct: number[], finished: boolean): SplitRun => {
  const splits = perAct.map((_, i) => perAct.slice(0, i + 1).reduce((a, b) => a + b, 0) * MIN);
  return {
    startedAt,
    seed: startedAt,
    character: `Exile${startedAt}`,
    characterClass: 'Witch',
    level: null,
    splits,
    deaths: [],
    activeMs: splits.at(-1) ?? 0,
    finishedAt: finished ? startedAt + 1 : null,
    category: SOFTCORE_TRADE,
    diedAt: null,
  };
};

const best = run(1, [20, 30, 40, 30, 30, 30, 40, 40, 40, 40], true);
const live = run(2, [19, 31, 35, 31], false);

describe('campaignProgress', () => {
  it('is the act being played and the gap to the best run at the last split', () => {
    const s: SplitsState = {
      runs: [best],
      live,
      lastAt: 5_000,
      category: SOFTCORE_TRADE,
      armed: true,
      held: false,
      paused: false,
      areaAt: null,
    };
    const w = widgetState(s, 'poe2', null, 'stacked');
    expect(campaignProgress(w, 'poe2')).toEqual({ game: 'poe2', act: 5, vsBestMs: -4 * MIN });
  });

  it('has no gap on a first run, and nothing without a live run', () => {
    const first = widgetState(
      {
        runs: [],
        live,
        lastAt: 5_000,
        category: SOFTCORE_TRADE,
        armed: true,
        held: false,
        paused: false,
        areaAt: null,
      },
      'poe1',
      null,
      'stacked',
    );
    expect(campaignProgress(first, 'poe1')).toEqual({ game: 'poe1', act: 5, vsBestMs: null });
    expect(campaignProgress(INITIAL_WIDGET_STATE, 'poe1')).toBeNull();
  });
});

describe('activateCampaignShare', () => {
  it('publishes now and on each change, and clears on dispose', () => {
    let state: SplitsWidgetState = INITIAL_WIDGET_STATE;
    let listener = () => {};
    const store = {
      getState: () => state,
      subscribe: (l: () => void) => {
        listener = l;
        return () => {
          listener = () => {};
        };
      },
    };
    const sent: (CampaignProgress | null)[] = [];
    const stop = activateCampaignShare({ getGame: () => 'poe1' }, store, (p) => sent.push(p));
    state = widgetState(
      {
        runs: [best],
        live,
        lastAt: 5_000,
        category: SOFTCORE_TRADE,
        armed: true,
        held: false,
        paused: false,
        areaAt: null,
      },
      'poe1',
      null,
      'stacked',
    );
    listener();
    stop();
    listener();
    expect(sent).toEqual([null, { game: 'poe1', act: 5, vsBestMs: -4 * MIN }, null]);
  });
});
