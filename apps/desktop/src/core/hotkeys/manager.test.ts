import { describe, expect, it, vi } from 'vitest';
import { createHotkeyManager, type HotkeyBackend } from './manager';
import type { ResolvedBinding } from './resolve';

function fakeBackend(rejected: string[] = []) {
  let handler: ((acc: string) => void) | null = null;
  let releaseHandler: ((acc: string) => void) | null = null;
  const sent: string[][] = [];
  const backend: HotkeyBackend = {
    setAccelerators: async (accs) => {
      sent.push(accs);
      return accs.filter((a) => rejected.includes(a));
    },
    onPressed: (h) => {
      handler = h;
      return () => {
        handler = null;
      };
    },
    onReleased: (h) => {
      releaseHandler = h;
      return () => {
        releaseHandler = null;
      };
    },
  };
  return {
    backend,
    sent,
    press: (acc: string) => handler?.(acc),
    release: (acc: string) => releaseHandler?.(acc),
    listening: () => !!handler && !!releaseHandler,
  };
}

function binding(id: string, accelerator: string, run: () => unknown, sendsGameInput = false) {
  return {
    action: { id, title: id, sendsGameInput, run: run as () => void },
    accelerator,
    key: accelerator.toLowerCase(),
    source: 'default',
  } satisfies ResolvedBinding;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('createHotkeyManager', () => {
  it('sends the accelerators of the current bindings to the backend', async () => {
    const f = fakeBackend();
    const m = createHotkeyManager(f.backend);
    await m.setBindings([binding('a', 'F1', () => {}), binding('b', 'Ctrl+K', () => {})]);
    await m.setBindings([binding('a', 'F2', () => {})]);
    expect(f.sent).toEqual([['F1', 'Ctrl+K'], ['F2']]);
  });

  it('runs the action for the pressed accelerator, using the latest bindings', async () => {
    const f = fakeBackend();
    const m = createHotkeyManager(f.backend);
    const first = vi.fn();
    const second = vi.fn();
    await m.setBindings([binding('a', 'F1', first)]);
    await m.setBindings([binding('b', 'F1', second)]);
    f.press('F1');
    f.press('F9');
    await tick();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('a game-input action cannot run again until its previous run finished', async () => {
    const f = fakeBackend();
    const m = createHotkeyManager(f.backend);
    let finish = () => {};
    const run = vi.fn(() => new Promise<void>((r) => (finish = r)));
    await m.setBindings([binding('a', 'F1', run, true)]);
    f.press('F1');
    f.press('F1');
    await tick();
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await tick();
    f.press('F1');
    await tick();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('other actions may overlap their previous run', async () => {
    const f = fakeBackend();
    const m = createHotkeyManager(f.backend);
    const run = vi.fn(() => new Promise<void>(() => {}));
    await m.setBindings([binding('a', 'F1', run)]);
    f.press('F1');
    f.press('F1');
    await tick();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('releases the guard when a game-input action throws', async () => {
    const f = fakeBackend();
    const onError = vi.fn();
    const m = createHotkeyManager(f.backend, { onError });
    const run = vi.fn(() => Promise.reject(new Error('boom')));
    await m.setBindings([binding('a', 'F1', run, true)]);
    f.press('F1');
    await tick();
    f.press('F1');
    await tick();
    expect(run).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('reports accelerators the backend rejected', async () => {
    const f = fakeBackend(['Bogus']);
    const onError = vi.fn();
    const m = createHotkeyManager(f.backend, { onError });
    await m.setBindings([binding('a', 'Bogus', () => {}), binding('b', 'F2', () => {})]);
    expect(onError).toHaveBeenCalledWith('invalid hotkey "Bogus"', null);
  });

  it('reports a failing backend without throwing', async () => {
    const onError = vi.fn();
    const backend: HotkeyBackend = {
      setAccelerators: () => Promise.reject(new Error('ipc down')),
      onPressed: () => () => {},
      onReleased: () => () => {},
    };
    const m = createHotkeyManager(backend, { onError });
    await expect(m.setBindings([binding('a', 'F1', () => {})])).resolves.toBeUndefined();
    expect(onError).toHaveBeenCalledWith('could not set hotkeys', expect.any(Error));
  });

  it('a release reaches the bound action, also while its run is still busy', async () => {
    const f = fakeBackend();
    const m = createHotkeyManager(f.backend);
    const onRelease = vi.fn();
    let finish = () => {};
    const run = () => new Promise<void>((r) => (finish = r));
    const b = binding('price', 'Ctrl+D', run, true);
    await m.setBindings([{ ...b, action: { ...b.action, onRelease } }]);
    f.press('Ctrl+D');
    await tick();
    f.release('Ctrl+D');
    f.release('F9');
    expect(onRelease).toHaveBeenCalledTimes(1);
    finish();
    await m.dispose();
    f.release('Ctrl+D');
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it('dispose clears the backend and stops handling presses', async () => {
    const f = fakeBackend();
    const m = createHotkeyManager(f.backend);
    const run = vi.fn();
    await m.setBindings([binding('a', 'F1', run)]);
    await m.dispose();
    f.press('F1');
    await tick();
    expect(run).not.toHaveBeenCalled();
    expect(f.sent.at(-1)).toEqual([]);
    expect(f.listening()).toBe(false);
  });
});
