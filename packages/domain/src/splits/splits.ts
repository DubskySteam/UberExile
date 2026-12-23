// Campaign speedrun timer: a pure reducer over every Client.txt line.
import type { GameId } from '../game';
import { logTimeMs, parseLogEvent } from '../log';
import type { LogEvent } from '../log/types';
import { type Campaign, campaignFor } from './campaign';

/** Earlier runs kept; when full, runs left unfinished go first, then the oldest. */
export const MAX_RUNS = 100;

/** How a run is played. The log never says it, so the player picks it. */
export interface RunCategory {
  hardcore: boolean;
  ssf: boolean;
}

export const SOFTCORE_TRADE: RunCategory = { hardcore: false, ssf: false };

export function sameCategory(a: RunCategory, b: RunCategory): boolean {
  return a.hardcore === b.hardcore && a.ssf === b.ssf;
}

/** `SC`, `SC SSF`, `HC`, `HC SSF`, as players write them. */
export function categoryLabel(c: RunCategory): string {
  return `${c.hardcore ? 'HC' : 'SC'}${c.ssf ? ' SSF' : ''}`;
}

export interface SplitRun {
  /** When the first zone was entered (ms since the epoch). */
  startedAt: number;
  /** The first zone's seed: entering that same instance again is not a new run. */
  seed: number;
  /** From the first level-up after the start; null until then. */
  character: string | null;
  /** From the latest level-up: the ascendancy once ascended. */
  characterClass: string | null;
  /** From the latest own level-up; null until then. */
  level: number | null;
  /** Play time when each split was reached, in order. */
  splits: number[];
  /** Own deaths per act, one entry per split of the campaign. */
  deaths: number[];
  /** Play time so far: every moment the game ran, from the first zone after each start. */
  activeMs: number;
  /** When the last split was reached; null while unfinished. */
  finishedAt: number | null;
  /** The one it started with. */
  category: RunCategory;
  /** Hardcore: when the character died, which ended the run; null otherwise. */
  diedAt: number | null;
}

export interface SplitsState {
  /** The run in progress. */
  live: SplitRun | null;
  /** Earlier runs, oldest first: finished ones and unfinished runs of other characters. */
  runs: SplitRun[];
  /** Time of the last log line, or of the game closing. */
  lastAt: number | null;
  /** The category picked last; the next run gets it. */
  category: RunCategory;
  /**
   * After Get ready: the next new character in the first zone starts a run. Nothing is timed
   * without it, so an old character walking into the first zone is never a run. A run's end
   * (finished, Hardcore death, Stop run) clears it.
   */
  armed: boolean;
  /** A run just ended (finished, or a Hardcore death): it is shown until Get ready. */
  held: boolean;
  /** The clock stands: the game closed or started, or the runs were loaded. The next zone resumes it. */
  paused: boolean;
  /** When the last area was entered: a run that finished then is the one just done. */
  areaAt: number | null;
}

export type SplitsInput =
  /** Any log line; `event` when the line is one we understand. */
  | { type: 'line'; at: number; event: LogEvent | null }
  /** `***** LOG FILE OPENING *****`: the game started; the clock stands until the first zone. */
  | { type: 'client-start'; at: number }
  /** The game's window went away: the clock counts up to here, then stands until the next zone. */
  | { type: 'game-closed'; at: number };

const OPENING_RE = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) \*{5} LOG FILE OPENING \*{5}\s*$/;
const TIME_PREFIX_RE = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) /;

export function createSplits(category: RunCategory = SOFTCORE_TRADE): SplitsState {
  return {
    live: null,
    runs: [],
    lastAt: null,
    category,
    armed: false,
    held: false,
    paused: false,
    areaAt: null,
  };
}

/** A raw Client.txt line as splits input, timed by the line itself; null without a timestamp. */
export function readSplitsInput(raw: string, game: GameId): SplitsInput | null {
  const line = raw.replace(/^\uFEFF/, '').replace(/\r$/, '');
  const opening = OPENING_RE.exec(line);
  if (opening) {
    const at = logTimeMs(opening[1] as string);
    return at === null ? null : { type: 'client-start', at };
  }
  const time = TIME_PREFIX_RE.exec(line);
  const at = time ? logTimeMs(time[1] as string) : null;
  if (at === null) return null;
  return { type: 'line', at, event: parseLogEvent(line, game)?.event ?? null };
}

/**
 * The time since the last line, in full: AFK counts while the game runs. Nothing while the clock
 * stands, or when the clock went back.
 */
function counted(s: Pick<SplitsState, 'lastAt' | 'paused'>, at: number): number {
  if (s.lastAt === null || s.paused) return 0;
  return Math.max(0, at - s.lastAt);
}

/** Adds the time up to `at` to the live run. */
function tick(s: SplitsState, at: number): SplitsState {
  const gap = counted(s, at);
  const live = s.live && gap > 0 ? { ...s.live, activeMs: s.live.activeMs + gap } : s.live;
  return { ...s, live, lastAt: at };
}

