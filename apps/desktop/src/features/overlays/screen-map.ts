// Pure maths for the widget manager's screen map: where each widget sits over the game, as
// fractions of the game window, for one resolution. Mirrors resolveWidgets() in core/widgets,
// but keeps disabled and game-gated widgets so the map can show them greyed out.
import {
  clampScale,
  DEFAULT_WIDGET_POSITION,
  type KeyedWidget,
  type WidgetPrefs,
  type WidgetSize,
  widgetFeature,
} from '@/core/widgets';

export const DEFAULT_PREVIEW_SIZE: WidgetSize = { width: 0.14, height: 0.12 };

export interface MapBox {
  key: string;
  title: string;
  feature: string;
  enabled: boolean;
  /** The tool doesn't support the current game, so the overlay hides the widget. */
  gated: boolean;
  /** Draw-only widget (e.g. the stash highlight): a region the mouse passes through. */
  passThrough: boolean;
  /** Fractions of the game window. */
  left: number;
  top: number;
  width: number;
  height: number;
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Every widget with its box, largest first so smaller boxes draw on top. */
export function mapBoxes(
  widgets: readonly KeyedWidget[],
  prefs: Readonly<Record<string, WidgetPrefs>>,
  resolution: string | undefined,
  gated: readonly string[],
): MapBox[] {
  return widgets
    .map((w) => {
      const p = prefs[w.key];
      const at = resolution === undefined ? undefined : p?.at?.[resolution];
      const d = w.defaultPosition ?? DEFAULT_WIDGET_POSITION;
      const size = w.previewSize ?? DEFAULT_PREVIEW_SIZE;
      const scale = clampScale(at?.scale);
      const width = Math.min(1, size.width * scale);
      const height = Math.min(1, size.height * scale);
      // Kept inside the window, as the overlay does once it knows the real size.
      const left = Math.min(clamp01(at?.x ?? p?.x ?? d.x), 1 - width);
      const top = Math.min(clamp01(at?.y ?? p?.y ?? d.y), 1 - height);
      const feature = widgetFeature(w.key);
      return {
        key: w.key,
        title: w.title,
        feature,
        enabled: p?.enabled ?? w.defaultEnabled,
        gated: gated.includes(feature),
        passThrough: w.passThrough === true,
        left,
        top,
        width,
        height,
      };
    })
    .sort((a, b) => b.width * b.height - a.width * a.height);
}

export interface MapResolution {
  /** Resolution key (`2560x1440`) whose placements the map shows, if any. */
  key?: string;
  /** True when it comes from the running game window. */
  live: boolean;
}

/**
 * The running game's resolution; while it isn't running, the resolution with the most saved
 * placements (the layout the user arranged last, most likely), else none (default positions).
 */
export function mapResolution(
  clientRect: { width: number; height: number } | null,
  prefs: Readonly<Record<string, WidgetPrefs>>,
): MapResolution {
  if (clientRect && clientRect.width > 0 && clientRect.height > 0) {
    return { key: `${clientRect.width}x${clientRect.height}`, live: true };
  }
  const counts = new Map<string, number>();
  for (const p of Object.values(prefs)) {
    for (const key of Object.keys(p.at ?? {})) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best: string | undefined;
  for (const [key, n] of counts) if (best === undefined || n > (counts.get(best) ?? 0)) best = key;
  return { key: best, live: false };
}
