import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameId } from '@/core/ipc';

const ipc = vi.hoisted(() => ({
  found: {} as Record<string, string | null>,
  detectCalls: [] as Array<[string | null, string]>,
  tail: [] as Array<string | null>,
}));

vi.mock('@/core/ipc', () => ({
  errorMessage: String,
  events: { gameWindow: { listen: async () => () => {} } },
  commands: {
    gameWindowState: async () => null,
    logDetectPath: async (exePath: string | null, game: GameId) => {
      ipc.detectCalls.push([exePath, game]);
      return ipc.found[`${exePath ?? '-'}|${game}`] ?? null;
    },
    logTailStart: async (p: string) => {
      ipc.tail.push(p);
      if (p === 'Z:/bad') throw new Error('bad path');
    },
    logTailStop: async () => void ipc.tail.push(null),
  },
}));

const { useGameWindow } = await import('@/core/game');
const { useSettings } = await import('@/core/settings');
const { effectiveLogPath, startLogPathSync, useLogPath } = await import('./path');

const flush = () => new Promise((r) => setTimeout(r, 0));
const STEAM = String.raw`C:\Steam\steamapps\common\Path of Exile\logs\Client.txt`;
const EXE = String.raw`E:\PoE\PathOfExile.exe`;
const EXE_LOG = String.raw`E:\PoE\logs\Client.txt`;

describe('effectiveLogPath', () => {
  it('prefers the override, else the detected path', () => {
    expect(effectiveLogPath('X', 'Y')).toBe('X');
    expect(effectiveLogPath(null, 'Y')).toBe('Y');
    expect(effectiveLogPath(null, null)).toBeNull();
  });
});

describe('log path sync', () => {
  beforeAll(async () => {
    ipc.found = { [`-|poe1`]: STEAM, [`${EXE}|poe1`]: EXE_LOG };
    await startLogPathSync();
  });
  beforeEach(() => {
    ipc.tail = [];
  });

  it('starts the tail on the detected default with no config', () => {
    expect(useLogPath.getState()).toEqual({ detected: STEAM, active: STEAM, startError: null });
  });

  it('re-detects when the game starts and follows its exe dir', async () => {
    useGameWindow.setState({ state: 'focused', game: 'poe1', clientRect: null, exePath: EXE });
    await flush();
    expect(ipc.detectCalls.at(-1)).toEqual([EXE, 'poe1']);
    expect(ipc.tail).toEqual([EXE_LOG]);
  });

  it('the override wins and is not restarted by later detection', async () => {
    await useSettings.getState().update({ clientLogPath: 'D:\\custom\\Client.txt' });
    await flush();
    useGameWindow.setState({ exePath: 'F:\\Other\\PathOfExile.exe' });
    await flush();
    expect(ipc.tail).toEqual(['D:\\custom\\Client.txt']);
  });

  it('a failing start is stored and cleared by the next success', async () => {
    await useSettings.getState().update({ clientLogPath: 'Z:/bad' });
    await flush();
    expect(useLogPath.getState()).toMatchObject({ active: null, startError: 'Error: bad path' });
    await useSettings.getState().update({ clientLogPath: 'D:/ok/Client.txt' });
    await flush();
    expect(useLogPath.getState().startError).toBeNull();
  });

  it('clearing the override returns to auto; nothing found stops the tail', async () => {
    await useSettings.getState().update({ clientLogPath: null });
    await flush();
    await useSettings.getState().update({ game: 'poe2' });
    await flush();
    expect(ipc.tail).toEqual([null]);
    expect(useLogPath.getState().active).toBeNull();
  });
});
