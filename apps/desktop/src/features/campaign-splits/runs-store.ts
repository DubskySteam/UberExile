// Campaign runs per game and league. Main window only; persisted in campaign-splits.json under
// `leagues` (both frozen). The timing lives in @uberexile/domain/splits.
import { type GameId, isGameId } from '@uberexile/domain';
import {
  createSplits,
  getReady,
  type RunCategory,
  readSplitsInput,
  reduceSplits,
  resetRun,
  SOFTCORE_TRADE,
  type SplitRun,
  type SplitsState,
} from '@uberexile/domain/splits';
import { z } from 'zod';
import type { LeagueDataSource } from '@/core/data/main';
import type { FeatureContext } from '@/core/feature';
import { createPersistedStore, type PersistedStore, type PersistIo } from '@/core/storage';

export const SPLITS_FILE = 'campaign-splits.json';
export const SPLITS_KEY = 'leagues';
/** Lines kept while the file loads; the tail only starts a few lines before that. */
const MAX_EARLY_LINES = 5_000;

export interface LeagueSplits {
  game: GameId;
  league: string;
  state: SplitsState;
}

export type SplitsStore = PersistedStore<LeagueSplits[]>;

export const EMPTY_SPLITS: SplitsState = createSplits();

const categorySchema = z
  .object({ hardcore: z.boolean(), ssf: z.boolean() })
  .catch({ ...SOFTCORE_TRADE });

const runSchema = z.object({
  startedAt: z.number(),
  seed: z.number(),
  character: z.string().nullable(),
  characterClass: z.string().nullable(),
  level: z.number().nullable().catch(null),
  splits: z.array(z.number()),
  deaths: z.array(z.number()),
  activeMs: z.number(),
  finishedAt: z.number().nullable(),
  category: categorySchema,
  diedAt: z.number().nullable().catch(null),
});

/** Keeps the runs that read, drops the ones that don't. */
const runs = z
  .array(z.unknown())
  .catch([])
  .transform((list) =>
    list.flatMap((r): SplitRun[] => {
      const parsed = runSchema.safeParse(r);
      return parsed.success ? [parsed.data] : [];
    }),
  );

const entrySchema = z.object({
  game: z.string().refine(isGameId),
  league: z.string(),
  state: z.object({
    live: runSchema.nullable().catch(null),
    runs,
    lastAt: z.number().nullable().catch(null),
    category: categorySchema,
    held: z.boolean().catch(false),
  }),
});

/** Keeps the entries that read, the first one per game and league. */
export function sanitizeSplitsFile(raw: unknown): LeagueSplits[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((e): LeagueSplits[] => {
    const parsed = entrySchema.safeParse(e);
    if (!parsed.success) return [];
    const key = `${parsed.data.game}|${parsed.data.league}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [parsed.data as LeagueSplits];
  });
}

export function createSplitsStore(io?: PersistIo<LeagueSplits[]>): SplitsStore {
  return createPersistedStore<LeagueSplits[]>({
    file: SPLITS_FILE,
    key: SPLITS_KEY,
    initial: [],
    sanitize: sanitizeSplitsFile,
    // Every log line moves the clock; a crash loses at most these seconds of it.
    debounceMs: 5_000,
    io,
  });
}

/** The app's campaign runs; the page reads `splitsStore.useStore`. */
export const splitsStore = createSplitsStore();

export function leagueSplits(all: readonly LeagueSplits[], game: GameId, league: string) {
  return all.find((e) => e.game === game && e.league === league)?.state ?? EMPTY_SPLITS;
}

function withLeague(
  all: LeagueSplits[],
  game: GameId,
  league: string,
  fn: (s: SplitsState) => SplitsState,
): LeagueSplits[] {
  const i = all.findIndex((e) => e.game === game && e.league === league);
  const before = i >= 0 ? (all[i] as LeagueSplits).state : EMPTY_SPLITS;
  const state = fn(before);
  if (state === before) return all;
  return i >= 0 ? all.with(i, { game, league, state }) : [...all, { game, league, state }];
}

/** Runs a batch of raw lines through the game and league's timer. */
export function applyLines(
  all: LeagueSplits[],
  game: GameId,
  league: string,
  lines: readonly string[],
): LeagueSplits[] {
  return withLeague(all, game, league, (s) => {
    let next = s;
    for (const raw of lines) {
      const input = readSplitsInput(raw, game);
      if (input) next = reduceSplits(next, input, game);
    }
    return next;
  });
}

interface Batch {
  game: GameId;
  league: string;
  lines: readonly string[];
}

/** The newest batches holding at most `max` lines; the oldest one is cut to fit. */
function keepLast(batches: Batch[], max: number): Batch[] {
  let room = max;
  const kept: Batch[] = [];
  for (const b of [...batches].reverse()) {
    if (room <= 0) break;
    kept.unshift(b.lines.length <= room ? b : { ...b, lines: b.lines.slice(-room) });
    room -= b.lines.length;
  }
  return kept;
}

export interface SplitsDeps {
  getLeague(game: GameId): string;
}

/** Loads the runs, then times every log line for the current game and league. */
export function activateSplits(
  ctx: Pick<FeatureContext, 'getGame' | 'onLogLines'>,
  deps: SplitsDeps,
  store: SplitsStore = splitsStore,
): () => void {
  const stopStore = store.start();
  // Batches logged before the file loaded, with the game and league they were logged under.
  let early: Batch[] = [];
  const feed = ({ game, league, lines }: Batch) =>
    store.update((all) => applyLines(all, game, league, lines));
  const offLoaded = store.useStore.subscribe((s, prev) => {
    if (!s.loaded || prev.loaded || early.length === 0) return;
    const batches = early;
    early = [];
    store.update((all) =>
      batches.reduce((acc, b) => applyLines(acc, b.game, b.league, b.lines), all),
    );
  });
  const offLines = ctx.onLogLines((lines) => {
    const game = ctx.getGame();
    const batch = { game, league: deps.getLeague(game), lines };
    if (store.useStore.getState().loaded) feed(batch);
    else early = keepLast([...early, batch], MAX_EARLY_LINES);
  });
  return () => {
    offLines();
    offLoaded();
    stopStore();
  };
}

/** Drops the run in progress for the game and league. */
export function resetLiveRun(game: GameId, league: string, store: SplitsStore = splitsStore) {
  store.update((all) => withLeague(all, game, league, resetRun));
}

/** Get ready in a league: the next new character starts a run of `category`. */
export function getReadyFor(
  game: GameId,
  league: string,
  category: RunCategory,
  store: SplitsStore = splitsStore,
) {
  store.update((all) => withLeague(all, game, league, (s) => getReady(s, category)));
}

/** The runs as league data for Settings → Data (list and delete per league). */
export function splitsLeagueData(store: SplitsStore): LeagueDataSource {
  const all = () => store.useStore.getState().value;
  const count = (e: LeagueSplits) => e.state.runs.length + (e.state.live ? 1 : 0);
  return {
    kind: 'splits',
    leagues: (game) =>
      all()
        .filter((e) => e.game === game && count(e) > 0)
        .map((e) => ({ league: e.league, count: count(e), lastAt: e.state.lastAt ?? 0 }))
        .sort((a, b) => b.lastAt - a.lastAt),
    total: () => all().reduce((n, e) => n + count(e), 0),
    drop: (game, leagues) =>
      store.update((prev) => prev.filter((e) => e.game !== game || !leagues.includes(e.league))),
  };
}
