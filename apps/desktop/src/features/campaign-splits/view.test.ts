import { SOFTCORE_TRADE, type SplitRun, type SplitsState } from '@uberexile/domain/splits';
import { describe, expect, it } from 'vitest';
import { formatDelta, formatSplit } from './format';
import { heldRun, listRuns, readyView, runTime, runView } from './view';

/** `1:02:03` or `20:31` → ms. */
const t = (clock: string) =>
  clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0) * 1000;

const run = (startedAt: number, splits: string[], extra: Partial<SplitRun> = {}): SplitRun => ({
  startedAt,
  seed: startedAt,
  character: `Exile${startedAt}`,
  characterClass: 'Deadeye',
  level: null,
  splits: splits.map(t),
  deaths: Array.from({ length: 10 }, () => 0),
  activeMs: t(splits.at(-1) ?? '0'),
  finishedAt: splits.length === 10 ? startedAt + 1 : null,
  category: SOFTCORE_TRADE,
  diedAt: null,
  ...extra,
});

// The numbers drawn on the page board: run 2 is the best, run 3 is in act 7.
const RUN2 = [
  '22:10',
  '51:40',
  '1:29:20',
  '2:01:55',
  '2:36:30',
  '3:09:15',
  '3:47:40',
  '4:31:05',
  '5:16:50',
  '5:58:30',
];
const RUN1 = [...RUN2.slice(0, 9).map((s, i) => t(s) + (i + 1) * t('4:00')), t('6:41:12')];
const NOW = 1_000_000;
const state: SplitsState = {
  runs: [
    { ...run(1, []), splits: RUN1, activeMs: RUN1.at(-1) as number, finishedAt: 2 },
    run(2, RUN2),
  ],
  live: run(3, ['20:31', '48:02', '1:23:47', '1:54:10', '2:35:24', '3:05:09'], {
    activeMs: t('3:12:47'),
    deaths: [0, 0, 1, 0, 2, 0, 0, 0, 0, 0],
  }),
  lastAt: NOW,
  category: SOFTCORE_TRADE,
  armed: true,
  held: false,
  paused: false,
  areaAt: null,
};

describe('listRuns', () => {
  it('lists the live run and the finished ones, newest first, with the best marked', () => {
    expect(listRuns(state).map((e) => [e.number, e.live, e.best])).toEqual([
      [3, true, false],
      [2, false, true],
      [1, false, false],
    ]);
  });

  it('leaves out unfinished runs of other characters', () => {
    const shelved = { ...state, runs: [...state.runs, run(4, ['20:00'])] };
    expect(listRuns(shelved)).toHaveLength(3);
  });
});

describe('runView', () => {
  const entries = listRuns(state);
  const view = runView(state, entries[0] as (typeof entries)[0], entries, 'poe1', NOW);

  it('reads the live run as the board draws it', () => {
    expect(formatSplit(view.elapsed)).toBe('3:12:47');
    expect(view.act).toBe(7);
    expect(view.delta && [formatDelta(view.delta.ms), view.delta.afterAct]).toEqual(['−4:06', 6]);
    expect(view.bestNumber).toBe(2);
    expect(Math.round(view.fill * 100)).toBe(20);
    expect(Math.round((view.bestAt ?? 0) * 100)).toBe(61);
  });

  it('marks new best and slower segments, and fills in the best run ahead', () => {
    expect(
      view.rows.map((r) => [r.state, r.mark, r.bestSegment && formatSplit(r.bestSegment)]),
    ).toEqual([
      ['done', 'best', '0:20:31'],
      ['done', 'best', '0:27:31'],
      ['done', 'best', '0:35:45'],
      ['done', 'best', '0:30:23'],
      ['done', 'slower', '0:34:35'],
      ['done', 'best', '0:29:45'],
      ['running', null, '0:38:25'],
      ['todo', null, '0:43:25'],
      ['todo', null, '0:45:45'],
      ['todo', null, '0:41:40'],
    ]);
    expect(formatSplit(view.rows[6]?.segment ?? 0)).toBe('0:07:38');
    expect(formatSplit(view.rows[9]?.split ?? 0)).toBe('5:58:30');
  });

  it('sums the best segments and what a run of them would save', () => {
    expect(formatSplit(view.comparison.sumOfBest ?? 0)).toBe('5:47:45');
    expect(formatSplit(view.comparison.possibleSave ?? 0)).toBe('0:10:45');
  });

  it('says which act cost the most', () => {
    expect(view.insight).toBe(
      'Act 5 cost you 6:39 over your best segment, with 2 deaths. Every other act so far is a new best.',
    );
  });

  it('has nothing to say on the first run', () => {
    const first: SplitsState = { ...state, runs: [] };
    const [only] = listRuns(first);
    expect(only && runView(first, only, [only], 'poe1', NOW).insight).toBeNull();
  });

  it('compares the best run with the next best', () => {
    const best = entries[1] as (typeof entries)[1];
    const v = runView(state, best, entries, 'poe1', NOW);
    expect([v.isBest, v.bestNumber, v.act, v.bestAt]).toEqual([true, 1, null, null]);
    expect(v.insight).toBe('Every act is a new best.');
    expect(formatSplit(v.elapsed)).toBe('5:58:30');
  });
});

