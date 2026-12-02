import { describe, expect, it } from 'vitest';
import { resolveFeatureSettings } from '@/core/settings';
import { DEFAULT_TRADE_SETTINGS, tradeSettings } from './settings';

describe('trade settings', () => {
  it('settings saved before sound choices keep their toggles and get the chime', () => {
    const stored = {
      version: 1,
      value: {
        thanksTemplate: 'ty',
        replies: [],
        notify: { sound: false, volume: 0.25, flash: true },
      },
    };
    const s = resolveFeatureSettings(tradeSettings, stored);
    expect(s.notify).toEqual({ sound: false, volume: 0.25, flash: true });
    expect(s.thanksTemplate).toBe('ty');
    expect(s.sounds).toEqual(DEFAULT_TRADE_SETTINGS.sounds);
    expect(s.sounds.newTrade).toBe('chime');
  });

  it('keeps a chosen sound and drops an unknown one', () => {
    const value = { ...DEFAULT_TRADE_SETTINGS, sounds: { newTrade: 'coins' } };
    expect(resolveFeatureSettings(tradeSettings, { version: 1, value }).sounds.newTrade).toBe(
      'coins',
    );
    const unknown = { ...DEFAULT_TRADE_SETTINGS, sounds: { newTrade: 'airhorn' } };
    expect(
      resolveFeatureSettings(tradeSettings, { version: 1, value: unknown }).sounds.newTrade,
    ).toBe('chime');
  });
});
