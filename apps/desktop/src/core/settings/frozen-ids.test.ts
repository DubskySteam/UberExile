import { describe, expect, it } from 'vitest';
import { NOTICES, NOTICES_FILE } from '@/core/notices';
import { SETTINGS_FILE, SETTINGS_KEYS } from '@/core/storage';
import { FONT_IDS, THEME_IDS } from '@/core/theme';
import { APP_SETTINGS_FRAGMENTS } from './fragments';
import { APP_SETTINGS_VERSION, DEFAULT_APP_SETTINGS } from './schema';

// Existing installs read these names from disk. A failure here means a rename slipped in: keep
// the old name, or add a migration that reads it, before updating the expected values.
describe('frozen settings identifiers', () => {
  it('keeps the settings file, its top-level keys and the app settings version', () => {
    expect(SETTINGS_FILE).toBe('settings.json');
    expect(SETTINGS_KEYS).toEqual({ app: 'app', features: 'features', leagueCache: 'leagueCache' });
    expect(APP_SETTINGS_VERSION).toBe(2);
  });

  it('keeps every app settings key', () => {
    expect(Object.keys(DEFAULT_APP_SETTINGS).sort()).toEqual([
      'characterNames',
      'clientLogPath',
      'diagnostics',
      'font',
      'game',
      'gameExePaths',
      'hotkeys',
      'leagues',
      'lockAspectRatio',
      'overlayHotkey',
      'overlayWidgets',
      'quickStart',
      'restoreClipboard',
      'stashQuadTabs',
      'theme',
      'updateCheckOnStart',
      'version',
    ]);
    expect(Object.keys(DEFAULT_APP_SETTINGS.leagues)).toEqual(['poe1', 'poe2']);
    expect(Object.keys(DEFAULT_APP_SETTINGS.gameExePaths)).toEqual(['poe1', 'poe2']);
    expect(Object.keys(DEFAULT_APP_SETTINGS.characterNames)).toEqual(['poe1', 'poe2']);
    expect(Object.keys(DEFAULT_APP_SETTINGS.diagnostics)).toEqual(['crashReports']);
    expect(Object.keys(DEFAULT_APP_SETTINGS.quickStart)).toEqual(['done']);
  });

  it('keeps the notices file and notice ids', () => {
    expect(NOTICES_FILE).toBe('notices.json');
    expect(Object.keys(NOTICES)).toEqual(['character-names-per-game']);
  });

  it('keeps the theme ids', () => {
    expect(THEME_IDS).toEqual(['ember', 'abyss', 'void', 'blossom', 'verdant', 'crimson']);
  });

  it('keeps the font ids', () => {
    expect(FONT_IDS).toEqual(['segoe', 'atkinson', 'alegreya', 'grenze', 'barlow', 'eczar']);
  });

  it('gives every app settings key to exactly one fragment', () => {
    const keys = APP_SETTINGS_FRAGMENTS.flatMap((f) => Object.keys(f.shape));
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys, 'version'].sort()).toEqual(Object.keys(DEFAULT_APP_SETTINGS).sort());
  });
});
