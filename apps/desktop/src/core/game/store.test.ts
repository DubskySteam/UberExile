import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameWindow } from '@/core/ipc';

type Handler = (e: { payload: GameWindow }) => void;
const ipc = vi.hoisted(() => ({
  handler: null as Handler | null,
  snapshot: Promise.resolve<GameWindow | null>(null),
}));

vi.mock('@/core/ipc', () => ({
  errorMessage: String,
  events: {
    gameWindow: {
      listen: async (h: Handler) => {
        ipc.handler = h;
        return () => {
          ipc.handler = null;
        };
      },
    },
  },
  commands: { gameWindowState: () => ipc.snapshot },
}));

const focused: GameWindow = {
  state: 'focused',
  game: 'poe2',
  clientRect: { x: 0, y: 0, width: 2560, height: 1440 },
  exePath: String.raw`D:\Path of Exile 2\PathOfExile.exe`,
};

describe('game window store', () => {
  beforeEach(() => vi.resetModules());

  it('starts as notRunning and loads the initial snapshot', async () => {
    const { startGameWindowTracking, useGameWindow, NOT_RUNNING } = await import('./store');
    expect(useGameWindow.getState()).toEqual(NOT_RUNNING);
    ipc.snapshot = Promise.resolve(focused);
    await startGameWindowTracking();
    expect(useGameWindow.getState()).toEqual(focused);
  });

  it('applies events and never lets a late snapshot overwrite them', async () => {
    const { startGameWindowTracking, useGameWindow, NOT_RUNNING } = await import('./store');
    let resolve!: (g: GameWindow) => void;
    ipc.snapshot = new Promise((r) => {
      resolve = r;
    });
    const started = startGameWindowTracking();
    await vi.waitFor(() => expect(ipc.handler).not.toBeNull());
    ipc.handler?.({ payload: focused });
    resolve(NOT_RUNNING);
    const unlisten = await started;
    expect(useGameWindow.getState()).toEqual(focused);

    ipc.handler?.({ payload: { ...focused, state: 'background' } });
    expect(useGameWindow.getState().state).toBe('background');
    unlisten();
    expect(ipc.handler).toBeNull();
  });
});
