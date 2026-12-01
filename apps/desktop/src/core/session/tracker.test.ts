import type { GameId } from '@uberexile/domain';
import { describe, expect, it } from 'vitest';
import { type SessionDeps, sessionStore, startSessionTracking } from './tracker';

function fakeDeps(ownName = 'Me') {
  let game: GameId = 'poe1';
  let now = 1000;
  const gameListeners = new Set<() => void>();
  const log = new Map<string, Set<(e: unknown) => void>>();
  const deps: SessionDeps = {
    getGame: () => game,
    ownName: () => ownName,
    onGameChange(listener) {
      gameListeners.add(listener);
      return () => gameListeners.delete(listener);
    },
    onLogEvent(type, handler) {
      const set = log.get(type) ?? new Set();
      log.set(type, set);
      const h = handler as (e: unknown) => void;
      set.add(h);
      return () => set.delete(h);
    },
    now: () => now,
  };
  return {
    deps,
    tick(ms: number) {
      now += ms;
    },
    setGame(next: GameId) {
      game = next;
      for (const l of gameListeners) l();
    },
    died(character: string) {
      for (const h of log.get('character.died') ?? [])
        h({ event: { type: 'character.died', character } });
    },
    listeners: () => [...log.values()].reduce((n, s) => n + s.size, gameListeners.size),
  };
}

describe('session tracker', () => {
  it('starts a fresh session on start', () => {
    const f = fakeDeps();
    sessionStore.useStore.setState({ ...sessionStore.getState(), deaths: 7 });
    const stop = startSessionTracking(f.deps);
    expect(sessionStore.getState()).toMatchObject({ startedAt: 1000, deaths: 0 });
    stop();
  });

  it('counts only the own character when a name is set', () => {
    const f = fakeDeps('Me');
    const stop = startSessionTracking(f.deps);
    f.died('Me');
    f.died('SomeoneElse');
    expect(sessionStore.getState().deaths).toBe(1);
    stop();
  });

  it('a game switch starts a new session', () => {
    const f = fakeDeps();
    const stop = startSessionTracking(f.deps);
    f.died('Me');
    f.tick(500);
    f.setGame('poe2');
    expect(sessionStore.getState()).toMatchObject({ startedAt: 1500, deaths: 0 });
    stop();
  });

  it('the disposer removes every listener', () => {
    const f = fakeDeps();
    const stop = startSessionTracking(f.deps);
    expect(f.listeners()).toBe(5);
    stop();
    expect(f.listeners()).toBe(0);
    f.died('Me');
    expect(sessionStore.getState().deaths).toBe(0);
  });

  it('the reset action starts over', () => {
    const f = fakeDeps();
    const stop = startSessionTracking(f.deps);
    f.died('Me');
    sessionStore.dispatch('reset', 4242);
    expect(sessionStore.getState()).toMatchObject({ startedAt: 4242, deaths: 0 });
    stop();
  });
});
