import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';
import { TRACKER_PERIODS } from './tracker';

// Persisted under `features.dashboard`. Fields added later get their default (no version bump
// needed). The character name is the app setting `characterNames`; an older stored
// `characterName` here is ignored.
const schema = z.object({
  /** Leave hideouts / towns out of "Recent zones". */
  hideHideouts: z.boolean(),
  hideTowns: z.boolean(),
  /** Period the map tracker shows. */
  trackerPeriod: z.enum(TRACKER_PERIODS),
  /** Tab of the activity card. */
  activityTab: z.enum(['runs', 'zones']),
});
export type DashboardSettings = z.infer<typeof schema>;
export type ActivityTab = DashboardSettings['activityTab'];

export const dashboardSettings: FeatureSettingsDefinition<DashboardSettings> = {
  schema,
  defaults: {
    hideHideouts: false,
    hideTowns: false,
    // The numbers row already shows this session, so the tracker starts on the week.
    trackerPeriod: 'week',
    activityTab: 'runs',
  },
  version: 1,
};

export const dashboardSettingsOwner = { id: ID, settings: dashboardSettings };
