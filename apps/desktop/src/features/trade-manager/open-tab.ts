// Open tab wording: where a trade stands, how many buyers are here, and the one insight about the
// picked trade's player from the trade history. Pure.
import type { HistoryEntry, Trade, TradeDirection } from '@uberexile/domain/whisper-trade';

export interface TradeStatus {
  text: string;
  /** The other player is with you: shown in green. */
  here: boolean;
}

/** `inHideout`: the player's own zone is a hideout, so "in your hideout" is true. */
export function tradeStatus(
  t: Pick<Trade, 'direction' | 'state'>,
  inHideout: boolean,
): TradeStatus {
  const area = inHideout ? 'in your hideout' : 'in your area';
  switch (t.state) {
    case 'new':
      return {
        text:
          t.direction === 'incoming'
            ? 'waiting for your invite'
            : 'you whispered, waiting for an invite',
        here: false,
      };
    case 'invited':
      return { text: 'invited, not here yet', here: false };
    case 'in-area':
      return { text: area, here: true };
    case 'trading':
      return { text: 'trade request sent', here: true };
    default:
      return { text: t.state, here: false };
  }
}

/** Buyers with you right now: incoming trades in your area or at the trade window. */
export function buyersHere(
  trades: readonly Pick<Trade, 'direction' | 'state' | 'player'>[],
): number {
  const players = new Set(
    trades
      .filter((t) => t.direction === 'incoming' && (t.state === 'in-area' || t.state === 'trading'))
      .map((t) => t.player),
  );
  return players.size;
}

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

const DONE_BEFORE: Record<TradeDirection, string> = {
  incoming: 'Bought from you',
  outgoing: 'Sold to you',
};

/**
 * What the history says about the trade's player: earlier trades the same way round first, then
 * the other way round, else that this is the first one.
 */
export function playerInsight(
  t: Pick<Trade, 'direction' | 'player'>,
  history: readonly Pick<HistoryEntry, 'direction' | 'player' | 'finishedAt'>[],
  formatDay: (ms: number) => string,
): string {
  const theirs = history.filter((e) => e.player === t.player);
  for (const direction of [
    t.direction,
    t.direction === 'incoming' ? 'outgoing' : 'incoming',
  ] as const) {
    const same = theirs.filter((e) => e.direction === direction);
    if (same.length === 0) continue;
    const last = Math.max(...same.map((e) => e.finishedAt));
    return `${DONE_BEFORE[direction]} ${times(same.length)} before, last on ${formatDay(last)}.`;
  }
  return `First trade with ${t.player}.`;
}
