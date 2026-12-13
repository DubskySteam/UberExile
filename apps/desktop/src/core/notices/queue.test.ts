import { describe, expect, it, vi } from 'vitest';
import { createNoticeQueue, type NoticeIo, sanitizeNotices, withNotices } from './queue';

const known = (id: string) => ['a', 'b', 'c'].includes(id);

function memoryIo(initial: unknown) {
  let disk = initial;
  const io: NoticeIo & { disk: () => unknown } = {
    disk: () => disk,
    read: vi.fn(async () => disk),
    write: vi.fn(async (ids: readonly string[]) => {
      disk = [...ids];
    }),
  };
  return io;
}

describe('notice queue helpers', () => {
  it('keeps known ids once, in order', () => {
    expect(sanitizeNotices(['b', 'x', 7, 'a', 'b'], known)).toEqual(['b', 'a']);
    expect(sanitizeNotices({ pending: ['a'] }, known)).toEqual([]);
    expect(sanitizeNotices(undefined, known)).toEqual([]);
  });

  it('appends without duplicates', () => {
    expect(withNotices(['a'], ['b', 'a', 'c'])).toEqual(['a', 'b', 'c']);
  });
});

describe('createNoticeQueue', () => {
  it('loads, queues once and saves each change right away', async () => {
    const io = memoryIo(['a', 'gone']);
    const q = createNoticeQueue(io, known);
    await q.load();
    expect(q.useNotices.getState().pending).toEqual(['a']);
    await q.queue(['b', 'a', 'unknown']);
    expect(io.disk()).toEqual(['a', 'b']);
    await q.queue(['b']);
    expect(io.write).toHaveBeenCalledTimes(1);
  });

  it('dismisses one notice and keeps the rest', async () => {
    const io = memoryIo(['a', 'b']);
    const q = createNoticeQueue(io, known);
    await q.load();
    await q.dismiss('a');
    await q.dismiss('a');
    expect(io.disk()).toEqual(['b']);
    expect(io.write).toHaveBeenCalledTimes(1);
  });

  it('survives a reload', async () => {
    const io = memoryIo(undefined);
    const first = createNoticeQueue(io, known);
    await first.load();
    await first.queue(['c']);
    const second = createNoticeQueue(io, known);
    await second.load();
    expect(second.useNotices.getState().pending).toEqual(['c']);
  });

  it('shows but never saves when the file cannot be read', async () => {
    const io = memoryIo(['a']);
    vi.mocked(io.read).mockRejectedValueOnce(new Error('locked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const q = createNoticeQueue(io, known);
    await q.load();
    await q.queue(['b']);
    expect(q.useNotices.getState().pending).toEqual(['b']);
    expect(io.write).not.toHaveBeenCalled();
    expect(io.disk()).toEqual(['a']);
  });

  it('saves overlapping changes in order, ending with the latest list', async () => {
    const io = memoryIo([]);
    const q = createNoticeQueue(io, known);
    await q.load();
    await Promise.all([q.queue(['a']), q.queue(['b']), q.dismiss('a')]);
    expect(io.disk()).toEqual(['b']);
  });
});
