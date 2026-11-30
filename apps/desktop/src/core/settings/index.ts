// Main window only (settings are read and written through core/storage).
export type { SettingsPatch, StoredFeatureSettings } from './feature-resolve';
export { type FeatureSettingsDefinition, resolveFeatureSettings } from './feature-resolve';
export {
  type FeatureSettingsOwner,
  flushFeatureSettings,
  getFeatureSettings,
  subscribeFeatureSettings,
  updateFeatureSettings,
  useFeatureSettings,
} from './feature-store';
export {
  APP_SETTINGS_FRAGMENTS,
  overlayWidgetPrefsSchema,
  type SettingsFragment,
} from './fragments';
export { legacyCharacterName, migrateAppSettings } from './migrate';
export {
  APP_SETTINGS_VERSION,
  type AppSettings,
  appSettingsSchema,
  DEFAULT_APP_SETTINGS,
} from './schema';
export { loadSettings, useSettings } from './store';
