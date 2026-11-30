import { describe, expect, it } from 'vitest';
import { legacyCharacterName, migrateAppSettings, needsCharacterNameMigration } from './migrate';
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
    expect(migrateAppSettings(v1).hotkeys).toEqual({});
    const ok = { 'trade-manager.invite': 'F2', 'app.toggle-overlay': null };
    expect(migrateAppSettings({ ...v1, hotkeys: ok }).hotkeys).toEqual(ok);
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

describe('characterName', () => {
  const v1 = { version: 1, game: 'poe1', clientLogPath: null, overlayHotkey: 'F9' };
  const feature = (name: unknown) => ({ version: 1, value: { characterName: name, sound: true } });

  it('carries the name over from the trade manager first, then the dashboard', () => {
    const both = { dashboard: feature('DashName'), 'trade-manager': feature('TradeName') };
    expect(migrateAppSettings(v1, both).characterName).toBe('TradeName');
    const onlyDashboard = { dashboard: feature('DashName'), 'trade-manager': feature('') };
    expect(migrateAppSettings(v1, onlyDashboard).characterName).toBe('DashName');
  });

  it('keeps a stored app value, even an empty one, over the feature values', () => {
    const features = { dashboard: feature('DashName') };
    expect(migrateAppSettings({ ...v1, characterName: 'Mine' }, features).characterName).toBe(
      'Mine',
    );
    expect(migrateAppSettings({ ...v1, characterName: '' }, features).characterName).toBe('');
  });

  it('ignores missing or malformed feature entries', () => {
    expect(legacyCharacterName(undefined)).toBe('');
    expect(legacyCharacterName({ dashboard: { value: 'x' } })).toBe('');
    expect(legacyCharacterName({ dashboard: feature(42) })).toBe('');
    expect(migrateAppSettings(v1).characterName).toBe('');
  });

  it('trims and caps a carried-over name so it stays valid', () => {
    const long = `  ${'x'.repeat(41)}  `;
    expect(legacyCharacterName({ dashboard: feature(long) })).toBe('x'.repeat(40));
    expect(migrateAppSettings(v1, { dashboard: feature(long) }).characterName).toBe('x'.repeat(40));
  });

  it('does not mark a fresh install for writing back', () => {
    expect(needsCharacterNameMigration(undefined)).toBe(false);
    expect(needsCharacterNameMigration(v1)).toBe(true);
    expect(needsCharacterNameMigration({ ...v1, characterName: '' })).toBe(false);
  });
});
