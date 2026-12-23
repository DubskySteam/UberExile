import { describe, expect, it } from 'vitest';
import { GAME_IDS, type GameId } from '../game';
import { listFixturePairs, readExpected, readFixture } from '../test-utils/fixtures';
import {
  compareRun,
  createSplits,
  getReady,
  liveElapsedMs,
  MAX_RUNS,
  numberedRuns,
  progressAt,
  readSplitsInput,
  reduceSplits,
  restartRun,
  SOFTCORE_TRADE,
  type SplitRun,
  type SplitsState,
} from './index';

/** After Get ready. */
const READY = getReady(createSplits(), SOFTCORE_TRADE);

function feed(text: string, s: SplitsState = READY, game: GameId = 'poe1'): SplitsState {
  for (const raw of text.split('\n')) {
    const input = readSplitsInput(raw, game);
    if (input) s = reduceSplits(s, input, game);
  }
  return s;
}

/** A log replayed as if the player pressed Get ready before every run. */
function feedReady(text: string, game: GameId): SplitsState {
  let s = READY;
  for (const raw of text.split('\n')) {
    const input = readSplitsInput(raw, game);
    if (!input) continue;
    if (!s.armed && !s.live) s = getReady(s, s.category);
    s = reduceSplits(s, input, game);
  }
  return s;
}

/** H:MM:SS, so the expected files read like the page. */
function hms(ms: number | null): string | null {
  if (ms === null) return null;
  const t = Math.round(Math.abs(ms) / 1000);
  const h = Math.floor(t / 3600);
  const m = String(Math.floor(t / 60) % 60).padStart(2, '0');
  const sec = String(t % 60).padStart(2, '0');
  return `${ms < 0 ? '-' : ''}${h}:${m}:${sec}`;
}

function signed(ms: number | null): string | null {
  return ms !== null && ms > 0 ? `+${hms(ms)}` : hms(ms);
}

function summarise(run: SplitRun) {
  return {
    character: run.character,
    characterClass: run.characterClass,
    level: run.level,
    finished: run.finishedAt !== null,
    activeMs: hms(run.activeMs),
    splits: run.splits.map(hms),
    deaths: run.deaths,
  };
}

function summariseState(s: SplitsState, game: GameId) {
  const shown = s.live ?? s.runs.at(-1);
  if (!shown) throw new Error('fixture without a run');
  const c = compareRun(shown, s.runs, game);
  const rows = c.rows.map((r) =>
    Object.fromEntries(
      Object.entries({
        act: r.act,
        split: hms(r.split),
        segment: hms(r.segment),
        vsBest: signed(r.vsBest),
        bestSplit: hms(r.bestSplit),
        bestSegment: hms(r.bestSegment),
        mark: r.mark,
        deaths: r.deaths,
      }).filter(([, v]) => v !== null),
    ),
  );
  return {
    live: s.live && summarise(s.live),
    runs: s.runs.map(summarise),
    compare: {
      best: c.best?.character ?? null,
      sumOfBest: hms(c.sumOfBest),
      possibleSave: hms(c.possibleSave),
      rows,
    },
  };
}

const fixtures = GAME_IDS.flatMap((game) =>
  listFixturePairs(game, 'splits').map((name) => [game, name] as const),
);

describe.each(fixtures)('%s splits fixture %s', (game, name) => {
  it('matches the expected runs and comparison', () => {
    const s = feedReady(readFixture(game, 'splits', `${name}.txt`), game);
    expect(summariseState(s, game)).toEqual(readExpected(game, 'splits', name));
  });
});

const L = (time: string, message: string, level = 'INFO') =>
  `2026/01/10 ${time} 1000 a1b2c3d4 [${level} Client 4242] ${message}`;
const area = (time: string, id: string) =>
  L(time, `Generating level 1 area "${id}" with seed 7`, 'DEBUG');

describe('compareRun', () => {
  const MIN = 60_000;
  const run = (startedAt: number, perAct: number): SplitRun => ({
    startedAt,
    seed: startedAt,
    character: null,
    characterClass: null,
    level: null,
    splits: Array.from({ length: 10 }, (_, i) => (i + 1) * perAct * MIN),
    deaths: [],
    activeMs: 10 * perAct * MIN,
    finishedAt: startedAt + 1,
    category: SOFTCORE_TRADE,
    diedAt: null,
  });

  it('marks an old run against the runs before it, and races it against the fastest other', () => {
    const [first, second, third] = [run(1, 30), run(2, 40), run(3, 20)];
    const c = compareRun(second, [first, second, third], 'poe1');
    expect(c.rows.map((r) => r.mark)).toEqual(Array.from({ length: 10 }, () => 'slower'));
    expect(c.best).toBe(third);
    expect(c.rows[0]?.bestSegment).toBe(20 * MIN);
    expect(compareRun(first, [first, second, third], 'poe1').rows[0]?.mark).toBe('best');
  });

  it('numbers the finished runs and the live one by start, not the ones waiting', () => {
    const waiting = { ...run(2, 30), finishedAt: null };
    const live = { ...run(4, 30), finishedAt: null };
    const died = { ...run(5, 30), finishedAt: null, diedAt: 9 };
    const s: SplitsState = {
      ...createSplits(),
      runs: [run(1, 30), waiting, run(3, 30), died],
      live: { ...live, startedAt: 6 },
    };
    expect(numberedRuns(s).map((e) => [e.run.startedAt, e.number, e.live])).toEqual([
      [1, 1, false],
      [3, 2, false],
      [5, 3, false],
      [6, 4, true],
    ]);
  });

  it('races a run only against runs of its own category', () => {
    const hcSsf = { hardcore: true, ssf: true };
    const [sc, hc] = [run(1, 20), { ...run(2, 40), category: hcSsf }];
    const live = { ...run(3, 30), category: hcSsf, finishedAt: null };
    const c = compareRun(live, [sc, hc, live], 'poe1');
    expect(c.best).toBe(hc);
    expect(c.rows[0]?.bestSegment).toBe(30 * MIN);
    expect(c.rows[0]?.mark).toBe('best');
    expect(compareRun(sc, [sc, hc, live], 'poe1').best).toBeNull();
  });
});

