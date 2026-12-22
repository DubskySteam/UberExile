import { describe, expect, it } from 'vitest';
import { type KeyedWidget, resolveWidgets } from '@/core/widgets';
import {
  asideSpot,
  DEFAULT_PREVIEW_SIZE,
  dragBox,
  firstOverlap,
  type MapBox,
  mapBoxes,
  mapResolution,
  placeFromMap,
  resetPositions,
  widgetsOn,
} from './screen-map';

const Noop = () => null;

const widget = (key: string, extra: Partial<KeyedWidget> = {}): KeyedWidget => ({
  key,
  id: key.split('.')[1] ?? key,
  title: key,
  Component: Noop,
  defaultEnabled: true,
  ...extra,
});

const trades = widget('trade-manager.panel', {
  defaultPosition: { x: 0.02, y: 0.2 },
  previewSize: { width: 0.15, height: 0.24 },
});
const timer = widget('dashboard.zone-timer', { defaultEnabled: false });
const sockets = widget('socket-helper.quick-view', { defaultPosition: { x: 0.95, y: 0.95 } });

describe('mapBoxes', () => {
  it('places widgets at their defaults and keeps disabled ones', () => {
    const boxes = mapBoxes([trades, timer], {}, undefined, []);
    const t = boxes.find((b) => b.key === trades.key);
    expect(t).toMatchObject({ left: 0.02, top: 0.2, width: 0.15, height: 0.24, enabled: true });
    expect(t?.passThrough).toBe(false);
    expect(boxes.find((b) => b.key === timer.key)).toMatchObject({
      enabled: false,
      width: DEFAULT_PREVIEW_SIZE.width,
    });
  });

  it('follows the enabled toggle in the prefs', () => {
    const on = mapBoxes([timer], { [timer.key]: { enabled: true } }, undefined, []);
    expect(on[0]?.enabled).toBe(true);
    const off = mapBoxes([trades], { [trades.key]: { enabled: false } }, undefined, []);
    expect(off[0]?.enabled).toBe(false);
  });

  it('uses the placement saved for the resolution, with its scale', () => {
    const prefs = {
      [trades.key]: { x: 0.5, y: 0.5, at: { '2560x1440': { x: 0.7, y: 0.1, scale: 2 } } },
    };
    expect(mapBoxes([trades], prefs, '2560x1440', [])[0]).toMatchObject({
      left: 0.7,
      top: 0.1,
      width: 0.3,
      height: 0.48,
    });
    // Another resolution falls back to the plain x/y.
    expect(mapBoxes([trades], prefs, '1920x1080', [])[0]).toMatchObject({ left: 0.5, top: 0.5 });
  });

  it('keeps boxes inside the window and marks game-gated tools', () => {
    const [box] = mapBoxes([sockets], {}, undefined, ['socket-helper']);
    expect(box?.left).toBeCloseTo(1 - DEFAULT_PREVIEW_SIZE.width);
    expect(box?.top).toBeCloseTo(1 - DEFAULT_PREVIEW_SIZE.height);
    expect(box?.gated).toBe(true);
  });

  it('puts shown widgets where the overlay does (same rules as resolveWidgets)', () => {
    const widgets = [trades, timer, sockets];
    const prefs = {
      [trades.key]: { at: { '2560x1440': { x: 0.3, y: 0.4, scale: 1.5 } } },
      [timer.key]: { enabled: true, x: 0.5, y: 0.05 },
      [sockets.key]: { x: 0.6, y: 0.6 },
    };
    for (const resolution of ['2560x1440', '1920x1080', undefined]) {
      const placed = resolveWidgets(widgets, prefs, resolution, []);
      const boxes = mapBoxes(widgets, prefs, resolution, []);
      for (const p of placed) {
        const box = boxes.find((b) => b.key === p.key);
        expect(box?.enabled, p.key).toBe(true);
        expect(box?.left, p.key).toBeCloseTo(p.position.x);
        expect(box?.top, p.key).toBeCloseTo(p.position.y);
      }
      expect(boxes.filter((b) => b.enabled)).toHaveLength(placed.length);
    }
  });

  it('draws larger boxes first', () => {
    const keys = mapBoxes([timer, trades], {}, undefined, []).map((b) => b.key);
    expect(keys).toEqual([trades.key, timer.key]);
  });
});

describe('mapResolution', () => {
  it('prefers the running game window', () => {
    expect(mapResolution({ width: 2560, height: 1440 }, {})).toEqual({
      key: '2560x1440',
      live: true,
    });
  });

  it('falls back to the resolution with the most placements, else none', () => {
    const at = (...keys: string[]) => ({
      at: Object.fromEntries(keys.map((k) => [k, { x: 0, y: 0 }])),
    });
    const prefs = { a: at('1920x1080', '2560x1440'), b: at('2560x1440') };
    expect(mapResolution(null, prefs)).toEqual({ key: '2560x1440', live: false });
    expect(mapResolution(null, {})).toEqual({ key: undefined, live: false });
  });
});

describe('dragBox', () => {
  const box = { left: 0.2, top: 0.3, width: 0.25, height: 0.2 };

  it('moves the box by the drag', () => {
    const at = dragBox(box, 0.1, -0.05);
    expect(at.left).toBeCloseTo(0.3);
    expect(at.top).toBeCloseTo(0.25);
  });

  it('keeps the box inside the map', () => {
    expect(dragBox(box, -1, -1)).toEqual({ left: 0, top: 0 });
    const far = dragBox(box, 2, 2);
    expect(far.left).toBeCloseTo(0.75);
    expect(far.top).toBeCloseTo(0.8);
  });

  it('ignores a broken delta', () => {
    expect(dragBox(box, Number.NaN, Number.POSITIVE_INFINITY)).toEqual({ left: 0.2, top: 0.3 });
  });
});

