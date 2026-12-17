import { describe, expect, it } from 'vitest';
import { CHARACTER_NAMES_NOTICE } from '@/core/notices';
import {
  legacyCharacterName,
  migrateAppSettings,
  migrateStoredAppSettings,
  needsCharacterNameMigration,
  OLDER_INSTALL_HOTKEYS,
} from './migrate';
import { DEFAULT_APP_SETTINGS } from './schema';

describe('migrateAppSettings', () => {
  it('returns defaults for empty or garbage input', () => {
    expect(migrateAppSettings(undefined)).toEqual(DEFAULT_APP_SETTINGS);
    expect(migrateAppSettings('nope')).toEqual(DEFAULT_APP_SETTINGS);
  });

  it('keeps valid fields and resets invalid ones', () => {
    const out = migrateAppSettings({ game: 'poe2', clientLogPath: 42, overlayHotkey: 'F9' });
    expect(out).toEqual({
      ...DEFAULT_APP_SETTINGS,
      game: 'poe2',
      overlayHotkey: 'F9',
      clientLogPath: null,
      // Stored settings without the key come from an older version: no quick start, old keys.
      quickStart: { done: true },
      hotkeys: OLDER_INSTALL_HOTKEYS,
    });
  });

  it('fills fields added later (restoreClipboard) without a version bump', () => {
    const v1 = { version: 1, game: 'poe1', clientLogPath: null, overlayHotkey: 'F9' };
    expect(migrateAppSettings(v1).restoreClipboard).toBe(true);
    expect(migrateAppSettings({ ...v1, restoreClipboard: false }).restoreClipboard).toBe(false);
  });

  it('loads files that still hold the removed httpContact field and drops it', () => {
    const old = { version: 1, game: 'poe2', clientLogPath: null, httpContact: 'me@example.com' };
    const out = migrateAppSettings(old);
    expect(out.game).toBe('poe2');
    expect(out).not.toHaveProperty('httpContact');
  });

  it('defaults overlayWidgets and resets invalid prefs', () => {
    const v1 = { version: 1, game: 'poe1', clientLogPath: null, overlayHotkey: 'F9' };
    expect(migrateAppSettings(v1).overlayWidgets).toEqual({});
    const ok = { 'trade-manager.panel': { enabled: false, x: 0.5 } };
    expect(migrateAppSettings({ ...v1, overlayWidgets: ok }).overlayWidgets).toEqual(ok);
    const bad = { 'trade-manager.panel': { x: 7 } };
    expect(migrateAppSettings({ ...v1, overlayWidgets: bad }).overlayWidgets).toEqual({});
  });

  it('defaults hotkeys and keeps null (= unbound) overrides', () => {
    const v1 = { version: 1, game: 'poe1', clientLogPath: null, overlayHotkey: 'F9' };
    expect(migrateAppSettings(v1).hotkeys).toEqual(OLDER_INSTALL_HOTKEYS);
    const ok = { 'trade-manager.invite': 'F2', 'app.toggle-overlay': null };
    expect(migrateAppSettings({ ...v1, hotkeys: ok }).hotkeys).toEqual({
      ...OLDER_INSTALL_HOTKEYS,
      ...ok,
    });
    expect(migrateAppSettings({ ...v1, hotkeys: { a: 3 } }).hotkeys).toEqual({});
  });

  it('defaults leagues to auto and keeps per-game choices', () => {
    const v1 = { version: 1, game: 'poe1', clientLogPath: null, overlayHotkey: 'F9' };
    expect(migrateAppSettings(v1).leagues).toEqual({ poe1: null, poe2: null });
    const ok = { poe1: 'Hardcore', poe2: null };
    expect(migrateAppSettings({ ...v1, leagues: ok }).leagues).toEqual(ok);
    expect(migrateAppSettings({ ...v1, leagues: { poe1: '' } }).leagues).toEqual({
      poe1: null,
      poe2: null,
    });
  });
});

