import { describe, expect, it } from 'vitest';
import { layoutReducers, resizeScale, resolutionKey, setPlacement, toFractions } from './edit';
import { type KeyedWidget, type OverlayLayoutState, resolveWidgets } from './layout';

const Noop = () => null;
const viewport = { width: 1000, height: 500 };

describe('resolutionKey', () => {
  it('uses physical px', () => {
    expect(resolutionKey({ width: 2048, height: 1152 }, 1.25)).toBe('2560x1440');
    expect(resolutionKey({ width: 1920, height: 1080 }, 0)).toBe('1920x1080');
  });
});

describe('toFractions', () => {
  it('maps px to fractions and keeps the widget inside', () => {
    expect(toFractions(100, 50, viewport, { width: 100, height: 50 })).toEqual({ x: 0.1, y: 0.1 });
    expect(toFractions(990, -20, viewport, { width: 100, height: 50 })).toEqual({ x: 0.9, y: 0 });
    expect(toFractions(10, 10, { width: 0, height: 0 }, { width: 1, height: 1 })).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe('resizeScale', () => {
  const base = { width: 200, height: 100 };
  it('follows the larger relative change and clamps', () => {
    expect(resizeScale(base, 1, 100, 0)).toBe(1.5);
    expect(resizeScale(base, 1, 0, -50)).toBe(0.5);
    expect(resizeScale(base, 1.5, 3000, 0)).toBe(2);
    expect(resizeScale(base, 1, -500, 0)).toBe(0.5);
  });
});

describe('setPlacement', () => {
  it('stores per resolution and drops scale 1', () => {
    const prefs = { 'a.one': { opacity: 0.5, at: { '1920x1080': { x: 0.1, y: 0.1 } } } };
    const next = setPlacement(prefs, 'a.one', '2560x1440', { x: 0.2, y: 0.3, scale: 1 });
    expect(next['a.one']).toEqual({
      opacity: 0.5,
      at: { '1920x1080': { x: 0.1, y: 0.1 }, '2560x1440': { x: 0.2, y: 0.3 } },
    });
    expect(setPlacement({}, 'b.two', '1x1', { x: 0, y: 1, scale: 1.25 })).toEqual({
      'b.two': { at: { '1x1': { x: 0, y: 1, scale: 1.25 } } },
    });
  });
});

describe('resolveWidgets per resolution', () => {
  const w: KeyedWidget = {
    key: 'a.one',
    id: 'one',
    title: 'One',
    Component: Noop,
    defaultEnabled: true,
    defaultPosition: { x: 0.5, y: 0.5 },
  };
  const prefs = {
    'a.one': { x: 0.2, y: 0.2, at: { '2560x1440': { x: 0.7, y: 0.8, scale: 1.5 } } },
  };
  it('prefers the placement for the current resolution', () => {
    const [hit] = resolveWidgets([w], prefs, '2560x1440');
    expect([hit?.position, hit?.scale]).toEqual([{ x: 0.7, y: 0.8 }, 1.5]);
    const [miss] = resolveWidgets([w], prefs, '1920x1080');
    expect([miss?.position, miss?.scale]).toEqual([{ x: 0.2, y: 0.2 }, 1]);
  });
});

describe('layoutReducers', () => {
  const idle: OverlayLayoutState = { widgets: {}, editing: false };
  const payload = { key: 'a.one', resolution: '1x1', x: 0.5, y: 0.5 };
  it('places only in edit mode', () => {
    expect(layoutReducers.place(idle, payload)).toBe(idle);
    const editing = layoutReducers.setEditing(idle, true);
    expect(layoutReducers.place(editing, payload).widgets).toEqual({
      'a.one': { at: { '1x1': { x: 0.5, y: 0.5 } } },
    });
  });

  it('moves outside edit mode too, keeping the scale saved for that resolution', () => {
    const scaled: OverlayLayoutState = {
      widgets: {
        'a.one': {
          enabled: true,
          at: { '1x1': { x: 0, y: 0, scale: 1.5 }, '2x2': { x: 1, y: 1 } },
        },
      },
      editing: false,
    };
    expect(layoutReducers.move(scaled, payload).widgets).toEqual({
      'a.one': {
        enabled: true,
        at: { '1x1': { x: 0.5, y: 0.5, scale: 1.5 }, '2x2': { x: 1, y: 1 } },
      },
    });
    expect(layoutReducers.move(idle, payload).widgets).toEqual({
      'a.one': { at: { '1x1': { x: 0.5, y: 0.5 } } },
    });
  });
});
