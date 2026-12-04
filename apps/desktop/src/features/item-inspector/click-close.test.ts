import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ClickCloseDeps, startClickClose } from './click-close';
import type { PopupClose } from './settings';
import { INITIAL_INSPECTOR_STATE } from './state';
import { inspectorStore } from './store';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));
vi.mock('@/core/game', () => ({
  useGameWindow: { getState: () => ({ state: 'notRunning' }), subscribe: () => () => {} },
}));

function fakeDeps(mode: PopupClose = 'click') {
  const calls: boolean[] = [];
  let click: (() => void) | null = null;
  let modeChanged: (() => void) | null = null;
  const state = { mode };
  const deps: ClickCloseDeps = {
    closeOn: () => state.mode,
    onModeChange: (l) => {
      modeChanged = l;
      return () => {
        modeChanged = null;
      };
    },
    watch: async (on) => {
      calls.push(on);
    },
    onClickOutside: (l) => {
      click = l;
      return () => {
        click = null;
      };
    },
  };
  const setMode = (m: PopupClose) => {
    state.mode = m;
    modeChanged?.();
  };
  return { deps, calls, setMode, click: () => click?.() };
}

const show = () =>
  inspectorStore.dispatch('show', { status: 'priced', title: 'x', subtitle: null, league: 'x' });
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('close on a left click outside the popup', () => {
  beforeEach(() => inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true));

  it('watches clicks only while a popup is open, and closes it on an outside click', async () => {
    const f = fakeDeps();
    const stop = startClickClose(f.deps);
    await flush();
    expect(f.calls).toEqual([]);
    show();
    await flush();
    expect(f.calls).toEqual([true]);
    f.click();
    expect(inspectorStore.getState().popup).toBeNull();
    await flush();
    expect(f.calls).toEqual([true, false]);
    stop();
  });

  it('never watches in the other modes', async () => {
    for (const mode of ['release', 'manual'] as const) {
      const f = fakeDeps(mode);
      const stop = startClickClose(f.deps);
      show();
      f.click();
      await flush();
      expect(f.calls).toEqual([]);
      expect(inspectorStore.getState().popup).not.toBeNull();
      stop();
      inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    }
  });

  it('follows a change of the close mode while a popup is open', async () => {
    const f = fakeDeps('release');
    const stop = startClickClose(f.deps);
    show();
    f.setMode('click');
    await flush();
    expect(f.calls).toEqual([true]);
    f.setMode('manual');
    await flush();
    expect(f.calls).toEqual([true, false]);
    stop();
  });

  it('stops the watch on dispose', async () => {
    const f = fakeDeps();
    const stop = startClickClose(f.deps);
    show();
    stop();
    await flush();
    expect(f.calls).toEqual([true, false]);
    f.click();
    expect(inspectorStore.getState().popup).not.toBeNull();
  });
});
