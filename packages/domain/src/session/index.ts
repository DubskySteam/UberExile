// Play-session tracking from Client.txt events.
export { type AreaKind, areaKind } from './areas';
export {
  changedMapRuns,
  type DayCount,
  EMPTY_MAP_HISTORY,
  HISTORY_MAX_AGE_MS,
  type HistoryFilter,
  type MapHistory,
  type MapHistoryRun,
  type MapStats,
  mapStats,
  mapsPerDay,
  type PlaySpan,
  pruneHistory,
  SPAN_GAP_MS,
  sanitizeMapHistory,
  touchSpan,
  upsertRun,
} from './map-runs';
export { fastestRun, type MapCount, mostRunMaps } from './run-stats';
export {
  averageMapMs,
  createSession,
  currentMapRun,
  MAX_MAP_RUNS,
  MAX_RECENT_ZONES,
  type MapRun,
  mapsPerHour,
  reduceSession,
  type SessionCharacter,
  type SessionOptions,
  type SessionState,
  type ZoneVisit,
} from './session';
