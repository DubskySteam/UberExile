// Get ready, Restart run, Stop run and the clock standing while the game is closed: synthetic log
// lines (no real log needed: the input is the reducer's own state).
import { describe, expect, it } from 'vitest';
import {
  createSplits,
  getReady,
  liveElapsedMs,
  pauseSplits,
  pickCategory,
  readSplitsInput,
  reduceSplits,
  restartRun,
  SOFTCORE_TRADE,
  type SplitRun,
  type SplitsState,
  stopRun,
} from './index';

function feed(text: string, s: SplitsState): SplitsState {
  for (const raw of text.split('\n')) {
    const input = readSplitsInput(raw, 'poe1');
    if (input) s = reduceSplits(s, input, 'poe1');
  }
  return s;
}

const L = (time: string, message: string, level = 'INFO') =>
  `2026/01/10 ${time} 1000 a1b2c3d4 [${level} Client 4242] ${message}`;
const area = (time: string, id: string, seed = 7) =>
  L(time, `Generating level 1 area "${id}" with seed ${seed}`, 'DEBUG');
const at = (time: string) => new Date(`2026-01-10T${time}`).getTime();
const closed = (s: SplitsState, time: string) =>
  reduceSplits(s, { type: 'game-closed', at: at(time) }, 'poe1');

const READY = getReady(createSplits(), SOFTCORE_TRADE);
const start = [area('18:00:00', '1_1_1'), L('18:01:00', ': Exile (Witch) is now level 2')];
const ACT_TOWNS = [
  '1_2_town',
  '1_3_town',
  '1_4_town',
  '1_5_town',
  '2_6_town',
  '2_7_town',
  '2_8_town',
  '2_9_town',
  '2_10_town',
  '2_11_endgame_town',
];

describe('Get ready', () => {
  it('times nothing before it: an endgame character in the first zone is no run', () => {
    const s = feed(
      [area('18:00:00', '1_1_1'), L('18:05:00', ': Exile (Witch) is now level 2')].join('\n'),
      createSplits(),
    );
    expect([s.live, s.runs, s.armed]).toEqual([null, [], false]);
  });

  it('starts the clock with the next new character, in the category picked', () => {
    const hc = { hardcore: true, ssf: false };
    const picked = pickCategory(createSplits(), hc);
    expect([picked.category, picked.armed]).toEqual([hc, false]);
    const s = feed(start.join('\n'), getReady(picked, picked.category));
    expect(s.live).toMatchObject({ character: 'Exile', category: hc });
    expect(s.armed).toBe(true);
  });

  it('is needed again after a finished run, which stays shown until then', () => {
    const towns = ACT_TOWNS.map((id, i) => area(`18:${String(10 + i).padStart(2, '0')}:00`, id));
    const done = feed([...start, ...towns].join('\n'), READY);
    expect(done.live).toBeNull();
    expect(done.runs[0]?.finishedAt).toBe(at('18:19:00'));
    expect([done.armed, done.held, done.areaAt]).toEqual([false, true, at('18:19:00')]);
    const next = feed(area('19:00:00', '1_1_1', 99), done);
    expect([next.live, next.runs.length]).toEqual([null, 1]);
  });

  it('drops a run whose first level-up is past level 2, and stays ready', () => {
    const walkedIn = feed(
      [area('18:00:00', '1_1_1'), L('18:30:00', ': Veteran (Slayer) is now level 95')].join('\n'),
      READY,
    );
    expect([walkedIn.live, walkedIn.runs, walkedIn.armed]).toEqual([null, [], true]);
    expect(feed(start.join('\n'), walkedIn).live).toMatchObject({ character: 'Exile' });
  });

  it("picks a character's unfinished run up again only while ready", () => {
    const own = feed(start.join('\n'), READY).live as SplitRun;
    const away: SplitsState = { ...createSplits(), runs: [own] };
    const level = L('20:00:00', ': Exile (Witch) is now level 3');
    expect(feed(level, away).live).toBeNull();
    expect(feed(level, getReady(away, SOFTCORE_TRADE)).live).toMatchObject({ level: 3 });
  });
});

describe('Restart run and Stop run', () => {
  const live = feed(start.join('\n'), READY);

  it('Restart drops the run and starts the clock with the next new character', () => {
    const s = restartRun({ ...live, armed: false, held: true });
    expect([s.live, s.armed, s.held]).toEqual([null, true, false]);
    expect(feed(area('18:30:00', '1_1_1', 99), s).live?.startedAt).toBe(at('18:30:00'));
  });

  it('Stop drops the run and times nothing until Get ready; it also calls Get ready off', () => {
    const s = stopRun(live);
    expect([s.live, s.armed, s.held, s.runs]).toEqual([null, false, false, []]);
    expect(feed(area('18:30:00', '1_1_1', 99), s).live).toBeNull();
    expect(stopRun(READY).armed).toBe(false);
  });
});

describe('the clock while the game is closed', () => {
  const live = feed(start.join('\n'), READY);

  it('counts up to the close, stands, and goes on at the next zone', () => {
    const shut = closed(live, '18:04:00');
    expect([shut.paused, shut.live?.activeMs]).toEqual([true, 240_000]);
    expect(liveElapsedMs(shut, at('20:00:00'))).toBe(240_000);
    const back = feed(
      [
        '2026/01/10 20:00:00 ***** LOG FILE OPENING *****',
        L('20:01:00', 'Async connecting to lon.login.pathofexile.com:20487'),
        area('20:03:00', '1_1_2'),
        L('20:04:00', ': Exile (Witch) is now level 3'),
      ].join('\n'),
      shut,
    );
    expect([back.paused, back.live?.activeMs]).toEqual([false, 300_000]);
  });

  it('stands from a game start until the first zone, also without a close', () => {
    const restarted = feed(
      [
        '2026/01/10 18:30:00 ***** LOG FILE OPENING *****',
        L('18:32:00', 'Async connecting to lon.login.pathofexile.com:20487'),
      ].join('\n'),
      live,
    );
    expect([restarted.paused, restarted.live?.activeMs]).toEqual([true, 60_000]);
    expect(liveElapsedMs(restarted, at('18:40:00'))).toBe(60_000);
  });

  it('stands after the runs are loaded, until the next zone', () => {
    const loaded = pauseSplits(live);
    expect(feed(L('21:00:00', ': Exile has been slain.'), loaded).live?.activeMs).toBe(60_000);
    expect(feed(area('21:00:00', '1_1_2'), loaded).paused).toBe(false);
    expect(pauseSplits(loaded)).toBe(loaded);
  });

  it('never takes time back: a close before the last line, or the clock going back', () => {
    const early = closed(live, '18:00:30');
    expect([early.paused, early.live?.activeMs]).toEqual([true, 60_000]);
    // Clocks set back an hour (summer time ending): that line adds nothing, the next ones count.
    const back = feed([L('17:02:00', 'x'), L('17:03:00', 'y')].join('\n'), live);
    expect(back.live?.activeMs).toBe(120_000);
  });

  it('counts an hour without a log line in full while the game runs', () => {
    const afk = feed(area('19:01:00', '1_1_2'), live);
    expect(afk.live?.activeMs).toBe(3_660_000);
  });
});
