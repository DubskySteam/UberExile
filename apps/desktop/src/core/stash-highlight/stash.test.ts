import { describe, expect, it } from 'vitest';
import {
  isStaleHighlight,
  stashHighlightReducers as r,
  rememberQuadTab,
  type StashHighlightState,
  stashToggleFor,
} from './stash';

const idle: StashHighlightState = { target: null, quadTabs: [], game: 'poe1' };
const a = { tradeId: 'a', tab: 'Sale', left: 1, top: 2 };

describe('stash highlight reducers', () => {
  it('toggles the same trade and switches between trades', () => {
    const on = r.toggle(idle, a);
    expect(on.target).toBe(a);
    expect(r.toggle(on, a).target).toBeNull();
    expect(r.toggle(on, { ...a, tradeId: 'b' }).target?.tradeId).toBe('b');
  });

  it('clears only the matching trade', () => {
    const on = r.toggle(idle, a);
    expect(r.clear(on, 'other')).toBe(on);
    expect(r.clear(on, 'a').target).toBeNull();
    expect(r.clear(on, undefined).target).toBeNull();
    expect(r.clear(idle, undefined)).toBe(idle);
  });
});

describe('stashToggleFor / isStaleHighlight', () => {
  it('only offers a toggle for item trades with a stash cell', () => {
    const toggled: unknown[] = [];
    const stash = { tab: 'T', left: 2, top: 3 };
    const item = {
      id: 'x',
      request: { kind: 'item', item: 'I', price: null, league: 'L', stash, note: null },
    } as const;
    stashToggleFor(item, (t) => toggled.push(t))?.();
    expect(toggled).toEqual([{ tradeId: 'x', ...stash }]);
    const noStash = { ...item, request: { ...item.request, stash: null } };
    expect(stashToggleFor(noStash, () => {})).toBeUndefined();
  });

  it('is stale when the trade is missing or closed', () => {
    const open = (t: { state: string }) => t.state !== 'done';
    expect(isStaleHighlight([{ id: 'a', state: 'new' }], 'a', open)).toBe(false);
    expect(isStaleHighlight([{ id: 'a', state: 'done' }], 'a', open)).toBe(true);
    expect(isStaleHighlight([], 'a', open)).toBe(true);
  });
});

describe('rememberQuadTab', () => {
  it('adds once and caps the list', () => {
    expect(rememberQuadTab(['x'], 'x')).toEqual(['x']);
    expect(rememberQuadTab(['x', 'y'], 'z', 2)).toEqual(['y', 'z']);
  });
});
