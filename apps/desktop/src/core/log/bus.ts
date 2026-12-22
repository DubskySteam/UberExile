// Reference pipeline: Rust `LogLines` event → domain parseLogEvent → typed in-process events.
// Features subscribe through FeatureContext.onLogEvent, or onLogLines for every raw line.
import type { GameId } from '@uberexile/domain';
import {
  LOG_PATTERNS,
  type LogEventOf,
  type LogEventType,
  type LogPattern,
  type ParsedLogEvent,
  parseLogEvent,
} from '@uberexile/domain/log';
import { create } from 'zustand';
import { events } from '@/core/ipc';
import { createEmitter } from '@/shared/lib/emitter';

type LogEventMap = { [K in LogEventType]: ParsedLogEvent<LogEventOf<K>> };

const bus = createEmitter<LogEventMap>();
const lineBus = createEmitter<{ lines: readonly string[] }>();

export function onLogEvent<T extends LogEventType>(
  type: T,
  handler: (e: ParsedLogEvent<LogEventOf<T>>) => void,
): () => void {
  return bus.on(type, handler as (e: LogEventMap[T]) => void);
}

/** Every batch of raw lines, after its events went out. */
export function onLogLines(handler: (lines: readonly string[]) => void): () => void {
  return lineBus.on('lines', handler);
}

/** Recent lines for the Dev panel (ring buffer). */
export interface LogFeedEntry {
  id: number;
  raw: string;
  parsed: ParsedLogEvent | null;
}

/** Newest raw lines kept for the Dev panel feed (older ones are dropped). */
export const FEED_SIZE = 30;
let nextId = 0;

interface LogFeedState {
  entries: LogFeedEntry[];
  /** Lines whose parsing threw (a handler throwing is caught by the emitter instead). */
  errors: number;
  /** When the last batch of lines arrived (ms), null before the first one. */
  lastLineAt: number | null;
  clear(): void;
}

export const useLogFeed = create<LogFeedState>((set) => ({
  entries: [],
  errors: 0,
  lastLineAt: null,
  clear: () => set({ entries: [], errors: 0 }),
}));

/**
 * Parses a batch, notifies subscribers per line and updates the feed once per batch.
 * Only the last FEED_SIZE lines become feed entries, so a 10k-line burst stays cheap.
 * A line whose parsing throws is counted and skipped; the rest of the batch continues.
 */
export function ingestLines(
  lines: readonly string[],
  game: GameId,
  patterns: readonly LogPattern[] = LOG_PATTERNS,
  now: number = Date.now(),
): void {
  const feedFrom = Math.max(0, lines.length - FEED_SIZE);
  const fresh: LogFeedEntry[] = [];
  let errors = 0;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] as string;
    let parsed: ParsedLogEvent | null = null;
    try {
      parsed = parseLogEvent(raw, game, patterns);
    } catch (e) {
      if (errors === 0) console.error('log bus: parsing a line failed', raw, e);
      errors++;
    }
    if (i >= feedFrom) fresh.push({ id: nextId++, raw, parsed });
    if (parsed) bus.emit(parsed.event.type, parsed as LogEventMap[typeof parsed.event.type]);
  }
  if (lines.length > 0) lineBus.emit('lines', lines);
  if (fresh.length === 0 && errors === 0) return;
  useLogFeed.setState((s) => ({
    entries: fresh.length >= FEED_SIZE ? fresh : [...s.entries, ...fresh].slice(-FEED_SIZE),
    errors: s.errors + errors,
    lastLineAt: now,
  }));
}

/** Call once from the main window. Returns an unlisten function. */
export function startLogBus(getGame: () => GameId): Promise<() => void> {
  return events.logLines.listen(({ payload }) => ingestLines(payload.lines, getGame()));
}
