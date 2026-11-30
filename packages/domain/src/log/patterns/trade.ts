import type { LogPattern } from '../types';

// ": Trade accepted." / ": Trade cancelled."
export const tradeWindowPattern: LogPattern = {
  id: 'trade-window',
  games: ['poe1', 'poe2'],
  match(message) {
    if (message === ': Trade accepted.') return { type: 'trade.accepted' };
    if (message === ': Trade cancelled.') return { type: 'trade.cancelled' };
    return null;
  },
};
