// Trade whisper parsing and the trade lifecycle (pure).
export {
  buildTradeCommand,
  fillTemplate,
  inputAfterSend,
  TRADE_ACTIONS,
  type TradeAction,
  type TradeCommandContext,
} from './actions';
export { currencyId, currencyName } from './currency';
export {
  appendHistory,
  type DailyTotal,
  dailyTotals,
  type HistoryEntry,
  localDay,
  MAX_HISTORY,
  pricePaid,
  sanitizeHistory,
  toHistoryEntry,
} from './ledger';
export {
  EMPTY_TRADE_BOOK,
  isOpenTrade,
  MAX_TRADES,
  reduceTrades,
  type Trade,
  type TradeBook,
  type TradeDirection,
  type TradeInput,
  type TradeState,
} from './lifecycle';
export { logEventToTradeInput } from './log-input';
export { parseTradeWhisper } from './parse-whisper';
export {
  type CurrencyAmount,
  type DayTotals,
  recentDays,
  startOfDay,
  type TradeTotals,
  totalsByDay,
  totalsSince,
} from './stats';
export type { Price, StashPosition, TradeRequest } from './types';
