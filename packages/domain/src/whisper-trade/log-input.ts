import type { GameId } from '../game';
import type { LogEvent } from '../log/types';
import type { TradeInput } from './lifecycle';
import { parseTradeWhisper } from './parse-whisper';

/** Map a log event to a lifecycle input, or null when it is irrelevant for trades. */
export function logEventToTradeInput(event: LogEvent, at: number, game: GameId): TradeInput | null {
  switch (event.type) {
    case 'whisper.received':
    case 'whisper.sent':
      return {
        type: 'whisper',
        direction: event.type === 'whisper.received' ? 'incoming' : 'outgoing',
        player: event.player,
        text: event.text,
        request: parseTradeWhisper(event.text, game),
        at,
      };
    case 'area.player-joined':
      return { type: 'player-joined', player: event.player, at };
    case 'area.player-left':
      return { type: 'player-left', player: event.player, at };
    case 'trade.accepted':
      return { type: 'trade-accepted', at };
    case 'trade.cancelled':
      return { type: 'trade-cancelled', at };
    default:
      return null;
  }
}
