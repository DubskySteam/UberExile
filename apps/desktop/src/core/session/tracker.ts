// Main window only: the one session tracker. Features that show session data (dashboard,
// Discord presence) read this store instead of reducing the log themselves.
import type { GameId } from '@uberexile/domain';
import type { LogEventOf, ParsedLogEvent } from '@uberexile/domain/log';
import { createSession, reduceSession, type SessionState } from '@uberexile/domain/session';
import { createSyncedStore } from '@/core/sync';
import { SESSION_EVENTS, SESSION_STORE } from './state';

type SessionEventType = (typeof SESSION_EVENTS)[number];

export interface SessionDeps {
  getGame(): GameId;
  /** The manual character name setting ('' = any character). */
  ownName(): string;
  /** Calls `listener` after the game setting changed. Returns a disposer. */
  onGameChange(listener: () => void): () => void;
  onLogEvent<T extends SessionEventType>(
    type: T,
    handler: (e: ParsedLogEvent<LogEventOf<T>>) => void,
  ): () => void;
  now(): number;
}

/** The name setting for the selected game ('' = any character): names are per game. */
export function ownCharacterName(s: {
  game: GameId;
  characterNames: Record<GameId, string>;
}): string {
  return s.characterNames[s.game];
}

export const sessionStore = createSyncedStore(SESSION_STORE, createSession(Date.now()), {
  /** Start a fresh session (e.g. the dashboard's reset button). */
  reset: (_s: SessionState, now: number) => createSession(now),
});

/** Starts a fresh session and follows the log; a game switch starts another. Returns a disposer. */
export function startSessionTracking(deps: SessionDeps): () => void {
  sessionStore.dispatch('reset', deps.now());
  const offs = SESSION_EVENTS.map((type) =>
    deps.onLogEvent(type, ({ event }) => {
      const opts = { game: deps.getGame(), ownName: deps.ownName() };
      sessionStore.useStore.setState((s) => reduceSession(s, event, deps.now(), opts), true);
    }),
  );
  offs.push(deps.onGameChange(() => sessionStore.dispatch('reset', deps.now())));
  return () => {
    for (const off of offs) off();
  };
}
