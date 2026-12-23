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

const FLAGS = {
  category: SOFTCORE_TRADE,
  armed: true,
  held: false,
  paused: false,
  areaAt: null,
};
const best = run(1, [20, 30, 40, 30, 30, 30, 40, 40, 40, 40], true);
const live = run(2, [19, 31, 35, 31], false);

describe('campaignProgress', () => {
  const s: SplitsState = { runs: [best], live, lastAt: 5_000, ...FLAGS };
  const share = (state: SplitsState, game: 'poe1' | 'poe2' = 'poe1') =>
    campaignProgress(widgetState(state, game, null, 'stacked'), game);
  const BEST = 340 * MIN;

  it('is the live run: its act, the gap at the last split, and when its clock started', () => {
    expect(share(s, 'poe2')).toEqual({
      game: 'poe2',
      status: 'live',
      category: 'SC',
      act: 5,
      vsBestMs: -4 * MIN,
      clockStartMs: 5_000 - live.activeMs,
      timeMs: null,
      bestMs: BEST,
    });
  });

  it('has no gap or best on a first run, and no clock start while the clock stands', () => {
    expect(share({ ...s, runs: [] })).toMatchObject({ vsBestMs: null, bestMs: null });
    expect(share({ ...s, paused: true })?.clockStartMs).toBeNull();
  });

  it('is a Hardcore run that died until Get ready, a finished one only where it finished', () => {
    const died = { ...live, diedAt: 6_000 };
    expect(share({ ...s, live: null, held: true, runs: [best, died] })).toMatchObject({
      status: 'died',
      act: 5,
      timeMs: live.activeMs,
      clockStartMs: null,
    });
    const done = { ...run(2, [19, 31, 35, 31, 30, 30, 40, 40, 40, 40], true), finishedAt: 7_000 };
    const ended = { ...s, live: null, held: true, armed: false, runs: [best, done] };
    expect(share({ ...ended, areaAt: 7_000 })).toMatchObject({
      status: 'finished',
      act: 10,
      vsBestMs: -4 * MIN,
      timeMs: 336 * MIN,
    });
    expect(share({ ...ended, areaAt: 8_000 })).toBeNull();
  });

  it('is nothing between runs', () => {
    expect(share({ ...s, live: null })).toBeNull();
    expect(share({ ...s, live: null, armed: false })).toBeNull();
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
    state = widgetState({ runs: [best], live, lastAt: 5_000, ...FLAGS }, 'poe1', null, 'stacked');
    listener();
    stop();
    listener();
    expect(sent.map((p) => p && [p.status, p.act, p.vsBestMs])).toEqual([
      null,
      ['live', 5, -4 * MIN],
      null,
    ]);
  });
});
