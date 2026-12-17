import { describe, expect, it } from 'vitest';
import { boundKey, PRICE_MINIMAL_HOTKEY } from './hotkeys';
import { popupView } from './popup-view';
import {
  INITIAL_INSPECTOR_STATE,
  type InspectorState,
  inspectorReducers,
  type PopupTrade,
} from './state';

describe('popup view', () => {
  it('follows the settings and the price hotkey, and keeps the state when nothing changed', () => {
    const off = inspectorReducers.setView(
      INITIAL_INSPECTOR_STATE,
      popupView({ dragPopup: false, popupStyle: 'full' }, {}),
    );
    expect(off.view).toEqual({ drag: false, priceKey: 'Alt+Shift+F', style: 'full' });
    expect(
      inspectorReducers.setView(off, popupView({ dragPopup: false, popupStyle: 'full' }, {})),
    ).toBe(off);
    const minimal = popupView({ dragPopup: false, popupStyle: 'minimal' }, {});
    expect(inspectorReducers.setView(off, minimal).view.style).toBe('minimal');
    const rebound = { 'item-inspector.price-check': 'Alt+Shift+D' };
    expect(popupView({ dragPopup: true, popupStyle: 'full' }, rebound).priceKey).toBe(
      'Alt+Shift+D',
    );
    expect(boundKey({}, PRICE_MINIMAL_HOTKEY)).toBe('Alt+F');
    expect(
      boundKey({ 'item-inspector.price-check-minimal': null }, PRICE_MINIMAL_HOTKEY),
    ).toBeNull();
    expect(boundKey({ 'item-inspector.price-check-minimal': 'Alt+M' }, PRICE_MINIMAL_HOTKEY)).toBe(
      'Alt+M',
    );
    const unbound = { 'item-inspector.price-check': null };
    expect(popupView({ dragPopup: true, popupStyle: 'full' }, unbound).priceKey).toBeNull();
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

describe('link request', () => {
  it('is taken only for the open popup', () => {
    const open: InspectorState = {
      ...INITIAL_INSPECTOR_STATE,
      seq: 2,
      popup: { seq: 2, status: 'priced', title: 'Ring', subtitle: null, league: 'Standard' },
    };
    expect(inspectorReducers.requestLink(open, 1)).toBe(open);
    const asked = inspectorReducers.requestLink(open, 2);
    expect(asked.linkRequest).toBe(2);
    expect(inspectorReducers.takeLinkRequest(asked).linkRequest).toBeNull();
  });
});
