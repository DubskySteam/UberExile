import type { NinjaType } from '@uberexile/domain/market';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInspected } from './recent-items';
import { INITIAL_INSPECTOR_STATE } from './state';
import {
  type CheckDeps,
  checkHovered,
  closePopup,
  inspectorStore,
  priceInspected,
  recheckInspected,
  startPopupLifecycle,
  startPriceRequests,
} from './store';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));
vi.mock('@/core/game', () => ({
  useGameWindow: { getState: () => ({ state: 'notRunning' }), subscribe: () => () => {} },
}));

function deferredDeps() {
  const pending: ((t: string | null) => void)[] = [];
  const deps: CheckDeps = {
    copy: () => new Promise((r) => pending.push(r)),
    game: () => 'poe1',
    league: () => 'Standard',
    overview: async () => {
      throw new Error('unused');
    },
    now: () => new Date(),
    display: () => 'overlay',
    reveal: vi.fn(),
  };
  return { deps, resolve: (i: number, t: string | null) => pending[i]?.(t) };
}

describe('item-inspector store', () => {
  beforeEach(() => inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true));
  afterEach(() => vi.useRealTimers());

  it('shows loading at once, then the result', async () => {
    const { deps, resolve } = deferredDeps();
    const done = checkHovered('price', deps);
    expect(inspectorStore.getState().popup?.status).toBe('loading');
    resolve(0, null);
    await done;
    expect(inspectorStore.getState().popup).toMatchObject({ status: 'unpriced', seq: 1 });
  });

  it('a newer check wins over a slower older one', async () => {
    const { deps, resolve } = deferredDeps();
    const first = checkHovered('price', deps);
    const second = checkHovered('price', deps);
    resolve(1, 'not an item');
    await second;
    resolve(0, null);
    await first;
    expect(inspectorStore.getState().popup).toMatchObject({
      seq: 2,
      message: 'That is not an item.',
    });
  });

  it('a result after the popup was closed does not reopen it', async () => {
    const { deps, resolve } = deferredDeps();
    const done = checkHovered('price', deps);
    closePopup();
    resolve(0, null);
    await done;
    expect(inspectorStore.getState().popup).toBeNull();
  });

  it('holds Esc only while the popup is open; Esc and the timer close it', async () => {
    vi.useFakeTimers();
    const release = vi.fn();
    let onEsc: () => void = () => {};
    const holdEscape = vi.fn(async (cb: () => void) => {
      onEsc = cb;
      return release;
    });
    const stop = startPopupLifecycle({
      holdEscape,
      autoCloseMs: () => 15_000,
      gameFocused: () => true,
      onGameFocusChange: () => () => {},
    });

    const { deps, resolve } = deferredDeps();
    const check = checkHovered('price', deps);
    await vi.advanceTimersByTimeAsync(0);
    expect(holdEscape).toHaveBeenCalledOnce();
    resolve(0, null);
    await check;
    onEsc();
    expect(inspectorStore.getState().popup).toBeNull();
    await vi.runOnlyPendingTimersAsync();
    expect(release).toHaveBeenCalledOnce();

    const again = checkHovered('price', deps);
    resolve(1, null);
    await again;
    await vi.advanceTimersByTimeAsync(0);
    expect(holdEscape).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(inspectorStore.getState().popup).toBeNull();
    expect(release).toHaveBeenCalledTimes(2);
    stop();
  });

  it('Esc is only held while the game is focused', async () => {
    let focused = false;
    let onFocus: () => void = () => {};
    const release = vi.fn();
    const holdEscape = vi.fn(async () => release);
    const stop = startPopupLifecycle({
      holdEscape,
      autoCloseMs: () => 0,
      gameFocused: () => focused,
      onGameFocusChange: (l) => {
        onFocus = l;
        return () => {};
      },
    });
    const { deps, resolve } = deferredDeps();
    const check = checkHovered('price', deps);
    resolve(0, null);
    await check;
    expect(holdEscape).not.toHaveBeenCalled();
    focused = true;
    onFocus();
    await Promise.resolve();
    expect(holdEscape).toHaveBeenCalledOnce();
    focused = false;
    onFocus();
    await new Promise((r) => setTimeout(r, 0));
    expect(release).toHaveBeenCalledOnce();
    stop();
  });

  it('autoClose 0 keeps the popup until Esc', async () => {
    vi.useFakeTimers();
    const stop = startPopupLifecycle({
      holdEscape: async () => () => {},
      autoCloseMs: () => 0,
      gameFocused: () => true,
      onGameFocusChange: () => () => {},
    });
    const { deps, resolve } = deferredDeps();
    const check = checkHovered('price', deps);
    resolve(0, null);
    await check;
    await vi.advanceTimersByTimeAsync(600_000);
    expect(inspectorStore.getState().popup).not.toBeNull();
    stop();
  });
});

