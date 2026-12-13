import { isPlainObject, parseWithDefaults } from './repair';
import { type AppSettings, appSettingsSchema, DEFAULT_APP_SETTINGS } from './schema';

/**
 * Features that kept their own `characterName` before it became one app setting. When both have
 * a name, the trade manager's wins: it decides which whispers are ours.
 */
const CHARACTER_NAME_SOURCES = ['trade-manager', 'dashboard'] as const;

/**
 * The first non-empty `characterName` stored by those features under `features.<id>`, or ''.
 * Trimmed and capped to the app setting's 40 characters, so it can never fail validation and be lost.
 */
export function legacyCharacterName(features: unknown): string {
  if (!isPlainObject(features)) return '';
  for (const id of CHARACTER_NAME_SOURCES) {
    const entry = features[id];
    const value =
      isPlainObject(entry) && isPlainObject(entry.value) ? entry.value.characterName : '';
    if (typeof value === 'string' && value.trim() !== '') return value.trim().slice(0, 40);
  }
  return '';
}

/**
 * True when stored app settings predate the shared `characterName` and need writing back once.
 * False for a fresh install (nothing stored), which has no old name to carry over.
 */
export function needsCharacterNameMigration(raw: unknown): boolean {
  return isPlainObject(raw) && !('characterName' in raw);
}

export interface MigratedAppSettings {
  settings: AppSettings;
  /** Notice ids (`core/notices`) a step wants shown once: it changed or dropped stored data. */
  notices: string[];
}

/**
 * Turns whatever is on disk into valid current settings. Never throws: unknown/corrupt data
 * falls back to defaults field by field. `features` is the stored `features` object, read only to
 * carry the character name over from the feature settings that used to hold it.
 * Add `if (version === N) {...}` steps when bumping the version; a step that changes what the
 * player set returns a notice id.
 */
export function migrateStoredAppSettings(raw: unknown, features?: unknown): MigratedAppSettings {
  const data = isPlainObject(raw) ? raw : {};
  const withName = needsCharacterNameMigration(raw)
    ? { ...data, characterName: legacyCharacterName(features) }
    : data;
  const settings = parseWithDefaults(appSettingsSchema, DEFAULT_APP_SETTINGS, {
    ...withName,
    version: DEFAULT_APP_SETTINGS.version,
  });
  return { settings, notices: [] };
}

/** `migrateStoredAppSettings` without the notices: for values that never left this session. */
export function migrateAppSettings(raw: unknown, features?: unknown): AppSettings {
  return migrateStoredAppSettings(raw, features).settings;
}
