import { describe, expect, it } from 'vitest';
import { runQuickView } from './quick-view';
import { INITIAL_QUICK_STATE, quickReducers } from './state';

// Synthetic clipboard texts.
const ARMOUR = [
  'Item Class: Body Armours',
  'Rarity: Rare',
  'Doom Shell',
  'Astral Plate',
  '--------',
  'Requirements:',
  'Level: 62',
  'Str: 180',
  '--------',
  'Sockets: R-R-B-G-R R',
].join('\n');
const NO_SOCKETS = ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb'].join('\n');

const deps = (text: string | null, desired = { red: 0, green: 0, blue: 3 }) => ({
  copies: 0,
  copy(this: { copies: number }) {
    this.copies += 1;
    return Promise.resolve(text);
  },
  desired: () => desired,
});

describe('runQuickView', () => {
  it('best method for the hovered item with the last page colours (one copy)', async () => {
    const d = deps(ARMOUR);
    const r = await runQuickView(d);
    expect(d.copies).toBe(1);
    expect(r).toMatchObject({ status: 'ready', title: 'Doom Shell', socketCount: 6 });
    expect(r.best?.best).toBe(true);
    expect(r.best?.id).toBe('1b'); // pure str, 3 blue: the bench beats chromatic spam
    expect(r.runnerUp).not.toBeNull();
  });

  it.each([
    ['nothing hovered', deps(null), /Nothing copied/],
    ['item without sockets', deps(NO_SOCKETS), /no sockets/],
    [
      'no colours wanted yet',
      deps(ARMOUR, { red: 0, green: 0, blue: 0 }),
      /Set the wanted colours/,
    ],
    [
      'more colours than sockets',
      deps(ARMOUR, { red: 4, green: 2, blue: 1 }),
      /7 colours .* 6 sockets/,
    ],
  ])('%s', async (_label, d, message) => {
    const r = await runQuickView(d);
    expect(r.status).toBe('unavailable');
    expect(r.message).toMatch(message);
  });

  it('copy failures are shown, not thrown', async () => {
    const r = await runQuickView({
      copy: () => Promise.reject(new Error('game not running')),
      desired: () => ({ red: 1, green: 0, blue: 0 }),
    });
    expect(r).toMatchObject({ status: 'unavailable', message: 'game not running' });
  });
});

describe('quick reducers', () => {
  it('stale updates and updates after close are ignored', () => {
    const content = {
      status: 'loading',
      title: 't',
      desired: null,
      socketCount: null,
      best: null,
      runnerUp: null,
    } as const;
    const s1 = quickReducers.show(INITIAL_QUICK_STATE, content);
    const s2 = quickReducers.show(s1, content);
    expect(quickReducers.update(s2, { seq: 1, content: { ...content, title: 'old' } })).toBe(s2);
    const closed = quickReducers.close(s2);
    expect(quickReducers.update(closed, { seq: 2, content })).toBe(closed);
  });
});
