import { LOG_PATTERNS, type LogPattern } from '@uberexile/domain/log';
import { describe, expect, it, vi } from 'vitest';
import { FEED_SIZE, ingestLines, onLogEvent, useLogFeed } from './bus';

const prefix = '2026/11/21 14:00:05 5000 cff94598 [INFO Client 4242] ';

describe('log bus', () => {
  it('parses raw lines, notifies typed subscribers and fills the feed', () => {
    const whispers = vi.fn();
    const areas = vi.fn();
    const offW = onLogEvent('whisper.received', whispers);
    const offA = onLogEvent('area.entered', areas);

    ingestLines(
      [`${prefix}@From Buyer: hi`, `${prefix}: You have entered The Coast.`, 'garbage line'],
      'poe1',
    );

    expect(whispers).toHaveBeenCalledOnce();
    expect(whispers.mock.calls[0]?.[0].event).toEqual({
      type: 'whisper.received',
      player: 'Buyer',
      guild: null,
      text: 'hi',
    });
    expect(areas.mock.calls[0]?.[0].event).toEqual({ type: 'area.entered', area: 'The Coast' });

    const entries = useLogFeed.getState().entries.slice(-3);
    expect(entries.map((e) => e.parsed?.event.type ?? null)).toEqual([
      'whisper.received',
      'area.entered',
      null,
    ]);
    offW();
    offA();
  });

  it('keeps going when a pattern throws, and counts the failure', () => {
    const areas = vi.fn();
    const off = onLogEvent('area.entered', areas);
    const before = useLogFeed.getState().errors;
    const boom: LogPattern = {
      id: 'boom',
      games: ['poe1'],
      match: (m) => {
        if (m.includes('BOOM')) throw new Error('bad pattern');
        return null;
      },
    };
    ingestLines([`${prefix}BOOM`, `${prefix}: You have entered The Coast.`], 'poe1', [
      boom,
      ...LOG_PATTERNS,
    ]);
    expect(areas).toHaveBeenCalledOnce();
    expect(useLogFeed.getState().errors).toBe(before + 1);
    expect(useLogFeed.getState().entries.at(-1)?.parsed?.event.type).toBe('area.entered');
    off();
  });

  it('ingests a 10k-line burst in under 100 ms with one feed update', () => {
    const lines = Array.from({ length: 10_000 }, (_, i) =>
      i % 2 ? `${prefix}@From Buyer${i}: hi` : `${prefix}: You have entered Zone ${i}.`,
    );
    const updates = vi.fn();
    const unsub = useLogFeed.subscribe(updates);
    ingestLines(lines.slice(0, 200), 'poe1'); // warm up the JIT
    updates.mockClear();
    const t0 = performance.now();
    ingestLines(lines, 'poe1');
    const ms = performance.now() - t0;
    unsub();
    expect(updates).toHaveBeenCalledOnce();
    expect(useLogFeed.getState().entries).toHaveLength(FEED_SIZE);
    expect(useLogFeed.getState().entries.at(-1)?.raw).toBe(lines.at(-1));
    expect(ms).toBeLessThan(100);
  });
});
