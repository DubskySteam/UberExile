import { create } from 'zustand';
import { queueNotices } from '@/core/notices';
import { openSettingsDisk, SETTINGS_KEYS, writeSettingsKey } from '@/core/storage';
import { flushFeatureSettings, loadFeatureSettings } from './feature-store';
import {
  migrateAppSettings,
  migrateStoredAppSettings,
  needsCharacterNameMigration,
} from './migrate';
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

export interface SettleDeps {
  queueNotices(ids: readonly string[]): Promise<void>;
  write(settings: AppSettings): Promise<void>;
}

/**
 * Migrates the stored app settings. When a step changed stored data, its notices are queued
 * first and the result is written back after: a crash in between repeats the notice, never loses it.
 */
export async function settleStoredSettings(
  raw: unknown,
  features: unknown,
  deps: SettleDeps,
): Promise<AppSettings> {
  const { settings, notices } = migrateStoredAppSettings(raw, features);
  await deps.queueNotices(notices);
  // Store the carried-over character name now, before a feature drops its own copy.
  if (needsCharacterNameMigration(raw) || notices.length > 0) await deps.write(settings);
  return settings;
}

/** Loads app + feature settings. Main window only, once at startup, after the notices loaded. */
export async function loadSettings(): Promise<void> {
  const disk = await openSettingsDisk();
  const raw = await disk.get(KEY);
  const features = await disk.get(SETTINGS_KEYS.features);
  const settings = await settleStoredSettings(raw, features, {
    queueNotices,
    write: (s) => writeSettingsKey(KEY, s),
  });
  loadFeatureSettings(features);
  useSettings.setState({ settings, loaded: true });
  // Close-to-tray only hides the window, so pending saves still fire; this covers reload/exit.
  window.addEventListener('beforeunload', () => void flushFeatureSettings());
}
