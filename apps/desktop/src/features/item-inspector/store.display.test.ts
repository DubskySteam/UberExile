// Where a check's result goes (overlay popup, page, page + bring to front).
import type { NinjaType } from '@uberexile/domain/market';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useNav } from '@/core/nav';
import { appDeps } from './deps';
import { useInspected } from './recent-items';
import { INITIAL_INSPECTOR_STATE } from './state';
import { type CheckDeps, checkHovered, inspectorStore } from './store';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));
vi.mock('@/core/game', () => ({
  useGameWindow: { getState: () => ({ state: 'notRunning' }), subscribe: () => () => {} },
}));
const { bringToFront } = vi.hoisted(() => ({ bringToFront: vi.fn(async () => {}) }));
vi.mock('@/core/notify', async (original) => ({
  ...(await original<typeof import('@/core/notify')>()),
  bringToFront,
}));

const DIVINE = ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb'].join('\n');

function depsFor(display: 'overlay' | 'page' | 'page-focus') {
  const copies: boolean[] = [];
  const reveal = vi.fn();
  const deps: CheckDeps = {
    copy: async (advanced) => {
      copies.push(advanced);
      return DIVINE;
    },
    game: () => 'poe1',
    league: () => 'Standard',
    overview: async (_g, _l, type: NinjaType) => ({
      game: 'poe1',
      league: 'Standard',
      type,
      divineChaos: 800,
      fetchedAt: '2026-11-21T00:00:00Z',
      entries:
        type === 'Currency'
          ? [
              {
                id: 'divine',
                name: 'Divine Orb',
                baseType: null,
                variant: null,
                links: null,
                gemLevel: null,
                gemQuality: null,
                chaos: 800,
                divine: null,
                listings: 100,
                sparkline: [0, 0, 0, 0, 0, 0, 10],
              },
            ]
          : [],
    }),
    now: () => new Date('2026-11-21T12:00:00Z'),
    display: () => display,
    reveal,
  };
  return { deps, copies, reveal };
}

describe('result destination', () => {
  beforeEach(() => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null }, true);
    bringToFront.mockClear();
  });

  it('overlay: popup shown, nothing revealed', async () => {
    const { deps, reveal } = depsFor('overlay');
    await checkHovered('inspect', deps);
    expect(inspectorStore.getState().popup?.status).toBe('inspected');
    expect(reveal).not.toHaveBeenCalled();
  });

  it('page: no popup, the check is selected on the page, game keeps focus', async () => {
    const { deps, reveal, copies } = depsFor('page');
    await checkHovered('price', deps);
    expect(copies).toEqual([true]);
    expect(inspectorStore.getState().popup).toBeNull();
    const { items, selectedId } = useInspected.getState();
    expect(items[0]).toMatchObject({ status: 'priced' });
    expect(selectedId).toBe(items[0]?.id);
    expect(reveal).not.toHaveBeenCalled();
  });

  it('page-focus: reveals once per found item; a failed check sets a notice and keeps focus', async () => {
    const { deps, reveal } = depsFor('page-focus');
    await checkHovered('inspect', deps);
    expect(reveal).toHaveBeenCalledOnce();
    expect(inspectorStore.getState().popup).toBeNull();
    await checkHovered('inspect', { ...deps, copy: async () => null });
    expect(reveal).toHaveBeenCalledOnce();
    expect(useInspected.getState().notice).toMatch(/Nothing copied/);
    await checkHovered('inspect', deps);
    expect(useInspected.getState().notice).toBeNull();
  });

  it('switching to a page mode closes an open overlay popup', async () => {
    await checkHovered('inspect', depsFor('overlay').deps);
    expect(inspectorStore.getState().popup).not.toBeNull();
    await checkHovered('inspect', depsFor('page').deps);
    expect(inspectorStore.getState().popup).toBeNull();
  });

  it('a slower older page check does not take the selection', async () => {
    const { deps } = depsFor('page');
    let releaseSlow: (t: string) => void = () => {};
    const slow = checkHovered('inspect', {
      ...deps,
      copy: () =>
        new Promise<string>((r) => {
          releaseSlow = r;
        }),
    });
    await checkHovered('inspect', deps);
    const newest = useInspected.getState().selectedId;
    releaseSlow(DIVINE);
    await slow;
    expect(useInspected.getState().selectedId).toBe(newest);
  });

  it('app reveal opens the Item Inspector page and brings the main window to the front', () => {
    useNav.setState({ page: 'dashboard' });
    appDeps.reveal();
    expect(useNav.getState().page).toBe('item-inspector');
    expect(bringToFront).toHaveBeenCalledOnce();
  });
});
