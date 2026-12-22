import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.campaign-splits`: the page's view, the past run picked there and the
// overlay widget's shape.
// Every field has a `.catch`, so one bad value never resets the other. Enum values: append only.

const schema = z.object({
  view: z.enum(['run', 'past']).catch('run'),
  /** Start of the run picked on Past runs (epoch ms); null shows the newest. */
  pastRun: z.number().nullable().catch(null),
  /** The overlay widget: one card with the last acts, or one line. */
  widgetLayout: z.enum(['stacked', 'across']).catch('stacked'),
});

export type SplitsSettings = z.infer<typeof schema>;
export type SplitsView = SplitsSettings['view'];
export type WidgetLayout = SplitsSettings['widgetLayout'];

export const splitsSettings: FeatureSettingsDefinition<SplitsSettings> = {
  schema,
  defaults: schema.parse({}),
  version: 1,
};

export const splitsSettingsOwner = { id: ID, settings: splitsSettings };
