import { describe, expect, it, vi } from 'vitest';
import { type ClipboardWatchDeps, watchClipboard } from './clipboard-watch';

function fakeClipboard() {
  let seq = 1;
  let text: string | null = 'old';
  let active = true;
  let tick: () => void = () => {};
  const deps: Partial<ClipboardWatchDeps> = {
    sequence: async () => seq,
    read: vi.fn(async () => text),
    active: () => active,
    setInterval: (fn) => {
      tick = fn;
      return 1;
    },
    clearInterval: vi.fn(),
  };
  return {
    deps,
    copy(t: string | null) {
      seq += 1;
      text = t;
    },
    setActive(a: boolean) {
      active = a;
    },
    poll: async () => {
      tick();
      await new Promise((r) => setTimeout(r, 0));
    },
  };
}

describe('watchClipboard', () => {
  it('ignores what was already there, reports each change once', async () => {
    const cb = fakeClipboard();
    const seen: string[] = [];
    const stop = watchClipboard((t) => seen.push(t), cb.deps);
    await cb.poll();
    await cb.poll();
    expect(seen).toEqual([]);
    cb.copy('Rarity: Unique');
    await cb.poll();
    await cb.poll();
    expect(seen).toEqual(['Rarity: Unique']);
    expect(cb.deps.read).toHaveBeenCalledOnce();
    stop();
    expect(cb.deps.clearInterval).toHaveBeenCalledOnce();
  });

  it('does not poll while inactive (no reads)', async () => {
    const cb = fakeClipboard();
    const seen: string[] = [];
    watchClipboard((t) => seen.push(t), cb.deps);
    await cb.poll();
    cb.setActive(false);
    cb.copy('copied in another app');
    await cb.poll();
    expect(cb.deps.read).not.toHaveBeenCalled();
    cb.setActive(true);
    await cb.poll();
    expect(seen).toEqual([]);
    cb.copy('copied in game');
    await cb.poll();
    expect(seen).toEqual(['copied in game']);
  });

  it('skips empty clipboard text', async () => {
    const cb = fakeClipboard();
    const seen: string[] = [];
    watchClipboard((t) => seen.push(t), cb.deps);
    await cb.poll();
    cb.copy(null);
    await cb.poll();
    expect(seen).toEqual([]);
  });
});
