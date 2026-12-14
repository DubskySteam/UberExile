// The price a rail row shows: the same headline as the detail header, so the two never disagree.
import { cheapestLabel, formatChaos } from '../format';
import type { InspectedItem } from '../recent-items';

export interface RailPrice {
  text: string;
  /** A price (chaos coloured) or a state line (muted). */
  priced: boolean;
}

export function railPrice(
  entry: Pick<InspectedItem, 'status' | 'quote' | 'trade' | 'savedMinChaos'>,
): RailPrice {
  if (entry.quote) return { text: `${formatChaos(entry.quote.chaos)} c`, priced: true };
  // Rares: the cheapest listing, in its own currency when there is no chaos rate for it
  // (e.g. exalted listings), like the header. A running search keeps the last result.
  if (entry.trade && entry.status !== 'inspected') {
    const cheapest = cheapestLabel(entry.trade);
    if (cheapest !== '–') return { text: `from ${cheapest}`, priced: true };
  }
  if (entry.savedMinChaos !== undefined)
    return { text: `from ${formatChaos(entry.savedMinChaos)} c`, priced: true };
  if (entry.status === 'loading') return { text: '…', priced: false };
  return { text: entry.status === 'inspected' ? 'not priced' : 'no price', priced: false };
}
