// Main window only: the selected game follows the running one. Starting PoE2 while PoE1 is
// selected switches the app to PoE2 (features, log, league, price check). With no game running
// the selection stays as the user left it.
import type { GameId } from '@uberexile/domain';
import { useSettings } from '@/core/settings';
import { useGameWindow } from './store';

export interface GameFollowDeps {
  running(): GameId | null;
  selected(): GameId;
  select(game: GameId): Promise<void>;
  /** Calls `listener` whenever the game window changes. Returns a disposer. */
  onRunningChange(listener: () => void): () => void;
}

const defaultDeps: GameFollowDeps = {
  running: () => useGameWindow.getState().game,
  selected: () => useSettings.getState().settings.game,
  select: (game) => useSettings.getState().update({ game }),
  onRunningChange: (listener) =>
    useGameWindow.subscribe((g, prev) => {
      if (g.game !== prev.game) listener();
    }),
};

/** The game to switch to, or null when nothing should change. */
export function gameToFollow(running: GameId | null, selected: GameId): GameId | null {
  return running !== null && running !== selected ? running : null;
}

/** Switches once now (a game already running at start) and on every change. Returns a disposer. */
export function startGameFollow(deps: GameFollowDeps = defaultDeps): () => void {
  const follow = () => {
    const next = gameToFollow(deps.running(), deps.selected());
    if (next)
      deps.select(next).catch((e: unknown) => console.error('game follow: switch failed', e));
  };
  follow();
  return deps.onRunningChange(follow);
}
