// Pure edit-mode maths: resolution keys, drag → fractions, resize → scale, and the prefs
// update that stores a placement for one resolution.
import {
  clampScale,
  type OverlayLayoutState,
  type Size,
  type WidgetPlacement,
  type WidgetPrefs,
} from './layout';

/** Overlay → main `place` action payload (core.overlay-layout store). */
export interface PlaceWidget extends WidgetPlacement {
  key: string;
  resolution: string;
}

/** `2560x1440`: the overlay (= game client) size in physical px. */
export function resolutionKey(viewport: Size, dpr: number): string {
  const scale = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  return `${Math.round(viewport.width * scale)}x${Math.round(viewport.height * scale)}`;
}

/** Top-left (CSS px) → fractions, keeping the widget inside the viewport when it fits. */
export function toFractions(
  left: number,
  top: number,
  viewport: Size,
  size: Size,
): { x: number; y: number } {
  const axis = (pos: number, view: number, own: number) => {
    if (!(view > 0)) return 0;
    const max = Math.max(0, view - own);
    return Math.min(1, Math.max(0, Math.min(pos, max) / view));
  };
  return { x: axis(left, viewport.width, size.width), y: axis(top, viewport.height, size.height) };
}

/**
 * Scale after dragging the bottom-right corner by (dx, dy) CSS px. `base` = unscaled size,
 * `start` = scale when the drag began. Uses the larger relative change, so either axis works.
 */
export function resizeScale(base: Size, start: number, dx: number, dy: number): number {
  const w = base.width * start;
  const h = base.height * start;
  const fx = w > 0 ? (w + dx) / w : 1;
  const fy = h > 0 ? (h + dy) / h : 1;
  const f = Math.abs(fx - 1) >= Math.abs(fy - 1) ? fx : fy;
  return Math.round(clampScale(start * f) * 100) / 100;
}

/** Stores `placement` for `resolution` on widget `key`; other widgets/resolutions are kept. */
export function setPlacement(
  prefs: Readonly<Record<string, WidgetPrefs>>,
  key: string,
  resolution: string,
  placement: WidgetPlacement,
): Record<string, WidgetPrefs> {
  const p = prefs[key] ?? {};
  const clean: WidgetPlacement = { x: placement.x, y: placement.y };
  if (placement.scale !== undefined && placement.scale !== 1) clean.scale = placement.scale;
  return { ...prefs, [key]: { ...p, at: { ...p.at, [resolution]: clean } } };
}

/** Overlay → main `move` action payload: a widget dragged by its own handle. */
export interface MoveWidget {
  key: string;
  resolution: string;
  x: number;
  y: number;
}

/**
 * Reducers of the `core.overlay-layout` synced store. `place` (edit mode, may resize) is ignored
 * outside edit mode; `move` (a widget's own handle) works any time and keeps the saved scale.
 */
export const layoutReducers = {
  setEditing: (s: OverlayLayoutState, editing: boolean): OverlayLayoutState => ({ ...s, editing }),
  place: (s: OverlayLayoutState, { key, resolution, ...placement }: PlaceWidget) =>
    s.editing ? { ...s, widgets: setPlacement(s.widgets, key, resolution, placement) } : s,
  move: (s: OverlayLayoutState, { key, resolution, x, y }: MoveWidget): OverlayLayoutState => {
    const scale = s.widgets[key]?.at?.[resolution]?.scale;
    return { ...s, widgets: setPlacement(s.widgets, key, resolution, { x, y, scale }) };
  },
};