describe('placeFromMap', () => {
  it('saves for the resolution and keeps that placement scale and the other resolutions', () => {
    const prefs = {
      [trades.key]: {
        enabled: true,
        at: { '2560x1440': { x: 0.1, y: 0.1, scale: 1.5 }, '1920x1080': { x: 0.9, y: 0.9 } },
      },
    };
    const next = placeFromMap(prefs, trades.key, '2560x1440', 0.123456, 0.5);
    expect(next[trades.key]).toEqual({
      enabled: true,
      at: { '2560x1440': { x: 0.1235, y: 0.5, scale: 1.5 }, '1920x1080': { x: 0.9, y: 0.9 } },
    });
    // The map shows the saved spot right away.
    expect(mapBoxes([trades], next, '2560x1440', [])[0]).toMatchObject({ left: 0.1235, top: 0.5 });
  });

  it('saves the resolution-free position when no resolution is known', () => {
    const next = placeFromMap({ [timer.key]: { enabled: true } }, timer.key, undefined, 0.4, 0.6);
    expect(next[timer.key]).toEqual({ enabled: true, x: 0.4, y: 0.6 });
  });

  it('keeps other widgets untouched', () => {
    const other = { x: 0.5, y: 0.5 };
    const next = placeFromMap({ [sockets.key]: other }, trades.key, '2560x1440', 0, 0);
    expect(next[sockets.key]).toBe(other);
    expect(next[trades.key]).toEqual({ at: { '2560x1440': { x: 0, y: 0 } } });
  });
});

const box = (key: string, left: number, top: number, more: Partial<MapBox> = {}): MapBox => ({
  key,
  title: key,
  feature: key,
  enabled: true,
  gated: false,
  passThrough: false,
  left,
  top,
  width: 0.2,
  height: 0.2,
  ...more,
});

describe('firstOverlap', () => {
  it('finds two shown widgets that cover each other, the one to move second', () => {
    const big = box('trades', 0.1, 0.1, { width: 0.3, height: 0.3 });
    const small = box('check', 0.3, 0.3);
    expect(firstOverlap([big, small])?.map((b) => b.key)).toEqual(['trades', 'check']);
  });

  it('ignores widgets that are off, not in this game, or only a highlight', () => {
    const a = box('a', 0.1, 0.1);
    expect(firstOverlap([a, box('b', 0.15, 0.15, { enabled: false })])).toBeNull();
    expect(firstOverlap([a, box('b', 0.15, 0.15, { gated: true })])).toBeNull();
    expect(firstOverlap([a, box('b', 0.15, 0.15, { passThrough: true })])).toBeNull();
    // Edges that touch don't count.
    expect(firstOverlap([a, box('b', 0.3, 0.1)])).toBeNull();
  });
});

describe('asideSpot', () => {
  it('puts the widget right next to the other, the shortest move that fits', () => {
    const from = box('check', 0.4, 0.4);
    const mover = box('sockets', 0.45, 0.45);
    const spot = asideSpot([from, mover], mover, from);
    expect(spot?.left).toBeCloseTo(0.61);
    expect(spot?.top).toBeCloseTo(0.45);
  });

  it('skips spots outside the window or on another widget', () => {
    const from = box('check', 0.75, 0.4);
    const mover = box('sockets', 0.76, 0.42);
    const below = box('trades', 0.76, 0.6);
    // Right is outside, below is taken: left of it.
    const spot = asideSpot([from, mover, below], mover, from);
    expect(spot?.left).toBeCloseTo(0.54);
    expect(spot?.top).toBeCloseTo(0.42);
    const full = box('full', 0, 0, { width: 1, height: 1 });
    expect(asideSpot([full, box('m', 0.1, 0.1)], box('m', 0.1, 0.1), full)).toBeNull();
  });
});

describe('widgetsOn', () => {
  it('counts the widgets this game shows and how many are on', () => {
    expect(
      widgetsOn([
        box('a', 0, 0),
        box('b', 0, 0, { enabled: false }),
        box('c', 0, 0, { gated: true }),
      ]),
    ).toEqual({ on: 1, total: 2 });
  });
});

describe('resetPositions', () => {
  const widget = (key: string): KeyedWidget =>
    ({ key, title: key, defaultEnabled: true, defaultPosition: { x: 0.1, y: 0.2 } }) as KeyedWidget;
  const widgets = [widget('a.one'), widget('b.two')];

  it('moves every widget back and keeps the sizes set in edit mode', () => {
    const prefs = {
      'a.one': { enabled: false, x: 0.5, y: 0.5, at: { '1920x1080': { x: 0.7, y: 0.7 } } },
      'b.two': {
        at: { '1920x1080': { x: 0.3, y: 0.4, scale: 1.5 }, '2560x1440': { x: 0.6, y: 0.1 } },
      },
    };
    expect(resetPositions(prefs, widgets)).toEqual({
      'a.one': { enabled: false },
      'b.two': { at: { '1920x1080': { x: 0.1, y: 0.2, scale: 1.5 } } },
    });
  });

  it('gives back the same prefs when nothing was moved', () => {
    const prefs = {
      'a.one': { opacity: 0.5 },
      'b.two': { at: { '1920x1080': { x: 0.1, y: 0.2, scale: 1.5 } } },
    };
    expect(resetPositions(prefs, widgets)).toBe(prefs);
    const moved = { 'a.one': { y: 0.4 } };
    expect(resetPositions(moved, widgets)).toEqual({});
  });
});