describe('between runs and after a Hardcore death', () => {
  const HC = { hardcore: true, ssf: false };
  const between: SplitsState = { ...state, live: null };

  it('gets the next run ready to race the best run of its category', () => {
    const v = readyView(between, listRuns(between), 'poe1');
    expect([v.entry.number, v.act, v.delta, v.elapsed]).toEqual([3, null, null, 0]);
    expect(v.rows.every((r) => r.state === 'todo' && r.mark === null)).toBe(true);
    expect(formatSplit(v.rows[9]?.split ?? 0)).toBe('5:58:30');
    expect(v.bestNumber).toBe(2);
    const hc = readyView({ ...between, category: HC }, listRuns(between), 'poe1');
    expect([hc.comparison.best, hc.rows[0]?.split]).toEqual([null, null]);
  });

  it('marks the best run per category', () => {
    // Slower than the Softcore best, and still the best Hardcore run.
    const hcRun = run(4, RUN2, { category: HC, splits: RUN2.map((s) => t(s) + t('1:00')) });
    const s: SplitsState = { ...between, runs: [...between.runs, hcRun] };
    expect(listRuns(s).map((e) => [e.number, e.best])).toEqual([
      [3, true],
      [2, true],
      [1, false],
    ]);
  });

  it('reads a Hardcore run that died as died in its act, at its time then', () => {
    const live = state.live as SplitRun;
    const died = { ...live, category: HC, diedAt: NOW, activeMs: t('3:20:11') };
    const s: SplitsState = {
      ...state,
      live: null,
      held: true,
      runs: [...state.runs.map((r) => ({ ...r, category: HC })), died],
    };
    const entries = listRuns(s);
    const entry = entries.find((e) => e.run === died);
    expect(entry?.number).toBe(3);
    const v = entry && runView(s, entry, entries, 'poe1', NOW);
    expect([v?.died, v?.act, v?.rows[6]?.state, v?.fill]).toEqual([true, 7, 'died', 0]);
    expect(formatSplit(v?.rows[6]?.segment ?? 0)).toBe('0:15:02');
    expect(v?.insight).toBe(
      'Act 5 cost you 6:39 over your best segment, with 2 deaths. Every other act before Act 7 is a new best.',
    );
    expect(entry && formatSplit(runTime(entry))).toBe('3:20:11');
  });

  it('holds the run that ended last until Get ready, a finished one too', () => {
    const live = state.live as SplitRun;
    const died = { ...live, category: HC, diedAt: NOW - 1, activeMs: t('3:20:11') };
    const ended = { ...state, live: null, held: true, runs: [...state.runs, died] };
    expect(heldRun(ended, listRuns(ended))?.run).toBe(died);
    expect(heldRun({ ...ended, held: false }, listRuns(ended))).toBeNull();
    // Without the death: run 2, which finished after run 1.
    const finished = { ...ended, runs: state.runs };
    expect(heldRun(finished, listRuns(finished))?.number).toBe(2);
  });

  it('stands the live clock while paused', () => {
    const paused = { ...state, paused: true };
    const entries = listRuns(paused);
    const v = runView(paused, entries[0] as (typeof entries)[0], entries, 'poe1', NOW + 60_000);
    expect([v.paused, formatSplit(v.elapsed)]).toEqual([true, '3:12:47']);
    const running = runView(
      state,
      entries[0] as (typeof entries)[0],
      entries,
      'poe1',
      NOW + 60_000,
    );
    expect([running.paused, formatSplit(running.elapsed)]).toEqual([false, '3:13:47']);
  });
});
