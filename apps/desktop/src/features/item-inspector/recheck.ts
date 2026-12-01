// Re-check result: a pin is a bookmark with its last price, so a re-check that finds no
// price (no match, poe.ninja down) keeps the last one and says why instead of wiping it.
import type { InspectedItem } from './recent-items';
import type { PopupContent } from './state';

export function keepLastPrice(
  entry: InspectedItem,
  result: PopupContent,
): PopupContent & { pricedAt?: number } {
  if (result.status === 'priced' || !entry.quote) return result;
  const why = result.message ? `: ${result.message}` : '';
  return {
    ...result,
    status: 'priced',
    quote: entry.quote,
    league: entry.league,
    message: `Re-check found no price${why}. Showing the last one.`,
    // The shown price is still the old one, so "checked … ago" must not reset.
    pricedAt: entry.pricedAt ?? entry.at,
  };
}
