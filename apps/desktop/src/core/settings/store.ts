import { create } from 'zustand';
import { openSettingsDisk, SETTINGS_KEYS, writeSettingsKey } from '@/core/storage';
import { flushFeatureSettings, loadFeatureSettings } from './feature-store';
import { migrateAppSettings, needsCharacterNameMigration } from './migrate';
import { type AppSettings, DEFAULT_APP_SETTINGS } from './schema';

const KEY = SETTINGS_KEYS.app;

interface SettingsState {
  settings: AppSettings;
  loaded: boolean;
  update(patch: Partial<Omit<AppSettings, 'version'>>): Promise<void>;
}

/** App settings (main window). Read with `useSettings((s) => s.settings.game)`. */
export const useSettings = create<SettingsState>((set, get) => ({
  settings: DEFAULT_APP_SETTINGS,
  loaded: false,
  async update(patch) {
    const next = migrateAppSettings({ ...get().settings, ...patch });
    set({ settings: next });
    await writeSettingsKey(KEY, next);
  },
}));

/** Loads app + feature settings. Main window only, once at startup. */
export async function loadSettings(): Promise<void> {
  const disk = await openSettingsDisk();
  const raw = await disk.get(KEY);
  const features = await disk.get(SETTINGS_KEYS.features);
  const settings = migrateAppSettings(raw, features);
  // Store the carried-over character name now, before a feature drops its own copy.
  if (needsCharacterNameMigration(raw)) await writeSettingsKey(KEY, settings);
  loadFeatureSettings(features);
  useSettings.setState({ settings, loaded: true });
  // Close-to-tray only hides the window, so pending saves still fire; this covers reload/exit.
  window.addEventListener('beforeunload', () => void flushFeatureSettings());
}
