import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkFromHotkey, releaseHotkey } from './hotkey-release';
import { findInspected, useInspected } from './recent-items';
import { INITIAL_INSPECTOR_STATE } from './state';
import { type CheckDeps, checkHovered, inspectorStore } from './store';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));
vi.mock('@/core/game', () => ({
  useGameWindow: { getState: () => ({ state: 'notRunning' }), subscribe: () => () => {} },
}));

const DIVINE = ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb'].join('\n');

/** Copies wait until `resolve(i, text)`; no price lookup succeeds (none is needed here). */
function fakeDeps(display: CheckDeps['display'] = () => 'overlay') {
  const pending: ((t: string | null) => void)[] = [];
  const deps: CheckDeps = {
    copy: () => new Promise((r) => pending.push(r)),
    game: () => 'poe1',
    league: () => 'Standard',
    overview: async (game, league, type) => ({
      game,
      league,
      type,
      divineChaos: 800,
      entries: [],
      fetchedAt: '2026-12-04T00:00:00Z',
    }),
    now: () => new Date(),
    display,
    reveal: vi.fn(),
  };
  const check = (mode: 'inspect' | 'price') => checkHovered(mode, deps);
  return { check, resolve: (i: number, t: string | null) => pending[i]?.(t) };
}

const popup = () => inspectorStore.getState().popup;

describe('close on hotkey release', () => {
  beforeEach(() => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null }, true);
  });

  it('closes the popup its own hotkey opened', async () => {
    const { check, resolve } = fakeDeps();
    const done = checkFromHotkey('price-check', 'price', undefined, check);
    resolve(0, DIVINE);
    await done;
    expect(popup()).not.toBeNull();
    releaseHotkey('inspect', () => 'release');
    expect(popup()).not.toBeNull();
    releaseHotkey('price-check', () => 'release');
    expect(popup()).toBeNull();
  });

  it('never closes a newer popup another hotkey opened', async () => {
    const { check, resolve } = fakeDeps();
    const first = checkFromHotkey('price-check', 'price', undefined, check);
    const second = checkFromHotkey('inspect', 'inspect', undefined, check);
    resolve(0, DIVINE);
    resolve(1, DIVINE);
    await Promise.all([first, second]);
    releaseHotkey('price-check', () => 'release');
    expect(popup()?.status).toBe('inspected');
  });

  it('keeps the popup in the other close modes', async () => {
    const { check, resolve } = fakeDeps();
    const done = checkFromHotkey('price-check', 'price', undefined, check);
    resolve(0, DIVINE);
    await done;
    releaseHotkey('price-check', () => 'manual');
    expect(popup()).not.toBeNull();
    const again = checkFromHotkey('price-check', 'price', undefined, check);
    resolve(1, DIVINE);
    await again;
    releaseHotkey('price-check', () => 'click');
    expect(popup()).not.toBeNull();
  });

  it('a release while loading closes the popup; the result still reaches Recent', async () => {
    const { check, resolve } = fakeDeps();
    const done = checkFromHotkey('price-check', 'price', undefined, check);
    expect(popup()?.status).toBe('loading');
    releaseHotkey('price-check', () => 'release');
    expect(popup()).toBeNull();
    resolve(0, DIVINE);
    await done;
    expect(popup()).toBeNull();
    const id = useInspected.getState().items[0]?.id;
    expect(id && findInspected(id)?.item.baseType).toBe('Divine Orb');
  });

  it('page display opens no popup, so a release closes nothing', async () => {
    const { check, resolve } = fakeDeps(() => 'page');
    inspectorStore.dispatch('show', {
      status: 'priced',
      title: 'old',
      subtitle: null,
      league: 'x',
    });
    const old = popup()?.seq;
    const done = checkFromHotkey('price-check', 'price', undefined, check);
    resolve(0, DIVINE);
    await done;
    releaseHotkey('price-check', () => 'release');
    // checkOnPage closes the old popup itself; the release has nothing to close.
    expect(popup()?.seq ?? null).not.toBe(old);
  });
});
