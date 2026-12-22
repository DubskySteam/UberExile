import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.campaign-splits`: the page's view and the past run picked there.
// Every field has a `.catch`, so one bad value never resets the other. Enum values: append only.

const schema = z.object({
  view: z.enum(['run', 'past']).catch('run'),
  /** Start of the run picked on Past runs (epoch ms); null shows the newest. */
  pastRun: z.number().nullable().catch(null),
});

export type SplitsSettings = z.infer<typeof schema>;
export type SplitsView = SplitsSettings['view'];

export const splitsSettings: FeatureSettingsDefinition<SplitsSettings> = {
  schema,
  defaults: schema.parse({}),
  version: 1,
};

export const splitsSettingsOwner = { id: ID, settings: splitsSettings };
