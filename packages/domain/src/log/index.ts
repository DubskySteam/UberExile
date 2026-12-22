import type { GameId } from '../game';
import { parseLine } from './parse-line';
import { LOG_PATTERNS } from './patterns';
import type { LogPattern, ParsedLogEvent } from './types';

export { logTimeMs, parseLine } from './parse-line';
export { LOG_PATTERNS } from './patterns';
export type * from './types';

/** Raw line → typed event, or null if the line is not something we understand. */
export function parseLogEvent(
  raw: string,
  game: GameId,
  patterns: readonly LogPattern[] = LOG_PATTERNS,
): ParsedLogEvent | null {
  const line = parseLine(raw);
  if (!line) return null;
  for (const p of patterns) {
    if (!p.games.includes(game)) continue;
    const event = p.match(line.message);
    if (event) return { line, event };
  }
  return null;
}
