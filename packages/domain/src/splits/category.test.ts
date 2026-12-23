// Run categories and Hardcore deaths: synthetic log lines (no real log needed: the input is
// the reducer's own state).
import { describe, expect, it } from 'vitest';
import {
  categoryLabel,
  createSplits,
  getReady,
  MAX_RUNS,
  readSplitsInput,
  reduceSplits,
  SOFTCORE_TRADE,
  type SplitRun,
  type SplitsState,
} from './index';

function feed(
  text: string,
  s: SplitsState = getReady(createSplits(), SOFTCORE_TRADE),
): SplitsState {
  for (const raw of text.split('\n')) {
    const input = readSplitsInput(raw, 'poe1');
    if (input) s = reduceSplits(s, input, 'poe1');
  }
  return s;
}

const L = (time: string, message: string, level = 'INFO') =>
  `2026/01/10 ${time} 1000 a1b2c3d4 [${level} Client 4242] ${message}`;
const area = (time: string, id: string) =>
  L(time, `Generating level 1 area "${id}" with seed 7`, 'DEBUG');

describe('categories and Hardcore deaths', () => {
  const HC = { hardcore: true, ssf: false };
  const start = [area('18:00:00', '1_1_1'), L('18:01:00', ': Exile (Witch) is now level 2')];

  it('starts a run with the category it got ready in', () => {
    const s = feed(start.join('\n'), getReady(createSplits(), HC));
    expect(s.live?.category).toEqual(HC);
    expect(feed(start.join('\n')).live?.category).toEqual(SOFTCORE_TRADE);
  });

  it('only counts a Softcore death', () => {
    const s = feed([...start, L('18:02:00', ': Exile has been slain.')].join('\n'));
    expect(s.live).toMatchObject({ character: 'Exile', diedAt: null });
    expect(s.live?.deaths[0]).toBe(1);
    expect(s.held).toBe(false);
  });

  it('ends a Hardcore run on a death and starts no run on its own after it', () => {
    const died = feed(
      [...start, L('18:02:00', ': Exile has been slain.')].join('\n'),
      getReady(createSplits(), HC),
    );
    expect(died.live).toBeNull();
    expect([died.held, died.armed]).toEqual([true, false]);
    expect(died.runs).toEqual([
      expect.objectContaining({
        character: 'Exile',
        finishedAt: null,
        deaths: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      }),
    ]);
    expect(died.runs[0]?.diedAt).toBe(died.lastAt);
    // A new character in the first zone, and the dead one in Standard: neither starts a run.
    const after = feed(
      [
        area('18:10:00', '1_1_1'),
        L('18:11:00', ': Exile (Witch) is now level 2'),
        L('18:12:00', ': Exile (Witch) is now level 9'),
      ].join('\n'),
      died,
    );
    expect([after.live, after.runs.length]).toEqual([null, 1]);
  });

  it('gets ready: a new category, the run in progress dropped, the hold lifted', () => {
    const died = feed(
      [...start, L('18:02:00', ': Exile has been slain.')].join('\n'),
      getReady(createSplits(), HC),
    );
    const ssf = { hardcore: true, ssf: true };
    const ready = getReady(died, ssf);
    expect([ready.held, ready.armed, ready.category, ready.live]).toEqual([false, true, ssf, null]);
    const next = feed(
      [area('18:10:00', '1_1_1'), L('18:11:00', ': Exile (Witch) is now level 2')].join('\n'),
      ready,
    );
    expect(next.live).toMatchObject({ character: 'Exile', category: ssf, diedAt: null });
    const live = feed(start.join('\n'));
    expect(getReady(live, HC)).toMatchObject({ live: null, runs: [], category: HC });
  });

  it('keeps runs that died over runs left unfinished when full', () => {
    const base = feed(
      [area('18:00:00', '1_1_1'), L('18:01:00', ': Exile (Witch) is now level 2')].join('\n'),
    );
    const run = (startedAt: number, how: 'died' | 'open'): SplitRun => ({
      ...(base.live as SplitRun),
      startedAt,
      diedAt: how === 'died' ? startedAt + 1 : null,
    });
    const full = Array.from({ length: MAX_RUNS }, (_, i) => run(i + 10, i === 7 ? 'open' : 'died'));
    const s = feed(area('19:00:00', '1_1_1'), {
      ...getReady(createSplits(), SOFTCORE_TRADE),
      live: { ...run(1, 'open'), seed: 99 },
      runs: full,
    });
    expect(s.runs).toHaveLength(MAX_RUNS);
    expect(s.runs.some((r) => r.startedAt === 17)).toBe(false);
    expect(s.runs.filter((r) => r.diedAt !== null)).toHaveLength(MAX_RUNS - 1);
  });
});

describe('categoryLabel', () => {
  it('writes a category as players do', () => {
    const all = [false, true].flatMap((hardcore) =>
      [false, true].map((ssf) => ({ hardcore, ssf })),
    );
    expect(all.map(categoryLabel)).toEqual(['SC', 'SC SSF', 'HC', 'HC SSF']);
  });
});
