import { LOG_PATTERNS, type LogPattern } from '@uberexile/domain/log';
import { describe, expect, it, vi } from 'vitest';
import { FEED_SIZE, ingestLines, onLogEvent, onLogLines, useLogFeed } from './bus';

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

  it('hands every raw line to line subscribers, once per batch', () => {
    const batches = vi.fn();
    const off = onLogLines(batches);
    ingestLines([`${prefix}: You have entered The Coast.`, 'garbage line'], 'poe1');
    ingestLines([], 'poe1');
    off();
    ingestLines(['after off'], 'poe1');
    expect(batches.mock.calls).toEqual([
      [[`${prefix}: You have entered The Coast.`, 'garbage line']],
    ]);
  });

  it('notes when the last lines arrived', () => {
    ingestLines([`${prefix}: You have entered The Coast.`], 'poe1', LOG_PATTERNS, 1_000);
    expect(useLogFeed.getState().lastLineAt).toBe(1_000);
    ingestLines([], 'poe1', LOG_PATTERNS, 2_000);
    expect(useLogFeed.getState().lastLineAt).toBe(1_000);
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

  it('ingests a 10k-line burst with one feed update, in linear time', () => {
    const lines = Array.from({ length: 10_000 }, (_, i) =>
      i % 2 ? `${prefix}@From Buyer${i}: hi` : `${prefix}: You have entered Zone ${i}.`,
    );
    const updates = vi.fn();
    const unsub = useLogFeed.subscribe(updates);
    ingestLines(lines.slice(0, 200), 'poe1'); // warm up the JIT
    updates.mockClear();
    ingestLines(lines, 'poe1');
    unsub();
    expect(updates).toHaveBeenCalledOnce();
    expect(useLogFeed.getState().entries).toHaveLength(FEED_SIZE);
    expect(useLogFeed.getState().entries.at(-1)?.raw).toBe(lines.at(-1));

    // Wall-clock bounds flake when the test suites run in parallel, so compare sizes instead:
    // linear ingest is ~10x slower for 10x the lines, quadratic would be ~100x. This guards the
    // per-line work in ingest; the feed itself is capped at FEED_SIZE. Best of three runs each,
    // so one slow moment doesn't decide it.
    const many = Array.from({ length: 20_000 }, (_, i) => lines[i % lines.length] as string);
    const best = (n: number) =>
      Math.min(
        ...[0, 1, 2].map(() => {
          const t0 = performance.now();
          ingestLines(many.slice(0, n), 'poe1');
          return performance.now() - t0;
        }),
      );
    const small = Math.max(best(2_000), 0.01); // floor only guards a zero reading
    const large = best(20_000);
    expect(large / small).toBeLessThan(40);
    expect(large).toBeLessThan(2_000); // sanity bound, far above the time it takes
  });
});
