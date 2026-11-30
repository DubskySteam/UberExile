import { z } from 'zod';
import { gameSettings, inputSettings, overlaySettings, shellSettings } from './fragments';

// App-level settings, stored under `app` in settings.json. Feature settings: FeatureDefinition.settings,
// stored under `features.<id>`. The fields come from the fragments in ./fragments.ts.
// Changing the shape: keep old data loadable (see ./migrate.ts). Additive fields need no bump.

export const APP_SETTINGS_VERSION = 1;

export const appSettingsSchema = z.object({
  version: z.literal(APP_SETTINGS_VERSION),
  ...gameSettings.shape,
  ...overlaySettings.shape,
  ...inputSettings.shape,
  ...shellSettings.shape,
});

export type AppSettings = z.infer<typeof appSettingsSchema>;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  version: APP_SETTINGS_VERSION,
  ...gameSettings.defaults,
  ...overlaySettings.defaults,
  ...inputSettings.defaults,
  ...shellSettings.defaults,
};
