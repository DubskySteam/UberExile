// What a feature declares to put a widget in the overlay window.
import type { ComponentType } from 'react';

export interface OverlayWidgetDefinition {
  /** Unique within the feature; global id is `<featureId>.<id>`. */
  id: string;
  title: string;
  /** One sentence for the widget manager: what it shows and when. */
  description?: string;
  Component: ComponentType;
  defaultEnabled: boolean;
  /** Default top-left as a fraction (0..1) of the overlay; users can override it in settings. */
  defaultPosition?: WidgetPosition;
  /**
   * Draw-only widget (e.g. the stash grid highlight): never captures the mouse, so the game
   * underneath stays clickable. It can still be moved/resized in edit mode.
   */
  passThrough?: boolean;
  /**
   * Rough unscaled size as a fraction of a 1920×1080 game window, for the widget manager's map.
   * The real size is measured in the overlay; this only has to look about right.
   */
  previewSize?: WidgetSize;
}

/** Fractions (0..1) of the game client area. */
export interface WidgetSize {
  width: number;
  height: number;
}

/** Fractions of the overlay (= game client area), so layouts survive resolution changes. */
export interface WidgetPosition {
  x: number;
  y: number;
}

/**
 * What a feature's `overlay.ts` exports: its widgets under its feature id. The overlay registry
 * lists these; the feature's main-window definition reuses `overlayWidgets`.
 */
export interface FeatureOverlay {
  id: string;
  overlayWidgets: readonly OverlayWidgetDefinition[];
}
