import { SOFTCORE_TRADE, type SplitRun, type SplitsState } from '@uberexile/domain/splits';
import { describe, expect, it, vi } from 'vitest';
import { createSplitsStore, type LeagueSplits } from './runs-store';
import type { SplitsWidgetState } from './state';
import { activateWidgetSync, widgetState } from './widget-sync';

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
const live = { ...run(2, [19, 31, 35, 31], false), activeMs: 120 * MIN };
const state: SplitsState = {
  runs: [best],
  live,
  lastAt: 5_000,
  category: SOFTCORE_TRADE,
  held: false,
};

describe('widgetState', () => {
  const w = widgetState(state, 'poe1', 'The Crossroads', 'stacked');

  it('sends the live run as plain numbers', () => {
    expect(w.run).toMatchObject({
      status: 'live',
      number: 2,
      category: 'SC',
      act: 5,
      zone: 'The Crossroads',
      activeMs: 120 * MIN,
      lastAt: 5_000,
      actStart: 116 * MIN,
      bestSegment: 30 * MIN,
      bestRunAct: { start: 120 * MIN, segment: 30 * MIN },
      delta: -4 * MIN,
      best: 340 * MIN,
    });
  });

  it('lists the last three acts done', () => {
    expect(w.run?.rows.map((r) => [r.act, r.segment / MIN, r.mark, (r.vsBest ?? 0) / MIN])).toEqual(
      [
        [2, 31, 'slower', 0],
        [3, 35, 'best', -5],
        [4, 31, 'slower', -4],
      ],
    );
  });

  it('sends the next run getting ready between runs, with its category', () => {
    const between = { ...state, live: null };
    expect(widgetState(between, 'poe1', "Lioneye's Watch", 'across').run).toMatchObject({
      status: 'ready',
      number: 2,
      category: 'SC',
      act: 1,
      zone: 'The Twilight Strand',
      activeMs: 0,
      lastAt: null,
      rows: [],
      best: 340 * MIN,
    });
    const hc = { ...between, category: { hardcore: true, ssf: true } };
    expect(widgetState(hc, 'poe2', null, 'across').run).toMatchObject({
      category: 'HC SSF',
      zone: 'The Riverbank',
      best: null,
    });
  });

  it('keeps a Hardcore run that died, its clock standing, until Get ready', () => {
    const HC = { hardcore: true, ssf: false };
    const died = { ...live, category: HC, diedAt: 9_000 };
    const held: SplitsState = {
      ...state,
      live: null,
      held: true,
      category: HC,
      runs: [{ ...best, category: HC }, died],
    };
    const r = widgetState(held, 'poe1', 'The Crossroads', 'stacked').run;
    expect(r).toMatchObject({
      status: 'died',
      number: 2,
      category: 'HC',
      act: 5,
      zone: null,
      activeMs: 120 * MIN,
      lastAt: null,
      delta: -4 * MIN,
    });
    expect(r?.rows).toHaveLength(3);
    expect(widgetState({ ...held, held: false }, 'poe1', null, 'stacked').run?.status).toBe(
      'ready',
    );
  });
});

describe('activateWidgetSync', () => {
  it('pushes on a change and skips the same state', async () => {
    const file: LeagueSplits[] = [{ game: 'poe1', league: 'Keepers', state }];
    const splits = createSplitsStore({ read: async () => file, write: async () => {} });
    const stopStore = splits.start();
    await Promise.resolve();
    await Promise.resolve();
    const dispatch = vi.fn((_: 'set', _s: SplitsWidgetState) => {});
    let changed = () => {};
    let layout: 'stacked' | 'across' = 'stacked';
    const stop = activateWidgetSync(
      { getGame: () => 'poe1' },
      {
        getLeague: () => 'Keepers',
        getLayout: () => layout,
        getZone: () => null,
        onChange: (l) => {
          changed = l;
          return () => {};
        },
      },
      splits,
      { getState: () => ({}) as SplitsWidgetState, dispatch },
    );
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0]?.[1].run?.number).toBe(2);
    changed();
    expect(dispatch).toHaveBeenCalledTimes(1);
    layout = 'across';
    changed();
    expect(dispatch.mock.calls.at(-1)?.[1].layout).toBe('across');
    stop();
    stopStore();
  });
});
