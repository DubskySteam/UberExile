import { load, type Store } from '@tauri-apps/plugin-store';

// settings.json (plugin-store). Top-level keys (frozen): `app` (AppSettings), `features`
// (per-feature entries) and `leagueCache`.
export const SETTINGS_FILE = 'settings.json';

/** Top-level keys of settings.json. Frozen: existing installs read and write them. */
export const SETTINGS_KEYS = {
  app: 'app',
  features: 'features',
  leagueCache: 'leagueCache',
} as const;

let disk: Store | null = null;

export async function openSettingsDisk(): Promise<Store> {
  disk ??= await load(SETTINGS_FILE, { defaults: {}, autoSave: false });
  return disk;
}

/** Writes one top-level key and saves. No-op before `openSettingsDisk()` (tests, overlay). */
export async function writeSettingsKey(key: string, value: unknown): Promise<void> {
  if (!disk) return;
  await disk.set(key, value);
  await disk.save();
}

/** Reads one top-level key. undefined before `openSettingsDisk()` (tests, overlay). */
export async function readSettingsKey(key: string): Promise<unknown> {
  return disk ? await disk.get(key) : undefined;
}
