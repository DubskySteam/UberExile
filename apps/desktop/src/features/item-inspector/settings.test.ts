import { describe, expect, it } from 'vitest';
import { resolveFeatureSettings } from '@/core/settings';
import { closeModeFor, inspectorSettings } from './settings';

describe('item-inspector settings', () => {
  it('v1 data saved before watchClipboard / watchAction / display / dragPopup / popupStyle existed keeps its values; the new key gets its default', () => {
    const resolved = resolveFeatureSettings(inspectorSettings, {
      version: 1,
      value: { popupSeconds: 30 },
    });
    expect(resolved).toEqual({
      popupSeconds: 30,
      watchClipboard: false,
      watchAction: 'inspect',
      display: 'overlay',
      dragPopup: true,
      popupStyle: 'full',
      popupClose: 'click',
      popupCloseMinimal: 'release',
    });
  });

  it('v1 → v2: the old 15 s default becomes 0, a chosen delay stays', () => {
    const resolve = (popupSeconds: number) =>
      resolveFeatureSettings(inspectorSettings, { version: 1, value: { popupSeconds } });
    expect(resolve(15)).toMatchObject({ popupSeconds: 0 });
    expect(resolve(30)).toMatchObject({ popupSeconds: 30 });
    expect(resolve(0)).toMatchObject({ popupSeconds: 0 });
  });

  it('v2 → v3: the old shared default (release, or none saved) takes the new per-style defaults', () => {
    const resolve = (value: object) =>
      resolveFeatureSettings(inspectorSettings, { version: 2, value });
    const fresh = { popupClose: 'click', popupCloseMinimal: 'release' };
    expect(resolve({ popupSeconds: 15, popupStyle: 'minimal' })).toMatchObject({
      popupSeconds: 15,
      popupStyle: 'minimal',
      ...fresh,
    });
    expect(resolve({ popupClose: 'release' })).toMatchObject(fresh);
  });

  it('v2 → v3: a close mode the user picked stays for both styles', () => {
    for (const mode of ['click', 'manual'] as const)
      expect(
        resolveFeatureSettings(inspectorSettings, { version: 2, value: { popupClose: mode } }),
      ).toMatchObject({ popupClose: mode, popupCloseMinimal: mode });
  });

  it('defaults: watch off, no auto-close, full closes on a click, minimal on release', () => {
    expect(resolveFeatureSettings(inspectorSettings, undefined)).toEqual({
      popupSeconds: 0,
      popupClose: 'click',
      popupCloseMinimal: 'release',
      watchClipboard: false,
      watchAction: 'inspect',
      display: 'overlay',
      dragPopup: true,
      popupStyle: 'full',
    });
  });

  it('each popup style uses its own close mode', () => {
    const s = { popupClose: 'click', popupCloseMinimal: 'release' } as const;
    expect(closeModeFor('full', s)).toBe('click');
    expect(closeModeFor('minimal', s)).toBe('release');
  });
});
