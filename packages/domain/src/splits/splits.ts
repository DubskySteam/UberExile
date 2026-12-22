// Campaign speedrun timer: a pure reducer over every Client.txt line.
import type { GameId } from '../game';
import { logTimeMs, parseLogEvent } from '../log';
import type { LogEvent } from '../log/types';
import { type Campaign, campaignFor } from './campaign';

/** A log quiet for longer than this is a break, and the whole gap is left out. */
export const BREAK_AFTER_MS = 10 * 60_000;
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
  /** Play time so far, without breaks and game restarts. */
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
  /** Time of the last log line. */
  lastAt: number | null;
  /** The category picked last; a run that starts on its own gets it. */
  category: RunCategory;
  /** After a Hardcore death no run starts on its own until `getReady`. */
  held: boolean;
}

export type SplitsInput =
  /** Any log line; `event` when the line is one we understand. */
  | { type: 'line'; at: number; event: LogEvent | null }
  /** `***** LOG FILE OPENING *****`: the game started, the time since the last line doesn't count. */
  | { type: 'client-start'; at: number };

const OPENING_RE = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) \*{5} LOG FILE OPENING \*{5}\s*$/;
const TIME_PREFIX_RE = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) /;

export function createSplits(category: RunCategory = SOFTCORE_TRADE): SplitsState {
  return { live: null, runs: [], lastAt: null, category, held: false };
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

/** The gap since the last line, or 0 when it is a break (or the clock went back). */
function counted(lastAt: number | null, at: number): number {
  if (lastAt === null) return 0;
  const gap = at - lastAt;
  return gap > 0 && gap <= BREAK_AFTER_MS ? gap : 0;
}

export function reduceSplits(s: SplitsState, input: SplitsInput, game: GameId): SplitsState {
  const campaign = campaignFor(game);
  const gap = input.type === 'line' ? counted(s.lastAt, input.at) : 0;
  const live = s.live && gap > 0 ? { ...s.live, activeMs: s.live.activeMs + gap } : s.live;
  const next: SplitsState = { ...s, live, lastAt: input.at };
  if (input.type !== 'line' || !input.event) return next;
  const event = input.event;
  switch (event.type) {
    case 'area.generated':
      return enterArea(next, event.areaId, event.seed, input.at, campaign);
    case 'character.level-up':
      return levelUp(next, event.character, event.characterClass, event.level);
    case 'character.died':
      return died(next, event.character, input.at);
    default:
      return next;
  }
}

/** Drops the run in progress; the next new character starts a new one. */
export function resetRun(s: SplitsState): SplitsState {
  return { ...s, live: null };
}

/**
 * The player is about to race: the next new character starts a run of `category`, also after a
 * Hardcore death. The run in progress is dropped, as on Reset.
 */
export function getReady(s: SplitsState, category: RunCategory): SplitsState {
  return { ...s, live: null, category, held: false };
}

/** The live run's play time at `now`: it stops counting once the log has been quiet too long. */
export function liveElapsedMs(s: SplitsState, now: number): number | null {
  return s.live ? s.live.activeMs + counted(s.lastAt, now) : null;
}

function enterArea(
  s: SplitsState,
  areaId: string,
  seed: number,
  at: number,
  c: Campaign,
): SplitsState {
  // A new instance of the first zone is a new character. If it is an old one walking back,
  // its next level-up picks its run up again.
  if (areaId === c.startAreaId && s.live?.seed !== seed && !s.held) {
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
  return { ...s, live: null, runs: shelve(s.runs, { ...run, finishedAt: at }) };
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
  const i = s.runs.findLastIndex(
    (r) => r.finishedAt === null && r.diedAt === null && r.character === name,
  );
  if (i >= 0) {
    const resumed = { ...(s.runs[i] as SplitRun), characterClass, level };
    return { ...s, live: resumed, runs: shelve(s.runs.toSpliced(i, 1), live) };
  }
  if (live && live.character === null) {
    // A character that already finished a run walked back into the first zone: not a new run.
    if (s.runs.some((r) => r.character === name)) return { ...s, live: null };
    // The first level-up names the owner. Level 2 comes within a minute of the start, so a party
    // member levelling first is the one case this gets wrong.
    return { ...s, live: { ...live, character: name, characterClass, level } };
  }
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
  return { ...s, live: null, held: true, runs: shelve(s.runs, { ...run, diedAt: at }) };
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
