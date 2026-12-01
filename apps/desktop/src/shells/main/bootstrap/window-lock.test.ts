import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_SETTINGS, useSettings } from '@/core/settings';
import { startWindowLockSync } from './window-lock';

vi.mock('@/core/ipc', () => ({ errorMessage: String, commands: {}, events: {} }));

const setLockSetting = (lockAspectRatio: boolean) =>
  useSettings.setState({ settings: { ...useSettings.getState().settings, lockAspectRatio } });

describe('window lock sync', () => {
  beforeEach(() => useSettings.setState({ settings: DEFAULT_APP_SETTINGS }));

  it('sends the saved setting at start (default on)', () => {
    const setLock = vi.fn(async () => null);
    const stop = startWindowLockSync(setLock);
    expect(setLock).toHaveBeenCalledWith(true);
    stop();
  });

  it('sends changes only, and stops after dispose', () => {
    const setLock = vi.fn(async () => null);
    const stop = startWindowLockSync(setLock);
    setLockSetting(false);
    useSettings.setState({ settings: { ...useSettings.getState().settings, theme: 'void' } });
    expect(setLock.mock.calls).toEqual([[true], [false]]);
    stop();
    setLockSetting(true);
    expect(setLock).toHaveBeenCalledTimes(2);
  });

  it('a failing command is logged, not thrown', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const stop = startWindowLockSync(async () => {
      throw new Error('no window');
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
    stop();
  });
});
