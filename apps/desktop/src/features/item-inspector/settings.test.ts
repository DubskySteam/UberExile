import { describe, expect, it } from 'vitest';
import { resolveFeatureSettings } from '@/core/settings';
import { inspectorSettings } from './settings';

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
      popupClose: 'release',
    });
  });

  it('v1 → v2: the old 15 s default becomes 0, a chosen delay stays', () => {
    const resolve = (popupSeconds: number) =>
      resolveFeatureSettings(inspectorSettings, { version: 1, value: { popupSeconds } });
    expect(resolve(15)).toMatchObject({ popupSeconds: 0, popupClose: 'release' });
    expect(resolve(30)).toMatchObject({ popupSeconds: 30 });
    expect(resolve(0)).toMatchObject({ popupSeconds: 0 });
  });

  it('v2 data without popupClose closes on release', () => {
    const resolved = resolveFeatureSettings(inspectorSettings, {
      version: 2,
      value: { popupSeconds: 15, popupStyle: 'minimal' },
    });
    expect(resolved).toMatchObject({
      popupSeconds: 15,
      popupStyle: 'minimal',
      popupClose: 'release',
    });
  });

  it('defaults: watch off, no auto-close, close on release', () => {
    expect(resolveFeatureSettings(inspectorSettings, undefined)).toEqual({
      popupSeconds: 0,
      popupClose: 'release',
      watchClipboard: false,
      watchAction: 'inspect',
      display: 'overlay',
      dragPopup: true,
      popupStyle: 'full',
    });
  });
});
