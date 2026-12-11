import type { GameId } from '@uberexile/domain';
import { describe, expect, it, vi } from 'vitest';
import { type GameFollowDeps, gameToFollow, startGameFollow } from './follow';

vi.mock('@/core/settings', () => ({ useSettings: { getState: () => ({}) } }));

function fakeDeps(running: GameId | null, selected: GameId) {
  const state = { running, selected };
  let listener = () => {};
  const deps: GameFollowDeps & { set(r: GameId | null): void } = {
    running: () => state.running,
    selected: () => state.selected,
    select: vi.fn(async (g: GameId) => {
      state.selected = g;
    }),
    onRunningChange: (l) => {
      listener = l;
      return () => {
        listener = () => {};
      };
    },
    set(r) {
      state.running = r;
      listener();
    },
  };
  return deps;
}

describe('game follow', () => {
  it('switches only to a running game that differs from the selection', () => {
    expect(gameToFollow('poe2', 'poe1')).toBe('poe2');
    expect(gameToFollow('poe1', 'poe1')).toBeNull();
    expect(gameToFollow(null, 'poe2')).toBeNull();
  });

  it('follows a game already running at start, then every change, and keeps it after exit', () => {
    const deps = fakeDeps('poe2', 'poe1');
    const stop = startGameFollow(deps);
    expect(deps.selected()).toBe('poe2');
    deps.set(null);
    expect(deps.selected()).toBe('poe2');
    deps.set('poe1');
    expect(deps.selected()).toBe('poe1');
    expect(deps.select).toHaveBeenCalledTimes(2);
    stop();
    deps.set('poe2');
    expect(deps.selected()).toBe('poe1');
  });
});
