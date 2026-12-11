// Main window only: the last character the log showed, per game, kept across restarts. The log
// names the character only on a level-up, so without this the dashboard would start empty after
// every launch. It's for display only: whose log lines count is still the session's own choice.
import { GAME_IDS, type GameId } from '@uberexile/domain';
import type { SessionCharacter, SessionState } from '@uberexile/domain/session';
import { z } from 'zod';
import { createPersistedStore, type PersistIo } from '@/core/storage';

/** Data file and key: frozen once shipped. */
export const LAST_CHARACTER_FILE = 'last-character.json';
const KEY = 'byGame';

export interface LastCharacter extends SessionCharacter {
  /** When the log last showed it (ms since epoch). */
  seenAt: number;
}

export type LastCharacters = Partial<Record<GameId, LastCharacter>>;

const LastCharacterSchema = z.object({
  name: z.string().min(1).max(40),
  characterClass: z.string().max(40).nullable(),
  level: z.number().int().min(1).max(100).nullable(),
  seenAt: z.number().finite(),
});

/** Keeps only valid entries for known games; anything else is dropped. */
export function sanitizeLastCharacters(raw: unknown): LastCharacters {
  if (typeof raw !== 'object' || raw === null) return {};
  const out: LastCharacters = {};
  for (const game of GAME_IDS) {
    const parsed = LastCharacterSchema.safeParse((raw as Record<string, unknown>)[game]);
    if (parsed.success) out[game] = parsed.data;
  }
  return out;
}

const same = (a: SessionCharacter | undefined, b: SessionCharacter) =>
  a?.name === b.name && a.characterClass === b.characterClass && a.level === b.level;

/** The stored characters after the session showed `character` for `game` (unchanged if equal). */
export function rememberCharacter(
  prev: LastCharacters,
  game: GameId,
  character: SessionCharacter | null,
  now: number,
): LastCharacters {
  if (!character || same(prev[game], character)) return prev;
  return { ...prev, [game]: { ...character, seenAt: now } };
}

export function createLastCharacterStore(io?: PersistIo<LastCharacters>) {
  return createPersistedStore<LastCharacters>({
    file: LAST_CHARACTER_FILE,
    key: KEY,
    initial: {},
    sanitize: sanitizeLastCharacters,
    // A level-up before the file loaded is newer than what's on disk.
    merge: (loaded, early) => ({ ...loaded, ...early }),
    ...(io ? { io } : {}),
  });
}

export const lastCharacterStore = createLastCharacterStore();

export interface LastCharacterDeps {
  game(): GameId;
  session(): SessionState;
  onSessionChange(listener: () => void): () => void;
  now(): number;
}

/** Loads the stored characters and records each one the session shows. Returns a disposer. */
export function startLastCharacterMemory(
  deps: LastCharacterDeps,
  store = lastCharacterStore,
): () => void {
  const stop = store.start();
  // Every zone change updates the session; only a changed character is written.
  const record = () => {
    const prev = store.useStore.getState().value;
    const next = rememberCharacter(prev, deps.game(), deps.session().character, deps.now());
    if (next !== prev) store.update(() => next);
  };
  const off = deps.onSessionChange(record);
  return () => {
    off();
    stop();
  };
}

/** The character to show for `game`: this session's, else the stored one marked as from before. */
export function displayedCharacter(
  session: SessionState,
  stored: LastCharacters,
  game: GameId,
): { character: SessionCharacter; seenAt: number | null } | null {
  if (session.character) return { character: session.character, seenAt: null };
  const last = stored[game];
  if (!last) return null;
  const { seenAt, ...character } = last;
  return { character, seenAt };
}