describe('characterNames', () => {
  const v0 = { version: 1, game: 'poe1', clientLogPath: null, overlayHotkey: 'F9' };
  const feature = (name: unknown) => ({ version: 1, value: { characterName: name, sound: true } });
  const names = (raw: unknown, features?: unknown) =>
    migrateAppSettings(raw, features).characterNames;
  const both = (name: string) => ({ poe1: name, poe2: name });

  it('carries a 0.6 feature name over, the trade manager first, then the dashboard', () => {
    const two = { dashboard: feature('DashName'), 'trade-manager': feature('TradeName') };
    expect(names(v0, two)).toEqual(both('TradeName'));
    const onlyDashboard = { dashboard: feature('DashName'), 'trade-manager': feature('') };
    expect(names(v0, onlyDashboard)).toEqual(both('DashName'));
  });

  it('copies the single app name to both games and asks for a notice', () => {
    const features = { dashboard: feature('DashName') };
    const out = migrateStoredAppSettings({ ...v0, characterName: 'Mine' }, features);
    expect(out.settings.characterNames).toEqual(both('Mine'));
    expect(out.settings).not.toHaveProperty('characterName');
    expect(out.notices).toEqual([CHARACTER_NAMES_NOTICE]);
  });

  it('shows no notice when no name was set', () => {
    const features = { dashboard: feature('DashName') };
    const out = migrateStoredAppSettings({ ...v0, characterName: '' }, features);
    expect(out.settings.characterNames).toEqual(both(''));
    expect(out.notices).toEqual([]);
    expect(migrateStoredAppSettings(undefined).notices).toEqual([]);
  });

  it('ignores missing or malformed names', () => {
    expect(legacyCharacterName(undefined)).toBe('');
    expect(legacyCharacterName({ dashboard: { value: 'x' } })).toBe('');
    expect(legacyCharacterName({ dashboard: feature(42) })).toBe('');
    expect(names(v0)).toEqual(both(''));
    expect(migrateStoredAppSettings({ ...v0, characterName: 42 }).notices).toEqual([]);
    const bad = { ...v0, characterNames: { poe1: 7 } };
    expect(names(bad)).toEqual(both(''));
  });

  it('trims and caps a carried-over name so it stays valid', () => {
    const long = `  ${'x'.repeat(41)}  `;
    expect(legacyCharacterName({ dashboard: feature(long) })).toBe('x'.repeat(40));
    expect(names(v0, { dashboard: feature(long) })).toEqual(both('x'.repeat(40)));
    expect(names({ ...v0, characterName: long })).toEqual(both('x'.repeat(40)));
  });

  it('keeps per-game names as they are, without a notice', () => {
    const current = { ...v0, version: 2, characterNames: { poe1: 'One', poe2: 'Two' } };
    const out = migrateStoredAppSettings(current);
    expect(out.settings.characterNames).toEqual({ poe1: 'One', poe2: 'Two' });
    expect(out.notices).toEqual([]);
  });

  it('marks only stored settings without per-game names for writing back', () => {
    expect(needsCharacterNameMigration(undefined)).toBe(false);
    expect(needsCharacterNameMigration(v0)).toBe(true);
    expect(needsCharacterNameMigration({ ...v0, characterName: '' })).toBe(true);
    expect(needsCharacterNameMigration({ ...v0, characterNames: both('') })).toBe(false);
  });
});

describe('hotkeys changed for new installs only', () => {
  it('keeps an updating player on the old price check keys unless they set their own', () => {
    const older = { game: 'poe1', hotkeys: { 'item-inspector.price-check': 'F3' } };
    expect(migrateAppSettings(older).hotkeys).toEqual({
      'item-inspector.price-check': 'F3',
      'item-inspector.price-check-minimal': null,
    });
  });

  it('gives a new install the new defaults (no overrides)', () => {
    expect(migrateAppSettings(undefined).hotkeys).toEqual({});
    const fresh = migrateAppSettings(undefined);
    expect(migrateAppSettings(fresh).hotkeys).toEqual({});
  });
});
