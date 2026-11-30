import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { writeSettingsKey } from '@/core/storage';
import {
  flushFeatureSettings,
  getFeatureSettings,
  loadFeatureSettings,
  resetFeatureSettingsForTests,
  subscribeFeatureSettings,
  updateFeatureSettings,
} from './feature-store';

vi.mock('@/core/storage', () => ({
  SETTINGS_KEYS: { features: 'features' },
  writeSettingsKey: vi.fn(async () => {}),
}));

// A feature adding settings only declares them on its definition; core needs no changes.
const trades = {
  id: 'trade-manager',
  settings: {
    schema: z.object({ sound: z.boolean(), volume: z.number().min(0).max(1) }),
    defaults: { sound: true, volume: 0.5 },
    version: 1,
  },
};

describe('feature settings store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(writeSettingsKey).mockClear();
    resetFeatureSettingsForTests();
  });
  afterEach(() => vi.useRealTimers());

  it('loads disk entries and resolves them per feature', () => {
    loadFeatureSettings({ 'trade-manager': { version: 1, value: { sound: false } } });
    expect(getFeatureSettings(trades)).toEqual({ sound: false, volume: 0.5 });
    resetFeatureSettingsForTests();
    loadFeatureSettings('garbage');
    expect(getFeatureSettings(trades)).toEqual(trades.settings.defaults);
  });

  it('keeps updates made before the load over disk data', () => {
    updateFeatureSettings(trades, { volume: 0.9 });
    loadFeatureSettings({ 'trade-manager': { version: 1, value: { volume: 0.1 } } });
    expect(getFeatureSettings(trades).volume).toBe(0.9);
  });

  it('updates in memory at once, validates, and saves debounced in one write', async () => {
    loadFeatureSettings({ other: { version: 4, value: 'kept' } });
    updateFeatureSettings(trades, { volume: 0.2 });
    const next = updateFeatureSettings(trades, { volume: 7, sound: false });
    expect(next).toEqual({ sound: false, volume: 0.5 });
    expect(getFeatureSettings(trades)).toEqual(next);
    expect(writeSettingsKey).not.toHaveBeenCalled();

    await vi.runAllTimersAsync();
    expect(writeSettingsKey).toHaveBeenCalledTimes(1);
    expect(writeSettingsKey).toHaveBeenCalledWith('features', {
      other: { version: 4, value: 'kept' },
      'trade-manager': { version: 1, value: next },
    });
  });

  it('flush writes pending changes immediately, once, and is a no-op when clean', async () => {
    updateFeatureSettings(trades, (s) => ({ ...s, sound: false }));
    await flushFeatureSettings();
    await vi.runAllTimersAsync();
    await flushFeatureSettings();
    expect(writeSettingsKey).toHaveBeenCalledTimes(1);
  });

  it('notifies subscribers of their feature only', () => {
    loadFeatureSettings({});
    const seen = vi.fn();
    const off = subscribeFeatureSettings(trades, seen);
    updateFeatureSettings({ ...trades, id: 'other' }, { sound: false });
    updateFeatureSettings(trades, { volume: 1 });
    off();
    updateFeatureSettings(trades, { volume: 0 });
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenCalledWith({ sound: true, volume: 1 });
  });
});
