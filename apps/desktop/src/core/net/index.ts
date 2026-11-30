// Overlay-safe: the synced rate-limit status (names, types, pure helpers). Everything that
// makes requests or opens pages is main-window only, in `@/core/net/main`.
export {
  countdownText,
  indicatorText,
  LEVEL_TEXT,
  laneWaitText,
  NINJA_LANES,
  periodText,
  TRADE_LANES,
  waitingText,
  windowsText,
} from './status-format';
export {
  HTTP_STATUS_STORE,
  type HttpLaneView,
  type HttpLevel,
  type HttpStatusState,
  INITIAL_HTTP_STATUS,
  NEAR_LIMIT,
  refreshDelayMs,
  toHttpStatus,
} from './status-state';