export function reduceSplits(s: SplitsState, input: SplitsInput, game: GameId): SplitsState {
  if (input.type === 'game-closed') return { ...tick(s, input.at), paused: true };
  if (input.type === 'client-start') return { ...s, lastAt: input.at, paused: true };
  const next = tick(s, input.at);
  if (!input.event) return next;
  const event = input.event;
  switch (event.type) {
    case 'area.generated': {
      const entered = { ...next, paused: false, areaAt: input.at };
      return enterArea(entered, event.areaId, event.seed, input.at, campaignFor(game));
    }
    case 'character.level-up':
      return levelUp(next, event.character, event.characterClass, event.level);
    case 'character.died':
      return died(next, event.character, input.at);
    default:
      return next;
  }
}

/** The category the next run counts in, without getting ready. */
export function pickCategory(s: SplitsState, category: RunCategory): SplitsState {
  return { ...s, category };
}

/** Get ready: the next new character in the first zone starts a run of `category`. */
export function getReady(s: SplitsState, category: RunCategory): SplitsState {
  return { ...s, live: null, category, armed: true, held: false };
}

/** Restart run: drops the run in progress; the next new character starts the clock again. */
export function restartRun(s: SplitsState): SplitsState {
  return { ...s, live: null, armed: true, held: false };
}

/** Stop run: drops the run in progress, or calls off Get ready; nothing is timed until the next. */
export function stopRun(s: SplitsState): SplitsState {
  return { ...s, live: null, armed: false, held: false };
}

/** The clock stands until the next zone: on loading the runs, since nobody saw what came after. */
export function pauseSplits(s: SplitsState): SplitsState {
  return s.paused ? s : { ...s, paused: true };
}

/** The live run's play time at `now`; it stands while paused. */
export function liveElapsedMs(s: SplitsState, now: number): number | null {
  return s.live ? s.live.activeMs + counted(s, now) : null;
}

function enterArea(
  s: SplitsState,
  areaId: string,
  seed: number,
  at: number,
  c: Campaign,
): SplitsState {
  // After Get ready, a new instance of the first zone is a new character. If it is an old one
  // walking back, its next level-up drops the run or picks its own up again.
  if (areaId === c.startAreaId && s.live?.seed !== seed && s.armed) {
    const run: SplitRun = {
      startedAt: at,
      seed,
      character: null,
      characterClass: null,
      level: null,
      splits: [],
      deaths: c.splits.map(() => 0),
      activeMs: 0,
      finishedAt: null,
      category: s.category,
      diedAt: null,
    };
    return { ...s, live: run, runs: shelve(s.runs, s.live) };
  }
  const live = s.live;
  if (!live || c.splits[live.splits.length]?.areaId !== areaId) return s;
  const run = { ...live, splits: [...live.splits, live.activeMs] };
  if (run.splits.length < c.splits.length) return { ...s, live: run };
  const runs = shelve(s.runs, { ...run, finishedAt: at });
  return { ...s, live: null, runs, armed: false, held: true };
}

/** A character's first level-up: every new character starts at level 1. */
const NEW_CHARACTER_LEVEL = 2;

function levelUp(s: SplitsState, name: string, characterClass: string, level: number): SplitsState {
  const live = s.live;
  if (live?.character === name) return { ...s, live: { ...live, characterClass, level } };
  // A new character, even one remade under an old name (a speedrunner after a death): its own run.
  if (live && live.character === null && level === NEW_CHARACTER_LEVEL) {
    return { ...s, live: { ...live, character: name, characterClass, level } };
  }
  // Back on a character with an unfinished run: that run goes on, the live one waits.
  const i = s.armed
    ? s.runs.findLastIndex(
        (r) => r.finishedAt === null && r.diedAt === null && r.character === name,
      )
    : -1;
  if (i >= 0) {
    const resumed = { ...(s.runs[i] as SplitRun), characterClass, level };
    return { ...s, live: resumed, runs: shelve(s.runs.toSpliced(i, 1), live) };
  }
  // Past level 2, an old character walked into the first zone: not a run. Level 2 comes within a
  // minute of the start, so a party member levelling first is the one case this gets wrong.
  if (live && live.character === null) return { ...s, live: null };
  return s; // a party member, or a character without a run
}

function died(s: SplitsState, name: string, at: number): SplitsState {
  const live = s.live;
  // Before its first level-up the run has no owner, so a death then can't be told apart from a
  // party member's: it isn't counted, and a Hardcore run goes on (a new character still gets a
  // new run, by its first zone).
  if (!live || live.character !== name) return s;
  const act = Math.min(live.splits.length, live.deaths.length - 1);
  const run = { ...live, deaths: live.deaths.with(act, (live.deaths[act] ?? 0) + 1) };
  if (!live.category.hardcore) return { ...s, live: run };
  // Hardcore: the character is gone and the run with it. The next one waits for Get ready.
  const runs = shelve(s.runs, { ...run, diedAt: at });
  return { ...s, live: null, runs, armed: false, held: true };
}

/** Adds a run to the earlier ones; a run nobody can resume (no character, no split) is dropped. */
function shelve(runs: SplitRun[], run: SplitRun | null): SplitRun[] {
  if (!run || (run.character === null && run.splits.length === 0)) return runs;
  const all = [...runs, run].sort((a, b) => a.startedAt - b.startedAt);
  while (all.length > MAX_RUNS) {
    const unfinished = all.findIndex(
      (r) => r.finishedAt === null && r.diedAt === null && r !== run,
    );
    const oldest = all[0] === run ? 1 : 0;
    all.splice(unfinished >= 0 ? unfinished : oldest, 1);
  }
  return all;
}
