// Pure overlay layout: which widgets show, where, and their hit-regions for Rust.
// Shared by the main window (publishes prefs) and the overlay window (renders them).
import type { GameId } from '@uberexile/domain';
import type { ComponentType } from 'react';
import type { HitRegion } from '@/core/ipc';
import type { OverlayWidgetDefinition, WidgetPosition, WidgetProps } from './types';

/** Synced store (main → overlay) holding the user's widget prefs from settings. */
export const OVERLAY_LAYOUT_STORE = 'core.overlay-layout';

/** Per-widget user overrides, keyed by global widget id `<featureId>.<widgetId>`. */
export interface WidgetPrefs {
  enabled?: boolean;
  x?: number;
  y?: number;
  /** 0.2..1; missing = 1. */
  opacity?: number;
  /** Edit-mode placements keyed by resolution (`2560x1440`); win over x/y there. */
  at?: Record<string, WidgetPlacement>;
}

export interface WidgetPlacement {
  x: number;
  y: number;
  /** Resize factor, MIN_WIDGET_SCALE..MAX_WIDGET_SCALE; missing = 1. */
  scale?: number;
}

export const MIN_WIDGET_SCALE = 0.5;
export const MAX_WIDGET_SCALE = 2;

export const MIN_WIDGET_OPACITY = 0.2;

export interface OverlayLayoutState {
  widgets: Record<string, WidgetPrefs>;
  /** Edit mode: the overlay captures the mouse and widgets can be dragged/resized. */
  editing: boolean;
  /** Feature ids whose widgets are off because they don't support the current game. */
  gated?: string[];
  /** The selected game, for widgets that word things per game (the overlay has no settings). */
  game?: GameId;
}

export const DEFAULT_WIDGET_POSITION: WidgetPosition = { x: 0.02, y: 0.12 };

export interface KeyedWidget extends OverlayWidgetDefinition {
  /** Global id `<featureId>.<widgetId>`. */
  key: string;
}

export interface PlacedWidget {
  key: string;
  title: string;
  Component: ComponentType<WidgetProps>;
  position: WidgetPosition;
  opacity: number;
  scale: number;
  passThrough: boolean;
}

export interface Size {
  width: number;
  height: number;
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

export const clampScale = (n: number | undefined) =>
  n === undefined || !Number.isFinite(n)
    ? 1
    : Math.min(MAX_WIDGET_SCALE, Math.max(MIN_WIDGET_SCALE, n));

const clampOpacity = (n: number | undefined) =>
  n === undefined || !Number.isFinite(n) ? 1 : Math.min(1, Math.max(MIN_WIDGET_OPACITY, n));

/** `trade-manager.panel` → `trade-manager`. */
export const widgetFeature = (key: string) => key.slice(0, key.indexOf('.'));

/** Feature ids among `features` that don't support `game` (their widgets stay hidden). */
export const gatedFeatures = (
  features: readonly { id: string; games: readonly GameId[] }[],
  game: GameId,
): string[] => features.filter((f) => !f.games.includes(game)).map((f) => f.id);

/**
 * Enabled widgets with their position: the placement saved for `resolution`, else the
 * user's x/y, else the widget default. Widgets of `gated` features are left out.
 */
export function resolveWidgets(
  widgets: readonly KeyedWidget[],
  prefs: Readonly<Record<string, WidgetPrefs>>,
  resolution?: string,
  gated: readonly string[] = [],
): PlacedWidget[] {
  return widgets
    .filter((w) => !gated.includes(widgetFeature(w.key)))
    .filter((w) => prefs[w.key]?.enabled ?? w.defaultEnabled)
    .map((w) => {
      const p = prefs[w.key];
      const d = w.defaultPosition ?? DEFAULT_WIDGET_POSITION;
      const at = resolution === undefined ? undefined : p?.at?.[resolution];
      return {
        key: w.key,
        title: w.title,
        Component: w.Component,
        position: { x: clamp01(at?.x ?? p?.x ?? d.x), y: clamp01(at?.y ?? p?.y ?? d.y) },
        opacity: clampOpacity(p?.opacity),
        scale: clampScale(at?.scale),
        passThrough: w.passThrough === true,
      };
    });
}

/** Top-left in CSS px, kept fully inside the viewport when the widget fits. */
export function placeInViewport(
  pos: WidgetPosition,
  viewport: Size,
  size: Size,
): { left: number; top: number } {
  const axis = (frac: number, view: number, own: number) =>
    Math.round(Math.max(0, Math.min(frac * view, view - own)));
  return {
    left: axis(pos.x, viewport.width, size.width),
    top: axis(pos.y, viewport.height, size.height),
  };
}

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** CSS-px rects → physical-px regions, rounded outward so edges stay clickable. */
export function toHitRegions(rects: readonly RectLike[], dpr: number): HitRegion[] {
  const scale = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const out: HitRegion[] = [];
  for (const r of rects) {
    if (!(r.width > 0 && r.height > 0)) continue;
    const x = Math.floor(r.left * scale);
    const y = Math.floor(r.top * scale);
    out.push({
      x,
      y,
      width: Math.ceil((r.left + r.width) * scale) - x,
      height: Math.ceil((r.top + r.height) * scale) - y,
    });
  }
  return out;
}

export function sameRegions(a: readonly HitRegion[], b: readonly HitRegion[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (r, i) =>
        r.x === b[i]?.x && r.y === b[i]?.y && r.width === b[i]?.width && r.height === b[i]?.height,
    )
  );
}

/** Global id → widget, for every feature that declares overlay widgets (registry order). */
export function keyWidgets(
  features: readonly { id: string; overlayWidgets?: readonly OverlayWidgetDefinition[] }[],
): KeyedWidget[] {
  return features.flatMap((f) =>
    (f.overlayWidgets ?? []).map((w) => ({ ...w, key: `${f.id}.${w.id}` })),
  );
}

/**
 * Applies `patch` to the prefs of widget `key`. `undefined` fields are removed (= back to the
 * widget default); a widget left without overrides is dropped, so prefs stay minimal.
 */
export function patchWidgetPrefs(
  prefs: Readonly<Record<string, WidgetPrefs>>,
  key: string,
  patch: { [K in keyof WidgetPrefs]?: WidgetPrefs[K] | undefined },
): Record<string, WidgetPrefs> {
  const merged: Record<string, unknown> = { ...prefs[key], ...patch };
  for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k];
  const { [key]: _, ...rest } = prefs;
  return Object.keys(merged).length > 0 ? { ...rest, [key]: merged as WidgetPrefs } : rest;
}
