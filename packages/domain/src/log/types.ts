import type { GameId } from '../game';

/** One Client.txt line split into its fixed prefix and the free-form message. */
export interface LogLine {
  /** Local time exactly as written, `YYYY/MM/DD HH:MM:SS`. */
  timestamp: string;
  /** Client uptime counter in ms (2nd column). */
  uptimeMs: number;
  /** Opaque hex id (3rd column). */
  hash: string;
  /** `INFO`, `DEBUG`, `WARN`, ... */
  level: string;
  pid: number;
  /** Everything after `] `. System messages start with `: `. */
  message: string;
}

/**
 * Typed events derived from log lines. Add new variants here AND a pattern in
 * ./patterns (one file per concern) registered in ./patterns/index.ts.
 */
export type LogEvent =
  | { type: 'whisper.received'; player: string; guild: string | null; text: string }
  | { type: 'whisper.sent'; player: string; guild: string | null; text: string }
  | { type: 'area.entered'; area: string }
  /** DEBUG line right before `area.entered`: internal area id + area (monster) level. */
  | { type: 'area.generated'; level: number; areaId: string; seed: number }
  /** Any character in the area, party members too; `characterClass` is the ascendancy once ascended. */
  | { type: 'character.level-up'; character: string; characterClass: string; level: number }
  /** Any character in the area, not only the player's own. */
  | { type: 'character.died'; character: string }
  | { type: 'area.player-joined'; player: string }
  | { type: 'area.player-left'; player: string }
  | { type: 'trade.accepted' }
  | { type: 'trade.cancelled' }
  /** The client connects to a game (instance) server. */
  | { type: 'server.instance'; ip: string; port: number }
  /** The client's own measured connect time to that server. */
  | { type: 'server.connect-time'; ms: number };

export type LogEventType = LogEvent['type'];
export type LogEventOf<T extends LogEventType> = Extract<LogEvent, { type: T }>;

export interface ParsedLogEvent<E extends LogEvent = LogEvent> {
  line: LogLine;
  event: E;
}

/** A matcher for one family of messages. Must be pure and cheap (runs on every line). */
export interface LogPattern {
  readonly id: string;
  readonly games: readonly GameId[];
  match(message: string): LogEvent | null;
}
