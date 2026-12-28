// Campaign Splits on the site: one sample run against two earlier ones, drawn from the app's own
// page logic (runView), with a slider that moves the clock.
import {
  campaignPresence,
  formatClock,
  formatDelta,
  formatSplit,
  listRuns,
  runView,
} from './logic.js';
import { mount, store } from './view.js';

const ms = (clock) => clock.split(':').reduce((total, part) => total * 60 + Number(part), 0) * 1000;
const times = (list) => list.split(' ').map(ms);

/** When each act was done: the run on the slider, the best run so far and the first one. */
const SPLITS = times('20:31 48:02 1:23:47 1:54:10 2:35:24 3:05:09 3:42:01 4:26:11 5:10:13 5:50:18');
const BEST = times('22:10 51:40 1:29:20 2:01:55 2:36:30 3:09:15 3:47:40 4:31:05 5:16:50 5:58:30');
const FIRST = times('26:10 59:40 1:41:20 2:17:55 2:56:30 3:33:15 4:15:40 5:03:05 5:52:50 6:41:12');
const DEATHS = [0, 0, 1, 0, 2, 0, 0, 1, 0, 0];

const END = SPLITS.at(-1) / 1000;
/** Seconds of the run per step of the slider, and per frame while it plays. */
const STEP = 30;
const PLAY_STEP = 150;
const FRAME_MS = 80;

const run = store({ at: ms('3:12:48') / 1000, playing: false });

const category = { hardcore: false, ssf: false };
const sample = (startedAt, splits, activeMs, finishedAt = null) => ({
  startedAt,
  seed: startedAt,
  character: 'Exile',
  characterClass: 'Deadeye',
  level: 60,
  splits,
  deaths: DEATHS,
  activeMs,
  finishedAt,
  category,
  diedAt: null,
});

/** The app's stored runs at this point of the sample run. */
function splitsAt(seconds) {
  const activeMs = seconds * 1000;
  const splits = SPLITS.filter((t) => t <= activeMs);
  const finished = splits.length === SPLITS.length;
  const current = sample(3, splits, activeMs, finished ? 4 : null);
  const earlier = [sample(1, FIRST, FIRST.at(-1), 1), sample(2, BEST, BEST.at(-1), 2)];
  return {
    runs: finished ? [...earlier, current] : earlier,
    live: finished ? null : current,
    lastAt: null,
    category,
    armed: true,
    held: finished,
    paused: true,
    areaAt: null,
  };
}

const side = (delta) => (delta < 0 ? 'ahead' : delta > 0 ? 'behind' : null);

function rowView(row) {
  const done = row.state === 'done';
  return {
    act: row.act,
    state: row.state,
    split: row.state === 'running' ? 'running' : formatSplit(row.split),
    segment: row.state === 'todo' ? '' : formatClock(row.segment),
    mark: done ? row.mark : null,
    vsBest: done ? formatDelta(row.vsBest) : '',
    side: done ? side(row.vsBest) : null,
    bestSegment: formatClock(row.bestSegment),
    deaths: row.state === 'todo' ? '' : row.deaths,
  };
}

let timer = 0;
const stop = () => {
  clearInterval(timer);
  timer = 0;
};

function play() {
  const { at, playing } = run.state;
  stop();
  if (playing) return run.set({ playing: false });
  const start = at >= END ? 0 : at;
  // With reduced motion the button goes to the next split instead of running the clock.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const next = SPLITS.find((t) => t / 1000 > start) ?? 0;
    return run.set({ at: at >= END ? 0 : next / 1000 });
  }
  run.set({ playing: true, at: start });
  timer = setInterval(() => {
    const next = Math.min(END, run.state.at + PLAY_STEP);
    if (next >= END) stop();
    run.set({ at: next, playing: next < END });
  }, FRAME_MS);
}

function splitsView({ at, playing }) {
  const state = splitsAt(at);
  const entries = listRuns(state);
  const view = runView(state, entries[0], entries, 'poe1', 0);
  const finished = view.act === null;
  const { delta } = view;
  const title = finished ? 'Finished' : `Act ${view.act}`;
  const clock = formatSplit(view.elapsed);
  return {
    playLabel: playing ? 'Pause' : finished ? 'Play it again' : 'Play the run',
    play,
    step: Math.round(at / STEP),
    done: `${Math.min(100, (at / END) * 100)}%`,
    spoken: `${clock}, ${title}`,
    drag: (event) => {
      stop();
      run.set({ playing: false, at: Math.min(END, Number(event.target.value) * STEP) });
    },
    title,
    clock,
    delta: delta ? formatDelta(delta.ms) : '',
    side: delta ? side(delta.ms) : null,
    deltaNote: !delta
      ? `The best run took ${formatClock(BEST[0])} for this act.`
      : finished
        ? 'vs your next best run'
        : `vs your best run, after Act ${delta.afterAct}`,
    acts: view.rows.map((r) => ({
      act: r.act,
      state: r.state,
      fill: r.state === 'running' ? `${view.fill * 100}%` : null,
    })),
    finished,
    bestAt: view.bestAt ?? 1,
    insight: view.insight ?? 'Every act splits itself at the next town.',
    rows: view.rows.map(rowView),
    bestTitle: `${view.isBest ? 'Next best' : 'Best run'} · Run ${view.bestNumber}`,
    sum: formatSplit(view.comparison.sumOfBest),
    left: formatClock(view.comparison.possibleSave),
    runs: entries.map((e) => ({
      name: `Run ${e.number}`,
      tag: e.live ? 'live' : e.best ? 'best' : '',
      time: e.live ? title : formatSplit(e.run.splits.at(-1)),
    })),
    discord: campaignPresence({
      status: finished ? 'finished' : 'live',
      category: 'SC',
      act: view.act ?? SPLITS.length,
      vsBestMs: delta?.ms ?? null,
      clockStartMs: null,
      timeMs: view.elapsed,
      bestMs: BEST.at(-1),
    }).state,
  };
}

mount(document.getElementById('splits-app'), splitsView, run);
