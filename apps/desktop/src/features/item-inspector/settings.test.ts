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
    });
  });

  it('defaults: watch off', () => {
    expect(resolveFeatureSettings(inspectorSettings, undefined)).toEqual({
      popupSeconds: 15,
      watchClipboard: false,
      watchAction: 'inspect',
      display: 'overlay',
      dragPopup: true,
      popupStyle: 'full',
    });
  });
});
