// HTTP plumbing shared by every API client: the injected fetch, GGG-style rate limiting,
// the request log, plus game-server latency stats.
export type { FetchLike, FetchLikeResponse } from './fetch-like';
export { laneLabel } from './lane-labels';
export {
  type LatencySample,
  type LatencyStats,
  type LatencyVerdict,
  latencyStats,
  latencyVerdict,
  SPIKE_FACTOR,
} from './latency';
export {
  type Clock,
  createLimitedFetch,
  DEFAULT_MAX_WAIT_MS,
  DEFAULT_WINDOWS,
  type LaneStatus,
  type LimitedFetch,
  type LimitedFetchOptions,
  RateLimitedError,
  routeKey,
} from './limited-fetch';
export {
  type HeaderGetter,
  type LimiterStatus,
  parseRateLimitHeaders,
  parseRetryAfter,
  RateLimiter,
  type RateLimitInfo,
  type RateLimitRule,
  type RateLimitWindow,
  type RateLimitWindowState,
  type WindowUsage,
} from './rate-limit';
export {
  pushRequest,
  REQUEST_LOG_MAX,
  type RequestKind,
  type RequestRecord,
  requestKind,
  requestTarget,
  type TimelineBar,
  type TimelineRow,
  timelineRows,
} from './request-log';
