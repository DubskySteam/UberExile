import { CHARACTER_NAMES_NOTICE } from '@/core/notices';
import { isPlainObject, parseWithDefaults } from './repair';
import { type AppSettings, appSettingsSchema, DEFAULT_APP_SETTINGS } from './schema';

/**
 * Features that kept their own `characterName` before it became an app setting. When both have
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
 * True when stored app settings predate per-game character names and need writing back once.
 * False for a fresh install (nothing stored), which has no old name to carry over.
 */
export function needsCharacterNameMigration(raw: unknown): boolean {
  return isPlainObject(raw) && !('characterNames' in raw);
}

/**
 * The one name stored before names were per game: the old app key `characterName` (versions 1),
 * else a feature's own copy (0.6). Trimmed and capped like the setting; '' = none.
 */
function singleCharacterName(raw: Record<string, unknown>, features: unknown): string {
  if (!('characterName' in raw)) return legacyCharacterName(features);
  const name = raw.characterName;
  return typeof name === 'string' ? name.trim().slice(0, 40) : '';
}

export interface MigratedAppSettings {
  settings: AppSettings;
  /** Notice ids (`core/notices`) a step wants shown once: it changed or dropped stored data. */
  notices: string[];
}

/**
 * Hotkey defaults that changed for new installs only: settings from an older version keep the keys
 * the player is used to. Keyed by hotkey action id (frozen); null = unbound.
 */
export const OLDER_INSTALL_HOTKEYS: Readonly<Record<string, string | null>> = {
  'item-inspector.price-check': 'CommandOrControl+Shift+D',
  'item-inspector.price-check-minimal': null,
};

/**
 * Turns whatever is on disk into valid current settings. Never throws: unknown/corrupt data
 * falls back to defaults field by field. `features` is the stored `features` object, read only to
 * carry the character name over from the feature settings that used to hold it.
 * A step that changes what the player set returns a notice id; add steps when bumping the version.
 */
export function migrateStoredAppSettings(raw: unknown, features?: unknown): MigratedAppSettings {
  const data = isPlainObject(raw) ? raw : {};
  const notices: string[] = [];
  let migrated: Record<string, unknown> = data;
  // Version 2: one character name per game. The app can't tell which game the old single name
  // was meant for (the selected game follows the running one), so both get it.
  // Going back to an older build drops `characterNames` (it doesn't know the key), so names set
  // per game don't survive a downgrade and later upgrade; there is nothing left to carry over.
  if (needsCharacterNameMigration(raw)) {
    const name = singleCharacterName(data, features);
    const { characterName: _, ...rest } = data;
    migrated = { ...rest, characterNames: { poe1: name, poe2: name } };
    if (name !== '') notices.push(CHARACTER_NAMES_NOTICE);
  }
  // Settings stored by a version without the quick start mean the player has used the app
  // already: no quick start, and the hotkeys they know (their own bindings still win).
  if (isPlainObject(raw) && !('quickStart' in raw)) {
    const hotkeys = isPlainObject(migrated.hotkeys) ? migrated.hotkeys : {};
    migrated = {
      ...migrated,
      quickStart: { done: true },
      hotkeys: { ...OLDER_INSTALL_HOTKEYS, ...hotkeys },
    };
  }
  const settings = parseWithDefaults(appSettingsSchema, DEFAULT_APP_SETTINGS, {
    ...migrated,
    version: DEFAULT_APP_SETTINGS.version,
  });
  return { settings, notices };
}

/** `migrateStoredAppSettings` without the notices: for values that never left this session. */
export function migrateAppSettings(raw: unknown, features?: unknown): AppSettings {
  return migrateStoredAppSettings(raw, features).settings;
}
