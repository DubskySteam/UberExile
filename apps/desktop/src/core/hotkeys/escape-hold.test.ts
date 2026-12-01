import { describe, expect, it, vi } from 'vitest';
import { type EscapeHoldDeps, holdEscapeWhileOpen } from './escape-hold';

vi.mock('./hold-key', () => ({ holdKey: vi.fn() }));
vi.mock('./game', () => ({ useGameWindow: { getState: () => ({}), subscribe: () => () => {} } }));

const flush = () => new Promise((r) => setTimeout(r, 0));

function setup(initialFocus = true) {
  let open = false;
  let focused = initialFocus;
  let notifyOpen: () => void = () => {};
  let notifyFocus: () => void = () => {};
  const log: string[] = [];
  let onEsc: () => void = () => {};
  const deps: EscapeHoldDeps = {
    holdEscape: async (cb) => {
      onEsc = cb;
      log.push('hold');
      await Promise.resolve();
      return () => log.push('release');
    },
    gameFocused: () => focused,
    onGameFocusChange: (l) => {
      notifyFocus = l;
      return () => {};
    },
  };
  const closed = vi.fn(() => {
    open = false;
    notifyOpen();
  });
  const stop = holdEscapeWhileOpen(
    () => open,
    (l) => {
      notifyOpen = l;
      return () => {};
    },
    closed,
    deps,
  );
  return {
    log,
    closed,
    stop,
    esc: () => onEsc(),
    setOpen(v: boolean) {
      open = v;
      notifyOpen();
    },
    setFocus(v: boolean) {
      focused = v;
      notifyFocus();
    },
  };
}

describe('holdEscapeWhileOpen', () => {
  it('holds while open, Esc closes, then releases', async () => {
    const t = setup();
    t.setOpen(true);
    await flush();
    expect(t.log).toEqual(['hold']);
    t.esc();
    expect(t.closed).toHaveBeenCalledOnce();
    await flush();
    expect(t.log).toEqual(['hold', 'release']);
    t.stop();
  });

  it('never holds while the game is not focused; holds once focus returns', async () => {
    const t = setup(false);
    t.setOpen(true);
    await flush();
    expect(t.log).toEqual([]);
    t.setFocus(true);
    await flush();
    t.setFocus(false);
    await flush();
    expect(t.log).toEqual(['hold', 'release']);
    t.stop();
  });

  it('a fast close/reopen keeps hold and release in order', async () => {
    const t = setup();
    t.setOpen(true);
    t.setOpen(false);
    t.setOpen(true);
    await flush();
    expect(t.log).toEqual(['hold', 'release', 'hold']);
    t.stop();
    await flush();
    expect(t.log).toEqual(['hold', 'release', 'hold', 'release']);
  });
});
