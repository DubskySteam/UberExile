import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { migrateAppSettings, needsCharacterNameMigration } from './migrate';

// A real 0.6.0 settings.json, recorded and scrubbed: the trade manager's character name and one
// custom chat command were replaced. Upgrading installs must load it without losing a value.
const disk = JSON.parse(
  readFileSync(new URL('./fixtures/rec-settings-0.6.0.json', import.meta.url), 'utf8'),
);

describe('a real 0.6.0 settings file', () => {
  it('loads every app setting unchanged and adds the shared character name', () => {
    const app = migrateAppSettings(disk.app, disk.features);
    expect(app).toEqual({ ...disk.app, characterName: 'SellerChar1' });
  });

  it('is written back once, after which loading is stable', () => {
    expect(needsCharacterNameMigration(disk.app)).toBe(true);
    const app = migrateAppSettings(disk.app, disk.features);
    expect(needsCharacterNameMigration(app)).toBe(false);
    expect(migrateAppSettings(app, {})).toEqual(app);
  });
});
