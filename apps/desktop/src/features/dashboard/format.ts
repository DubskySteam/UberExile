// Display helpers for the dashboard.
import type { GameId } from '@uberexile/domain';
import type { AreaKind, ZoneVisit } from '@uberexile/domain/session';
import { formatClock } from '@/shared/lib/time';

/** What a map run is called: PoE 2 players run waystones. Overlay-safe. */
export interface MapNoun {
  one: string;
  many: string;
  /** Title of the run list. */
  runs: string;
}

export const MAP_NOUN: Record<GameId, MapNoun> = {
  poe1: { one: 'map', many: 'maps', runs: 'Map runs' },
  poe2: { one: 'waystone', many: 'waystones', runs: 'Waystones' },
};

/** `12.3` / `4` / `–`. */
export function formatRate(perHour: number | null): string {
  if (perHour === null) return '–';
  return perHour >= 10 ? perHour.toFixed(0) : perHour.toFixed(1);
}

/** Signed clock difference: `+0:15`, `−1:18` (a true minus), `0:00` when even. */
export function formatDelta(ms: number): string {
  const sign = ms >= 1000 ? '+' : ms <= -1000 ? '−' : '';
  return `${sign}${formatClock(Math.abs(ms))}`;
}

/** "Maps", "Waystones". */
export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const AREA_KIND_LABEL: Record<AreaKind, string | null> = {
  town: 'town',
  hideout: 'hideout',
  map: 'map',
  other: null,
};

/** Zones listed under "Recent zones". */
export const SHOWN_RECENT_ZONES = 10;

/** Newest-first visits without the hidden kinds, at most `limit`. */
export function visibleZones(
  zones: readonly ZoneVisit[],
  hidden: { hideouts: boolean; towns: boolean },
  limit = SHOWN_RECENT_ZONES,
): ZoneVisit[] {
  return zones
    .filter(
      (z) => !(hidden.hideouts && z.kind === 'hideout') && !(hidden.towns && z.kind === 'town'),
    )
    .slice(0, limit);
}