const DIVINE = ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb'].join('\n');

function itemDeps() {
  const copies: boolean[] = [];
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const overview = vi.fn(async (_g: unknown, _l: unknown, type: NinjaType) => {
    await gate;
    return {
      game: 'poe1' as const,
      league: 'Standard',
      type,
      divineChaos: 800,
      fetchedAt: '2026-11-21T00:00:00Z',
      entries: type === 'Currency' ? [{ ...ENTRY, name: 'Divine Orb', chaos: 800 }] : [],
    };
  });
  const deps: CheckDeps = {
    copy: async (advanced) => {
      copies.push(advanced);
      return DIVINE;
    },
    game: () => 'poe1',
    league: () => 'Standard',
    overview,
    now: () => new Date('2026-11-21T12:00:00Z'),
    display: () => 'overlay',
    reveal: vi.fn(),
  };
  return { deps, copies, overview, release };
}

const ENTRY = {
  id: 'divine',
  name: 'x',
  baseType: null,
  variant: null,
  links: null,
  gemLevel: null,
  gemQuality: null,
  chaos: 1,
  divine: null,
  listings: 100,
  sparkline: [0, 0, 0, 0, 0, 0, 10],
};

describe('inspect + check price', () => {
  beforeEach(() => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null }, true);
  });

  it('inspect uses one advanced copy, shows the item and never fetches', async () => {
    const { deps, copies, overview } = itemDeps();
    await checkHovered('inspect', deps);
    expect(copies).toEqual([true]);
    expect(overview).not.toHaveBeenCalled();
    const popup = inspectorStore.getState().popup;
    expect(popup).toMatchObject({ status: 'inspected', title: 'Divine Orb' });
    expect(popup?.checkId).toBe(useInspected.getState().items[0]?.id);
    expect(useInspected.getState().items[0]).toMatchObject({ status: 'inspected', quote: null });
  });

  it('the popup carries whether the item is priced by a trade search', async () => {
    const { deps } = itemDeps();
    await checkHovered('inspect', deps);
    expect(inspectorStore.getState().popup?.tradeSearch).toBe(false);
    // syn: a typed rare ring.
    const rare = ['Item Class: Rings', 'Rarity: Rare', 'Gale Loop', 'Two-Stone Ring'].join('\n');
    await checkHovered('inspect', { ...deps, copy: async () => rare });
    expect(inspectorStore.getState().popup?.tradeSearch).toBe(true);
  });

  it('price check shows the item while loading, then the price in popup and history', async () => {
    const { deps, release } = itemDeps();
    const done = checkHovered('price', deps);
    await vi.waitFor(() => expect(inspectorStore.getState().popup?.item).toBeDefined());
    expect(inspectorStore.getState().popup?.status).toBe('loading');
    release();
    await done;
    expect(inspectorStore.getState().popup).toMatchObject({
      status: 'priced',
      quote: { chaos: 800 },
    });
    expect(useInspected.getState().items[0]).toMatchObject({ status: 'priced' });
  });

  it('the minimal price hotkey keeps its popup minimal through the result; others follow the setting', async () => {
    const { deps, release } = itemDeps();
    const done = checkHovered('price', deps, 'minimal');
    expect(inspectorStore.getState().popup?.style).toBe('minimal');
    release();
    await done;
    expect(inspectorStore.getState().popup).toMatchObject({ status: 'priced', style: 'minimal' });
    await checkHovered('inspect', deps);
    expect(inspectorStore.getState().popup?.style).toBeUndefined();
  });

  it('overlay "Check price" prices the stored item once; repeat clicks and stale seqs are ignored', async () => {
    const { deps, copies, overview, release } = itemDeps();
    const stop = startPriceRequests(deps);
    await checkHovered('inspect', deps);
    const seq = inspectorStore.getState().seq;
    inspectorStore.dispatch('requestPrice', seq - 1);
    expect(inspectorStore.getState().popup?.status).toBe('inspected');
    inspectorStore.dispatch('requestPrice', seq);
    inspectorStore.dispatch('requestPrice', seq);
    expect(inspectorStore.getState()).toMatchObject({
      priceRequest: null,
      popup: { status: 'loading' },
    });
    release();
    await vi.waitFor(() => expect(inspectorStore.getState().popup?.status).toBe('priced'));
    expect(overview).toHaveBeenCalledOnce();
    expect(copies).toEqual([true]);
    expect(useInspected.getState().items[0]?.status).toBe('priced');
    stop();
  });

  it('page "Check price" updates the entry and the popup still showing it', async () => {
    const { deps, overview, release } = itemDeps();
    await checkHovered('inspect', deps);
    const id = useInspected.getState().items[0]?.id ?? '';
    const first = priceInspected(id, deps);
    const second = priceInspected(id, deps);
    release();
    await Promise.all([first, second]);
    expect(overview).toHaveBeenCalledOnce();
    expect(inspectorStore.getState().popup).toMatchObject({ status: 'priced', checkId: id });
  });

  it('a request for a check that left the history does not stay loading', async () => {
    const { deps } = itemDeps();
    const stop = startPriceRequests(deps);
    await checkHovered('inspect', deps);
    useInspected.setState({ items: [], selectedId: null });
    inspectorStore.dispatch('requestPrice', inspectorStore.getState().seq);
    expect(inspectorStore.getState().popup?.status).toBe('unpriced');
    stop();
  });
});

