// Display helpers for the dashboard.
import type { AreaKind, ZoneVisit } from '@uberexile/domain/session';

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
