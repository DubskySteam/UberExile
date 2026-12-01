import type { DownloadEvent } from '@tauri-apps/plugin-updater';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flashTaskbar } from '@/core/notify';
import { DEFAULT_APP_SETTINGS, useSettings } from '@/core/settings';
import {
  checkForUpdate,
  dismissUpdate,
  installUpdate,
  type PendingUpdate,
  RECHECK_MS,
  setUpdateCheckForTests,
  shouldPrompt,
  startUpdateCheck,
  updateBadge,
  useUpdater,
} from './updater';

vi.mock('@tauri-apps/plugin-updater', () => ({ check: vi.fn() }));
vi.mock('@/core/ipc', () => ({ errorMessage: (e: unknown) => String(e) }));
vi.mock('@/core/notify', () => ({ flashTaskbar: vi.fn(async () => {}) }));

const fakeUpdate = (events: DownloadEvent[], fail?: string): PendingUpdate => ({
  version: '0.4.0',
  body: ' Notes \n',
  downloadAndInstall: vi.fn(async (on) => {
    for (const e of events) on?.(e);
    if (fail) throw new Error(fail);
  }),
});

beforeEach(() => {
  useSettings.setState({ settings: { ...DEFAULT_APP_SETTINGS } });
  vi.mocked(flashTaskbar).mockClear();
});

/** Captures the re-check timer instead of scheduling a real one. */
function timer() {
  const t = { fn: null as (() => void) | null, ms: 0 };
  const every = (fn: () => void, ms: number) => {
    t.fn = fn;
    t.ms = ms;
  };
  return { t, every };
}

