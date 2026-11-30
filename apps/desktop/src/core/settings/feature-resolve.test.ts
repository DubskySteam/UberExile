import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  applySettingsPatch,
  type FeatureSettingsDefinition,
  resolveFeatureSettings,
} from './feature-resolve';

const schema = z.object({ minutes: z.number().int().min(1), sound: z.boolean() });
type S = z.infer<typeof schema>;
const v1: FeatureSettingsDefinition<S> = {
  schema,
  defaults: { minutes: 5, sound: true },
  version: 1,
};

describe('resolveFeatureSettings', () => {
  it('loads a valid stored entry', () => {
    const raw = { version: 1, value: { minutes: 9, sound: false } };
    expect(resolveFeatureSettings(v1, raw)).toEqual({ minutes: 9, sound: false });
  });

  it('defaults missing or malformed entries', () => {
    for (const raw of [undefined, null, 'x', 3, {}, { value: {} }, { version: 'one', value: {} }]) {
      expect(resolveFeatureSettings(v1, raw)).toEqual(v1.defaults);
    }
  });

  it('fills fields added later and resets invalid ones, keeping the rest', () => {
    expect(resolveFeatureSettings(v1, { version: 1, value: { minutes: 7 } })).toEqual({
      minutes: 7,
      sound: true,
    });
    expect(resolveFeatureSettings(v1, { version: 1, value: { minutes: 0, sound: false } })).toEqual(
      { minutes: 5, sound: false },
    );
    expect(resolveFeatureSettings(v1, { version: 1, value: [1, 2] })).toEqual(v1.defaults);
  });

  it('runs migrate for older versions, then validates', () => {
    const migrate = vi.fn((old: unknown) => ({ minutes: (old as { secs: number }).secs / 60 }));
    const v2 = { ...v1, version: 2, migrate };
    expect(resolveFeatureSettings(v2, { version: 1, value: { secs: 120 } })).toEqual({
      minutes: 2,
      sound: true,
    });
    expect(migrate).toHaveBeenCalledWith({ secs: 120 }, 1);
    // Migration output is validated too: 0.5 is not an int ≥ 1.
    expect(resolveFeatureSettings(v2, { version: 1, value: { secs: 30 } }).minutes).toBe(5);
  });

  it('does not migrate the current version', () => {
    const migrate = vi.fn();
    const v2 = { ...v1, version: 2, migrate };
    resolveFeatureSettings(v2, { version: 2, value: { minutes: 3, sound: true } });
    expect(migrate).not.toHaveBeenCalled();
  });

  it('defaults older data without a migrate hook, or when migrate throws', () => {
    const raw = { version: 1, value: { minutes: 9, sound: false } };
    expect(resolveFeatureSettings({ ...v1, version: 2 }, raw)).toEqual(v1.defaults);
    const migrate = () => {
      throw new Error('boom');
    };
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(resolveFeatureSettings({ ...v1, version: 2, migrate }, raw)).toEqual(v1.defaults);
    err.mockRestore();
  });

  it('keeps matching fields of data from a newer version (downgrade)', () => {
    const raw = { version: 3, value: { minutes: 4, sound: false, extra: 'x' } };
    expect(resolveFeatureSettings(v1, raw)).toEqual({ minutes: 4, sound: false });
  });

  it('supports non-object settings', () => {
    const num: FeatureSettingsDefinition<number> = { schema: z.number(), defaults: 1, version: 1 };
    expect(resolveFeatureSettings(num, { version: 1, value: 8 })).toBe(8);
    expect(resolveFeatureSettings(num, { version: 1, value: 'x' })).toBe(1);
  });
});

describe('applySettingsPatch', () => {
  it('merges object patches and applies updaters', () => {
    expect(applySettingsPatch({ minutes: 1, sound: true }, { sound: false })).toEqual({
      minutes: 1,
      sound: false,
    });
    expect(applySettingsPatch(2, (n: number) => n * 3)).toBe(6);
  });
});
