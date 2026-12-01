// Feature lifecycle in the main window: activate the features for the current game, and on a
// game switch dispose them all and activate the ones for the new game.
import type { GameId } from '@uberexile/domain';
import { type FeatureContext, type FeatureDefinition, supportsGame } from './types';

export interface FeatureRuntimeDeps {
  getGame(): GameId;
  /** Calls `listener` after the game setting changed. Returns a disposer. */
  onGameChange(listener: () => void): () => void;
  onLogEvent: FeatureContext['onLogEvent'];
}

export interface FeatureRuntime {
  /** Ids of the features that are active right now, in registry order. */
  active(): string[];
  /** Disposes every active feature and stops following the game. */
  stop(): void;
}

type Activatable = Pick<FeatureDefinition, 'id' | 'games' | 'activate'>;

/** One activation: its own context, so anything it subscribes to is removed with it. */
function activateOne(f: Activatable, game: GameId, deps: FeatureRuntimeDeps): () => void {
  const subscriptions = new Set<() => void>();
  const ctx: FeatureContext = {
    getGame: () => game,
    onLogEvent(type, handler) {
      const off = deps.onLogEvent(type, handler);
      const remove = () => {
        if (subscriptions.delete(remove)) off();
      };
      subscriptions.add(remove);
      return remove;
    },
  };
  let dispose: (() => void) | undefined;
  try {
    dispose = f.activate?.(ctx);
  } catch (e) {
    console.error(`feature ${f.id} failed to activate`, e);
  }
  return () => {
    try {
      dispose?.();
    } catch (e) {
      console.error(`feature ${f.id} failed to dispose`, e);
    }
    // A feature that forgot a listener must not keep receiving events.
    for (const remove of [...subscriptions]) remove();
  };
}

export function startFeatures(
  features: readonly Activatable[],
  deps: FeatureRuntimeDeps,
): FeatureRuntime {
  let running: { id: string; dispose: () => void }[] = [];
  let game: GameId | null = null;

  const teardown = () => {
    // Reverse order, so a feature never outlives one activated before it.
    for (const r of [...running].reverse()) r.dispose();
    running = [];
  };
  const bringUp = () => {
    game = deps.getGame();
    for (const f of features) {
      if (!supportsGame(f, game)) continue;
      running.push({ id: f.id, dispose: activateOne(f, game, deps) });
    }
  };

  bringUp();
  const offGame = deps.onGameChange(() => {
    if (deps.getGame() === game) return;
    teardown();
    bringUp();
  });

  return {
    active: () => running.map((r) => r.id),
    stop() {
      offGame();
      teardown();
    },
  };
}