describe('progressAt', () => {
  const run = { splits: [600_000, 1_800_000], finishedAt: 1 } as SplitRun;

  it('counts acts done and the share of the act in progress', () => {
    expect(progressAt(run, 300_000)).toBe(0.5);
    expect(progressAt(run, 1_200_000)).toBe(1.5);
    expect(progressAt(run, 9_000_000)).toBe(2);
  });
});

describe('readSplitsInput', () => {
  it('reads a game start, also with a BOM and CRLF', () => {
    expect(
      readSplitsInput('\uFEFF2026/01/10 18:00:00 ***** LOG FILE OPENING *****\r', 'poe1'),
    ).toEqual({
      type: 'client-start',
      at: new Date(2026, 0, 10, 18, 0, 0).getTime(),
    });
  });

  it('times every line, also ones without an event', () => {
    const input = readSplitsInput(L('18:00:05', 'Connecting to instance server'), 'poe1');
    expect(input).toEqual({
      type: 'line',
      at: new Date(2026, 0, 10, 18, 0, 5).getTime(),
      event: null,
    });
    expect(readSplitsInput('not a log line', 'poe1')).toBeNull();
  });
});

describe('reduceSplits', () => {
  const start = feed(
    [area('18:00:00', '1_1_1'), L('18:01:00', ': Exile (Witch) is now level 2')].join('\n'),
  );

  it('ticks the live clock in full while the game runs, an hour away too', () => {
    const at = start.lastAt as number;
    expect(liveElapsedMs(start, at + 60_000)).toBe(120_000);
    expect(liveElapsedMs(start, at + 3_600_000)).toBe(3_660_000);
    expect(liveElapsedMs(createSplits(), at)).toBeNull();
  });

  it('drops the live run on restart and starts again with the next new character', () => {
    const reset = restartRun(start);
    expect([reset.live, reset.runs, reset.armed]).toEqual([null, [], true]);
    const again = feed(area('18:30:00', '1_1_1'), reset);
    expect(again.live?.startedAt).toBe(new Date(2026, 0, 10, 18, 30).getTime());
  });

  it('gives a character remade under the name of a finished run a run of its own', () => {
    const done = feed(
      [area('18:00:00', '1_1_1'), L('18:01:00', ': Exile (Witch) is now level 2')].join('\n'),
    );
    const finished: SplitsState = {
      ...done,
      live: null,
      runs: [{ ...(done.live as SplitRun), finishedAt: 1 }],
    };
    const s = feed(
      [area('20:00:00', '1_1_1'), L('20:01:00', ': Exile (Witch) is now level 2')].join('\n'),
      finished,
    );
    expect(s.live).toMatchObject({ character: 'Exile', level: 2, splits: [] });
    expect(s.runs).toHaveLength(1);
  });

  it("leaves a run that has its owner alone when a party member's new character levels", () => {
    const s = feed(
      [
        area('18:00:00', '1_1_1'),
        L('18:01:00', ': Exile (Witch) is now level 2'),
        L('18:01:30', ': Friend (Templar) is now level 2'),
      ].join('\n'),
    );
    expect(s.live).toMatchObject({ character: 'Exile', characterClass: 'Witch' });
    expect(s.runs).toEqual([]);
  });

  it('never takes a finished character walking back into the first zone for a new run', () => {
    const done = { ...start, live: null, runs: [{ ...(start.live as SplitRun), finishedAt: 1 }] };
    const back = feed(
      [area('19:00:00', '1_1_1'), L('19:01:00', ': Exile (Witch) is now level 70')].join('\n'),
      done,
    );
    expect(back.live).toBeNull();
    expect(back.runs).toHaveLength(1);
  });

  it('keeps the newest runs and drops unfinished ones first when full', () => {
    const run = (startedAt: number, finished: boolean): SplitRun => ({
      ...(start.live as SplitRun),
      startedAt,
      finishedAt: finished ? startedAt + 1 : null,
    });
    const full = Array.from({ length: MAX_RUNS }, (_, i) => run(i + 10, i !== 5));
    const resumed = { ...READY, live: { ...run(1, false), seed: 99 }, runs: full };
    // A fresh start shelves the live run, the oldest of all: the unfinished run at index 5 goes.
    const next = feed(area('18:30:00', '1_1_1'), resumed);
    expect(next.runs).toHaveLength(MAX_RUNS);
    expect(next.runs[0]?.startedAt).toBe(1);
    expect(next.runs.some((r) => r.startedAt === 15)).toBe(false);
  });

  it('starts a PoE2 run on The Riverbank, not on a PoE1 zone', () => {
    expect(feed(area('18:00:00', 'G1_1'), READY, 'poe2').live?.deaths).toHaveLength(6);
    expect(feed(area('18:00:00', '1_1_1'), READY, 'poe2').live).toBeNull();
  });
});
