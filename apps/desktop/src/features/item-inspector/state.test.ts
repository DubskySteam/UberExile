import { describe, expect, it } from 'vitest';
import { popupView } from './popup-view';
import {
  INITIAL_INSPECTOR_STATE,
  type InspectorState,
  inspectorReducers,
  type PopupTrade,
} from './state';

describe('popup view', () => {
  it('follows the settings and keeps the state when nothing changed', () => {
    const off = inspectorReducers.setView(INITIAL_INSPECTOR_STATE, popupView({ dragPopup: false }));
    expect(off.view).toEqual({ drag: false });
    expect(inspectorReducers.setView(off, popupView({ dragPopup: false }))).toBe(off);
  });
});

describe('search request', () => {
  const trade = { rows: [{ enabled: true }, { enabled: false }] } as unknown as PopupTrade;
  const open = (status: 'priced' | 'loading' = 'priced'): InspectorState => ({
    ...INITIAL_INSPECTOR_STATE,
    seq: 3,
    popup: { seq: 3, status, title: 'Ring', subtitle: null, league: 'Standard', trade },
  });

  it('is taken for the open popup with one flag per row, and shows it loading', () => {
    const s = inspectorReducers.requestSearch(open(), { seq: 3, enabled: [true, true] });
    expect(s.searchRequest).toEqual({ seq: 3, enabled: [true, true] });
    expect(s.popup?.status).toBe('loading');
    expect(inspectorReducers.takeSearchRequest(s).searchRequest).toBeNull();
  });

  it('ignores a stale popup, a popup that is loading and flags for other rows', () => {
    const idle = open();
    expect(inspectorReducers.requestSearch(idle, { seq: 2, enabled: [true, true] })).toBe(idle);
    expect(inspectorReducers.requestSearch(idle, { seq: 3, enabled: [true] })).toBe(idle);
    const busy = open('loading');
    expect(inspectorReducers.requestSearch(busy, { seq: 3, enabled: [true, true] })).toBe(busy);
  });
});
