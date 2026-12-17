import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTER_NAMES_NOTICE } from '@/core/notices';
import {
  migrateAppSettings,
  migrateStoredAppSettings,
  needsCharacterNameMigration,
  OLDER_INSTALL_HOTKEYS,
} from './migrate';

// Real settings.json files, recorded and scrubbed: character names, one custom chat command and
// the install paths were replaced. Upgrading installs must load them without losing a value.
const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

describe('a real 0.6.0 settings file', () => {
  const disk = read('rec-settings-0.6.0.json');

  it('loads every app setting unchanged and gives the trade manager name to both games', () => {
    const { settings, notices } = migrateStoredAppSettings(disk.app, disk.features);
    expect(settings).toEqual({
      ...disk.app,
      version: 2,
      characterNames: { poe1: 'SellerChar1', poe2: 'SellerChar1' },
      // The price check keys of that release, under the bindings the player set.
      hotkeys: { ...OLDER_INSTALL_HOTKEYS, ...disk.app.hotkeys },
      // Settings added since that release take their defaults; crash reports stay off.
      font: 'segoe',
      diagnostics: { crashReports: false },
      quickStart: { done: true },
    });
    expect(notices).toEqual([CHARACTER_NAMES_NOTICE]);
  });

  it('is written back once, after which loading is stable', () => {
    expect(needsCharacterNameMigration(disk.app)).toBe(true);
    const app = migrateAppSettings(disk.app, disk.features);
    expect(needsCharacterNameMigration(app)).toBe(false);
    expect(migrateStoredAppSettings(app, {})).toEqual({ settings: app, notices: [] });
  });
});

describe('a real 0.9.2 settings file (version 1)', () => {
  const disk = read('rec-settings-0.9.2.json');

  it('loads every other app setting unchanged and copies the one name to both games', () => {
    const { settings, notices } = migrateStoredAppSettings(disk.app, disk.features);
    const { characterName: _, ...rest } = disk.app;
    expect(settings).toEqual({
      ...rest,
      version: 2,
      characterNames: { poe1: 'MyChar', poe2: 'MyChar' },
      // Both price check keys were set by the player, so the old defaults add nothing.
      font: 'segoe',
      diagnostics: { crashReports: false },
      quickStart: { done: true },
    });
    expect(notices).toEqual([CHARACTER_NAMES_NOTICE]);
    expect(migrateStoredAppSettings(settings, {})).toEqual({ settings, notices: [] });
  });
});

describe('crash reports setting', () => {
  const disk = read('rec-settings-0.9.2.json');

  it('is off for everyone updating, and a corrupt value falls back to off', () => {
    expect(migrateAppSettings(disk.app, disk.features).diagnostics).toEqual({
      crashReports: false,
    });
    const corrupt = { ...disk.app, diagnostics: { crashReports: 'yes' } };
    expect(migrateAppSettings(corrupt, disk.features).diagnostics).toEqual({
      crashReports: false,
    });
  });

  it('keeps it on once the player turned it on', () => {
    const on = {
      ...migrateAppSettings(disk.app, disk.features),
      diagnostics: { crashReports: true },
    };
    expect(migrateStoredAppSettings(on, {}).settings.diagnostics).toEqual({ crashReports: true });
  });
});

describe('quick start', () => {
  it('runs on a new install and is skipped for anyone updating', () => {
    expect(migrateAppSettings(undefined).quickStart).toEqual({ done: false });
    for (const name of ['rec-settings-0.6.0.json', 'rec-settings-0.9.2.json']) {
      const disk = read(name);
      expect(migrateAppSettings(disk.app, disk.features).quickStart).toEqual({ done: true });
    }
  });

  it('keeps an unfinished quick start unfinished once the new version stored it', () => {
    const fresh = migrateAppSettings(undefined);
    expect(migrateAppSettings({ ...fresh, theme: 'abyss' }).quickStart).toEqual({ done: false });
    expect(migrateAppSettings({ ...fresh, quickStart: { done: true } }).quickStart).toEqual({
      done: true,
    });
  });
});
