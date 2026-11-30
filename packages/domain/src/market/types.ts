import type { GameId } from '../game';

// What a price lookup returns, whichever source it came from.

export type PriceSource = 'poe.ninja' | 'trade';

export interface PriceQuote {
  game: GameId;
  league: string;
  chaos: number;
  divine: number | null;
  /** Listing count / confidence signal, when the source provides one. */
  listings: number | null;
  source: PriceSource;
  /** ISO timestamp of the data snapshot. */
  updatedAt: string;
}

export interface PricePoint {
  /** ISO date (day resolution). */
  date: string;
  chaos: number;
}
