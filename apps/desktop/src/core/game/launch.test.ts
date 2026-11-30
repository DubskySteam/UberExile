import { beforeEach, describe, expect, it, vi } from 'vitest';

const ipc = vi.hoisted(() => ({
  gameLaunch: vi.fn(async (..._args: unknown[]) => 'exe'),
  gameKill: vi.fn(async () => null),
}));

vi.mock('@/core/ipc', () => ({ errorMessage: String, commands: ipc, events: {} }));
vi.mock('@/core/ipc', () => ({ errorMessage: String, commands: ipc, events: {} }));

const STEAM = String.raw`D:\Steam\steamapps\common\Path of Exile\PathOfExileSteam.exe`;

describe('game launch', () => {
  beforeEach(() => {
    vi.resetModules();
    ipc.gameLaunch.mockClear();
  });

  it('passes the remembered exe and the active Client.txt', async () => {
    const { launchGame } = await import('./launch');
    const { useSettings } = await import('@/core/settings');
    const { useLogPath } = await import('@/core/log');
    const s = useSettings.getState().settings;
    useSettings.setState({ settings: { ...s, gameExePaths: { poe1: STEAM, poe2: null } } });
    useLogPath.setState({ active: 'D:/x/logs/Client.txt' });
    await launchGame('poe1');
    expect(ipc.gameLaunch).toHaveBeenCalledWith('poe1', STEAM, 'D:/x/logs/Client.txt');
    await launchGame('poe2');
    expect(ipc.gameLaunch).toHaveBeenLastCalledWith('poe2', null, 'D:/x/logs/Client.txt');
  });

  it('remembers the exe per game from the window tracker, once', async () => {
    const { startGameExeMemory } = await import('./launch');
    const { useGameWindow, NOT_RUNNING } = await import('./store');
    const { useSettings } = await import('@/core/settings');
    const update = vi.spyOn(useSettings.getState(), 'update');
    const stop = startGameExeMemory();
    expect(update).not.toHaveBeenCalled();
    useGameWindow.setState({ ...NOT_RUNNING, state: 'background', game: 'poe1', exePath: STEAM });
    await vi.waitFor(() =>
      expect(useSettings.getState().settings.gameExePaths).toEqual({ poe1: STEAM, poe2: null }),
    );
    useGameWindow.setState(NOT_RUNNING);
    useGameWindow.setState({ ...NOT_RUNNING, state: 'focused', game: 'poe1', exePath: STEAM });
    expect(update).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe('gameButtonMode', () => {
  it('maps running / pending / armed to a mode', async () => {
    const { gameButtonMode } = await import('./launch');
    const base = { running: false, starting: false, killing: false, armed: false };
    expect(gameButtonMode(base)).toBe('start');
    expect(gameButtonMode({ ...base, starting: true })).toBe('starting');
    expect(gameButtonMode({ ...base, running: true, starting: true })).toBe('kill');
    expect(gameButtonMode({ ...base, running: true, armed: true })).toBe('confirm-kill');
    expect(gameButtonMode({ ...base, running: true, armed: true, killing: true })).toBe('killing');
    // `armed` is meaningless while the game is not running.
    expect(gameButtonMode({ ...base, armed: true })).toBe('start');
  });
});