describe('price request edge cases', () => {
  beforeEach(() => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null }, true);
  });

  it('a request for an entry that is already priced re-syncs the popup from it', async () => {
    const { deps, release } = itemDeps();
    release();
    const stop = startPriceRequests(deps);
    await checkHovered('inspect', deps);
    const { seq, popup } = inspectorStore.getState();
    // Priced from the page while the popup somehow still shows "inspected".
    inspectorStore.dispatch('close');
    await priceInspected(popup?.checkId ?? '', deps);
    inspectorStore.useStore.setState({
      seq,
      popup: popup ? { ...popup } : null,
      priceRequest: null,
    });
    inspectorStore.dispatch('requestPrice', seq);
    expect(inspectorStore.getState().popup).toMatchObject({
      status: 'priced',
      quote: { chaos: 800 },
    });
    stop();
  });
});

describe('re-check', () => {
  beforeEach(() => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null }, true);
  });

  it('looks a priced entry up again: one check per click, repeat clicks while loading ignored', async () => {
    const { deps, overview, release } = itemDeps();
    release();
    await checkHovered('inspect', deps);
    const id = useInspected.getState().items[0]?.id ?? '';
    await priceInspected(id, deps);
    const perCheck = overview.mock.calls.length;
    expect(perCheck).toBeGreaterThan(0);

    await priceInspected(id, deps); // a priced entry ignores "Check price"…
    expect(overview.mock.calls.length).toBe(perCheck);
    const first = recheckInspected(id, deps); // …but "Re-check" looks it up again, once
    const second = recheckInspected(id, deps);
    await Promise.all([first, second]);
    expect(overview.mock.calls.length).toBe(2 * perCheck);
    expect(useInspected.getState().items[0]).toMatchObject({ status: 'priced' });
    expect(useInspected.getState().items[0]?.pricedAt).toBeTypeOf('number');
  });

  it('a failed re-check keeps the last price and when it was fetched', async () => {
    const { deps, release } = itemDeps();
    release();
    await checkHovered('inspect', deps);
    const id = useInspected.getState().items[0]?.id ?? '';
    await priceInspected(id, deps);
    const before = useInspected.getState().items[0];
    const down = {
      ...deps,
      overview: async () => {
        throw new Error('poe.ninja down');
      },
    };
    await recheckInspected(id, down);
    const after = useInspected.getState().items[0];
    expect(after).toMatchObject({ status: 'priced', quote: before?.quote });
    expect(after?.pricedAt).toBe(before?.pricedAt);
    expect(after?.message).toMatch(/^Re-check found no price/);
  });
});
