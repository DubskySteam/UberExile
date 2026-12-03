import { describe, expect, it } from 'vitest';
import { popupView } from './popup-view';
import { INITIAL_INSPECTOR_STATE, inspectorReducers } from './state';

describe('popup view', () => {
  it('follows the settings and keeps the state when nothing changed', () => {
    const off = inspectorReducers.setView(INITIAL_INSPECTOR_STATE, popupView({ dragPopup: false }));
    expect(off.view).toEqual({ drag: false });
    expect(inspectorReducers.setView(off, popupView({ dragPopup: false }))).toBe(off);
  });
});
