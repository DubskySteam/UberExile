import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WIDGET_POSITION,
  gatedFeatures,
  type KeyedWidget,
  keyWidgets,
  patchWidgetPrefs,
  placeInViewport,
  resolveWidgets,
  sameRegions,
  toHitRegions,
  widgetFeature,
} from './layout';

const Noop = () => null;
const widget = (key: string, extra: Partial<KeyedWidget> = {}): KeyedWidget => ({
  key,
  id: key.split('.')[1] ?? key,
  title: key,
  Component: Noop,
  defaultEnabled: true,
  ...extra,
});

describe('resolveWidgets', () => {
  it('uses defaults, then user prefs', () => {
    const widgets = [
      widget('a.one', { defaultPosition: { x: 0.5, y: 0.25 } }),
      widget('a.two'),
      widget('b.off', { defaultEnabled: false }),
    ];
    expect(resolveWidgets(widgets, {}).map((w) => [w.key, w.position])).toEqual([
      ['a.one', { x: 0.5, y: 0.25 }],
      ['a.two', DEFAULT_WIDGET_POSITION],
    ]);
    const placed = resolveWidgets(widgets, {
      'a.one': { x: 0.1 },
      'a.two': { enabled: false },
      'b.off': { enabled: true, x: 2, y: Number.NaN },
    });
    expect(placed.map((w) => [w.key, w.position])).toEqual([
      ['a.one', { x: 0.1, y: 0.25 }],
      ['b.off', { x: 1, y: 0 }],
    ]);
  });
});

describe('opacity', () => {
  it('defaults to 1 and clamps to the minimum', () => {
    const widgets = [widget('a.one'), widget('a.two'), widget('a.three'), widget('a.four')];
    const placed = resolveWidgets(widgets, {
      'a.two': { opacity: 0.5 },
      'a.three': { opacity: 0 },
      'a.four': { opacity: Number.NaN },
    });
    expect(placed.map((w) => w.opacity)).toEqual([1, 0.5, 0.2, 1]);
  });
});

describe('passThrough', () => {
  it('propagates the flag', () => {
    const placed = resolveWidgets([widget('a.one'), widget('a.two', { passThrough: true })], {});
    expect(placed.map((w) => w.passThrough)).toEqual([false, true]);
  });
});

describe('keyWidgets', () => {
  it('prefixes widget ids with the feature id', () => {
    const w = widget('x.y');
    const keyed = keyWidgets([{ id: 'f' }, { id: 'g', overlayWidgets: [w] }]);
    expect(keyed.map((k) => k.key)).toEqual(['g.y']);
  });
});

describe('patchWidgetPrefs', () => {
  it('merges, removes undefined fields and drops empty entries', () => {
    const prefs = { 'a.one': { x: 0.1, y: 0.2 }, 'b.two': { enabled: false } };
    expect(patchWidgetPrefs(prefs, 'a.one', { opacity: 0.5 })).toEqual({
      'a.one': { x: 0.1, y: 0.2, opacity: 0.5 },
      'b.two': { enabled: false },
    });
    expect(patchWidgetPrefs(prefs, 'a.one', { x: undefined, y: undefined })).toEqual({
      'b.two': { enabled: false },
    });
    expect(patchWidgetPrefs({}, 'c.new', { enabled: true })).toEqual({
      'c.new': { enabled: true },
    });
    expect(prefs['a.one']).toEqual({ x: 0.1, y: 0.2 });
  });
});

describe('placeInViewport', () => {
  const viewport = { width: 1000, height: 500 };
  it('maps fractions to px and keeps the widget inside', () => {
    expect(placeInViewport({ x: 0.1, y: 0.2 }, viewport, { width: 100, height: 50 })).toEqual({
      left: 100,
      top: 100,
    });
    expect(placeInViewport({ x: 1, y: 1 }, viewport, { width: 100, height: 50 })).toEqual({
      left: 900,
      top: 450,
    });
  });
  it('pins oversized widgets to the top-left', () => {
    expect(placeInViewport({ x: 0.5, y: 0.5 }, viewport, { width: 2000, height: 900 })).toEqual({
      left: 0,
      top: 0,
    });
  });
});

describe('toHitRegions', () => {
  it('scales by devicePixelRatio and rounds outward', () => {
    expect(toHitRegions([{ left: 10.2, top: 5, width: 20.1, height: 10 }], 1.25)).toEqual([
      { x: 12, y: 6, width: 26, height: 13 },
    ]);
    expect(toHitRegions([{ left: 10, top: 20, width: 30, height: 40 }], 1.5)).toEqual([
      { x: 15, y: 30, width: 45, height: 60 },
    ]);
  });
  it('drops empty rects and falls back to dpr 1', () => {
    expect(
      toHitRegions(
        [
          { left: 0, top: 0, width: 0, height: 10 },
          { left: 1, top: 2, width: 3, height: 4 },
        ],
        0,
      ),
    ).toEqual([{ x: 1, y: 2, width: 3, height: 4 }]);
  });
});

describe('sameRegions', () => {
  const r = { x: 1, y: 2, width: 3, height: 4 };
  it('compares element-wise', () => {
    expect(sameRegions([r], [{ ...r }])).toBe(true);
    expect(sameRegions([r], [{ ...r, width: 5 }])).toBe(false);
    expect(sameRegions([r], [])).toBe(false);
    expect(sameRegions([], [])).toBe(true);
  });
});

describe('game gating', () => {
  const features = [
    { id: 'both', games: ['poe1', 'poe2'] as const },
    { id: 'socket-helper', games: ['poe1'] as const },
  ];

  it('lists the features that do not support the game', () => {
    expect(gatedFeatures(features, 'poe1')).toEqual([]);
    expect(gatedFeatures(features, 'poe2')).toEqual(['socket-helper']);
  });

  it('leaves out the widgets of gated features', () => {
    const widgets = [widget('both.a'), widget('socket-helper.b'), widget('socket-helper-x.c')];
    const keys = (gated: string[]) =>
      resolveWidgets(widgets, {}, undefined, gated).map((w) => w.key);
    expect(keys([])).toEqual(['both.a', 'socket-helper.b', 'socket-helper-x.c']);
    expect(keys(['socket-helper'])).toEqual(['both.a', 'socket-helper-x.c']);
  });

  it('takes the feature id from a widget key', () => {
    expect(widgetFeature('trade-manager.panel')).toBe('trade-manager');
  });
});