describe('checkForUpdate', () => {
  it('reports an available update with trimmed notes', async () => {
    setUpdateCheckForTests(async () => fakeUpdate([]));
    await checkForUpdate();
    expect(useUpdater.getState()).toMatchObject({
      status: 'available',
      version: '0.4.0',
      notes: 'Notes',
    });
  });

  it('reports current when there is no update, error on failure', async () => {
    setUpdateCheckForTests(async () => null);
    await checkForUpdate();
    expect(useUpdater.getState().status).toBe('current');
    setUpdateCheckForTests(async () => {
      throw new Error('404');
    });
    await checkForUpdate();
    expect(useUpdater.getState()).toMatchObject({ status: 'error', error: 'Error: 404' });
  });

  it('shares one request between concurrent calls', async () => {
    const fn = vi.fn(async () => null);
    setUpdateCheckForTests(fn);
    await Promise.all([checkForUpdate(), checkForUpdate()]);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('installUpdate', () => {
  it('tracks progress from download events', async () => {
    const seen: (number | null)[] = [];
    const u = fakeUpdate([
      { event: 'Started', data: { contentLength: 200 } },
      { event: 'Progress', data: { chunkLength: 50 } },
      { event: 'Progress', data: { chunkLength: 150 } },
      { event: 'Finished' },
    ]);
    setUpdateCheckForTests(async () => u);
    await checkForUpdate();
    const unsub = useUpdater.subscribe((s) => seen.push(s.progress));
    await installUpdate();
    unsub();
    expect(u.downloadAndInstall).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([null, 0.25, 1, 1, null]);
    // Still alive after the call (Windows would have exited): retry is possible.
    expect(useUpdater.getState().status).toBe('available');
  });

  it('goes back to available with the error when the install fails', async () => {
    setUpdateCheckForTests(async () => fakeUpdate([], 'bad signature'));
    await checkForUpdate();
    await installUpdate();
    expect(useUpdater.getState()).toMatchObject({
      status: 'available',
      error: 'Error: bad signature',
    });
  });

  it('does nothing without a found update', async () => {
    setUpdateCheckForTests(async () => null);
    await installUpdate();
    expect(useUpdater.getState().status).toBe('idle');
  });
});

describe('startUpdateCheck', () => {
  it('checks once unless disabled or in dev', async () => {
    const fn = vi.fn(async () => null);
    setUpdateCheckForTests(fn);
    const { t, every } = timer();
    startUpdateCheck(true, every);
    useSettings.setState({ settings: { ...DEFAULT_APP_SETTINGS, updateCheckOnStart: false } });
    startUpdateCheck(false, every);
    expect(fn).not.toHaveBeenCalled();
    expect(t.fn).toBeNull();
    useSettings.setState({ settings: { ...DEFAULT_APP_SETTINGS } });
    startUpdateCheck(false, every);
    await vi.waitFor(() => expect(useUpdater.getState().status).toBe('current'));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('re-checks every 6 h until an update is found or the setting is turned off', async () => {
    const fn = vi.fn(async () => null);
    setUpdateCheckForTests(fn);
    const { t, every } = timer();
    startUpdateCheck(false, every);
    expect(t.ms).toBe(RECHECK_MS);
    await vi.waitFor(() => expect(useUpdater.getState().status).toBe('current'));
    t.fn?.();
    await vi.waitFor(() => expect(fn).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(useUpdater.getState().status).toBe('current'));
    useSettings.setState({ settings: { ...DEFAULT_APP_SETTINGS, updateCheckOnStart: false } });
    t.fn?.();
    useSettings.setState({ settings: { ...DEFAULT_APP_SETTINGS } });
    useUpdater.setState({ status: 'available', version: '9.9.9' });
    t.fn?.();
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('update prompt', () => {
  it('shows a found update until "Later", and again for a newer version', async () => {
    let version = '0.5.1';
    setUpdateCheckForTests(async () => ({ ...fakeUpdate([]), version }));
    expect(shouldPrompt(useUpdater.getState())).toBe(false);
    await checkForUpdate();
    expect(shouldPrompt(useUpdater.getState())).toBe(true);
    dismissUpdate();
    expect(shouldPrompt(useUpdater.getState())).toBe(false);
    await checkForUpdate();
    expect(shouldPrompt(useUpdater.getState())).toBe(false);
    version = '0.5.2';
    await checkForUpdate();
    expect(shouldPrompt(useUpdater.getState())).toBe(true);
    useUpdater.setState({ status: 'installing' });
    expect(shouldPrompt(useUpdater.getState())).toBe(true);
  });

  it('keeps a found update when a later re-check fails', async () => {
    let fail = false;
    const u = fakeUpdate([]);
    setUpdateCheckForTests(async () => (fail ? Promise.reject(new Error('offline')) : u));
    await checkForUpdate();
    fail = true;
    await checkForUpdate();
    expect(useUpdater.getState()).toMatchObject({ status: 'available', version: '0.4.0' });
    expect(shouldPrompt(useUpdater.getState())).toBe(true);
    await installUpdate();
    expect(u.downloadAndInstall).toHaveBeenCalledTimes(1);
  });

  it('starts the re-check timer only once', () => {
    setUpdateCheckForTests(async () => null);
    const every = vi.fn();
    startUpdateCheck(false, every);
    startUpdateCheck(false, every);
    expect(every).toHaveBeenCalledTimes(1);
  });

  it('flashes the taskbar once per newly found version', async () => {
    setUpdateCheckForTests(async () => fakeUpdate([]));
    await checkForUpdate();
    await checkForUpdate();
    expect(flashTaskbar).toHaveBeenCalledTimes(1);
  });
});

describe('updateBadge', () => {
  const base = {
    status: 'available' as const,
    version: '0.6.0',
    notes: null,
    progress: null,
    error: null,
    dismissed: null,
  };

  it('is new until "Later", then seen', () => {
    expect(updateBadge(base)).toBe('new');
    expect(updateBadge({ ...base, dismissed: '0.6.0' })).toBe('seen');
    expect(updateBadge({ ...base, dismissed: '0.5.9' })).toBe('new');
  });

  it('stays during a re-check of a found update', () => {
    expect(updateBadge({ ...base, status: 'checking' })).toBe('new');
  });

  it('is gone without an installable update', () => {
    expect(updateBadge({ ...base, status: 'current', version: null })).toBeNull();
    expect(updateBadge({ ...base, status: 'installing' })).toBeNull();
    expect(updateBadge({ ...base, status: 'error' })).toBeNull();
  });
});
