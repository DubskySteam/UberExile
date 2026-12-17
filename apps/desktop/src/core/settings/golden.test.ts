import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTER_NAMES_NOTICE } from '@/core/notices';
import {
  migrateAppSettings,
  migrateStoredAppSettings,
  needsCharacterNameMigration,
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
      // Settings added since that release take their defaults.
      font: 'segoe',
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
      font: 'segoe',
    });
    expect(notices).toEqual([CHARACTER_NAMES_NOTICE]);
    expect(migrateStoredAppSettings(settings, {})).toEqual({ settings, notices: [] });
  });
});
