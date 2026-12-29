import { describe, expect, it, vi } from 'vitest';
import { type HideableWindow, startWindowHiddenSync } from './window-hidden';

vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => undefined }));

function fakeWindow() {
  const listeners = new Map<string, () => void>();
  const on = (name: string) => async (changed: () => void) => {
    listeners.set(name, changed);
    return () => void listeners.delete(name);
  };
  const state = { visible: true, minimized: false };
  const w = {
    isVisible: vi.fn(async () => state.visible),
    isMinimized: vi.fn(async () => state.minimized),
    onFocusChanged: on('focus'),
    onResized: on('resize'),
    listen: (event: string, changed: () => void) => on(event)(changed),
  } satisfies HideableWindow;
  const fire = async (name: string) => {
    listeners.get(name)?.();
    await new Promise((resolve) => setTimeout(resolve));
  };
  return { w, state, listeners, fire };
}

describe('window hidden sync', () => {
  it('marks the page in the tray and clears it when the window is back', async () => {
    const { w, state, fire } = fakeWindow();
    const mark = vi.fn();
    startWindowHiddenSync(mark, w);
    expect(mark).not.toHaveBeenCalled();
    state.visible = false;
    await fire('tauri://close-requested');
    expect(mark).toHaveBeenLastCalledWith(true);
    state.visible = true;
    await fire('focus');
    expect(mark).toHaveBeenLastCalledWith(false);
  });

  it('a minimized window counts as hidden', async () => {
    const { w, state, fire } = fakeWindow();
    const mark = vi.fn();
    startWindowHiddenSync(mark, w);
    state.minimized = true;
    await fire('resize');
    expect(mark).toHaveBeenLastCalledWith(true);
  });

  it('a slow answer never overwrites a newer one', async () => {
    const { w, fire } = fakeWindow();
    const mark = vi.fn();
    startWindowHiddenSync(mark, w);
    let answerFirst = (_visible: boolean) => {};
    w.isVisible.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)));
    await fire('focus');
    await fire('focus');
    answerFirst(false);
    await new Promise((resolve) => setTimeout(resolve));
    expect(mark.mock.calls).toEqual([[false]]);
  });

  it('a failing check is logged and leaves the page as it is', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { w, fire } = fakeWindow();
    const mark = vi.fn();
    startWindowHiddenSync(mark, w);
    w.isVisible.mockRejectedValueOnce(new Error('no window'));
    await fire('focus');
    expect(error).toHaveBeenCalled();
    expect(mark).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('stops listening after dispose', async () => {
    const { w, listeners } = fakeWindow();
    const stop = startWindowHiddenSync(vi.fn(), w);
    expect(listeners.size).toBe(3);
    stop();
    await new Promise((resolve) => setTimeout(resolve));
    expect(listeners.size).toBe(0);
  });
});
