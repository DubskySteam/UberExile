import type { GameId } from '@uberexile/domain';
import { describe, expect, it, vi } from 'vitest';
import { type FeatureRuntimeDeps, startFeatures } from './runtime';
import type { FeatureContext, FeatureDefinition } from './types';

type Feature = Pick<FeatureDefinition, 'id' | 'games' | 'activate'>;

function fakeDeps(initial: GameId = 'poe1') {
  let game = initial;
  const gameListeners = new Set<() => void>();
  const logListeners = new Map<string, Set<(e: unknown) => void>>();
  const deps: FeatureRuntimeDeps = {
    getGame: () => game,
    onGameChange(listener) {
      gameListeners.add(listener);
      return () => gameListeners.delete(listener);
    },
    onLogEvent(type, handler) {
      const set = logListeners.get(type) ?? new Set();
      logListeners.set(type, set);
      const h = handler as (e: unknown) => void;
      set.add(h);
      return () => set.delete(h);
    },
    onLogLines: () => () => {},
  };
  return {
    deps,
    setGame(next: GameId) {
      game = next;
      for (const l of gameListeners) l();
    },
    emit(type: string) {
      for (const h of logListeners.get(type) ?? []) h({ event: { type } });
    },
    logListenerCount: () => [...logListeners.values()].reduce((n, s) => n + s.size, 0),
    gameListenerCount: () => gameListeners.size,
  };
}

/** A well-behaved feature: one log listener, removed by its disposer. */
function tidy(id: string, games: readonly GameId[], seen: string[] = []): Feature {
  return {
    id,
    games,
    activate(ctx) {
      seen.push(`${id}:up:${ctx.getGame()}`);
      const off = ctx.onLogEvent('area.entered', () => seen.push(`${id}:event`));
      return () => {
        off();
        seen.push(`${id}:down`);
      };
    },
  };
}

describe('startFeatures', () => {
  it('activates only the features for the current game', () => {
    const f = fakeDeps('poe2');
    const rt = startFeatures(
      [tidy('both', ['poe1', 'poe2']), tidy('one', ['poe1']), tidy('two', ['poe2'])],
      f.deps,
    );
    expect(rt.active()).toEqual(['both', 'two']);
  });

  it('activate → dispose leaves no listeners behind', () => {
    const f = fakeDeps();
    const seen: string[] = [];
    const rt = startFeatures([tidy('a', ['poe1'], seen), tidy('b', ['poe1'], seen)], f.deps);
    expect(f.logListenerCount()).toBe(2);
    f.emit('area.entered');
    rt.stop();
    expect(seen).toEqual(['a:up:poe1', 'b:up:poe1', 'a:event', 'b:event', 'b:down', 'a:down']);
    expect(f.logListenerCount()).toBe(0);
    expect(f.gameListenerCount()).toBe(0);
    expect(rt.active()).toEqual([]);
  });

  it('removes listeners a feature forgot to dispose', () => {
    const f = fakeDeps();
    const handler = vi.fn();
    const leaky: Feature = {
      id: 'leaky',
      games: ['poe1'],
      activate(ctx: FeatureContext) {
        ctx.onLogEvent('area.entered', handler);
        return () => {};
      },
    };
    const rt = startFeatures([leaky], f.deps);
    rt.stop();
    f.emit('area.entered');
    expect(handler).not.toHaveBeenCalled();
    expect(f.logListenerCount()).toBe(0);
  });

  it('a game switch tears features down and brings them back up', () => {
    const f = fakeDeps();
    const seen: string[] = [];
    const rt = startFeatures(
      [tidy('both', ['poe1', 'poe2'], seen), tidy('one', ['poe1'], seen)],
      f.deps,
    );
    seen.length = 0;
    f.setGame('poe2');
    expect(seen).toEqual(['one:down', 'both:down', 'both:up:poe2']);
    expect(rt.active()).toEqual(['both']);
    expect(f.logListenerCount()).toBe(1);

    seen.length = 0;
    f.setGame('poe1');
    expect(seen).toEqual(['both:down', 'both:up:poe1', 'one:up:poe1']);
    expect(rt.active()).toEqual(['both', 'one']);
    expect(f.logListenerCount()).toBe(2);
    rt.stop();
    expect(f.logListenerCount()).toBe(0);
  });

  it('ignores a change notification when the game stayed the same', () => {
    const f = fakeDeps();
    const seen: string[] = [];
    startFeatures([tidy('a', ['poe1'], seen)], f.deps);
    f.setGame('poe1');
    expect(seen).toEqual(['a:up:poe1']);
  });

  it('a feature that throws does not stop the others', () => {
    const f = fakeDeps();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken: Feature = {
      id: 'broken',
      games: ['poe1'],
      activate(ctx) {
        ctx.onLogEvent('area.entered', () => {});
        throw new Error('boom');
      },
    };
    const seen: string[] = [];
    const failures: unknown[] = [];
    const rt = startFeatures([broken, tidy('ok', ['poe1'], seen)], {
      ...f.deps,
      onStarted: (failed) => failures.push(failed),
    });
    expect(seen).toEqual(['ok:up:poe1']);
    rt.stop();
    expect(f.logListenerCount()).toBe(0);
    expect(error).toHaveBeenCalledWith('feature broken failed to activate', expect.any(Error));
    expect(failures).toEqual([[{ id: 'broken', message: 'boom' }]]);
    error.mockRestore();
  });

  it('features without activate are tracked but need no disposer', () => {
    const f = fakeDeps();
    const rt = startFeatures([{ id: 'page-only', games: ['poe1'] }], f.deps);
    expect(rt.active()).toEqual(['page-only']);
    rt.stop();
  });
});

describe('start-up report', () => {
  it('reports after boot and after every game switch, with no failures when all start', () => {
    const f = fakeDeps();
    const reports: unknown[] = [];
    startFeatures([tidy('a', ['poe1', 'poe2'])], { ...f.deps, onStarted: (x) => reports.push(x) });
    f.setGame('poe2');
    expect(reports).toEqual([[], []]);
  });
});
