import { describe, expect, it } from 'vitest';
import { type KeyedWidget, resolveWidgets } from '@/core/widgets';
import { DEFAULT_PREVIEW_SIZE, mapBoxes, mapResolution } from './screen-map';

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
