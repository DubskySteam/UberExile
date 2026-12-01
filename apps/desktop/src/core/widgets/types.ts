// What a feature declares to put a widget in the overlay window.
import type { ComponentType } from 'react';

export interface OverlayWidgetDefinition {
  /** Unique within the feature; global id is `<featureId>.<id>`. */
  id: string;
  title: string;
  Component: ComponentType;
  defaultEnabled: boolean;
  /** Default top-left as a fraction (0..1) of the overlay; users can override it in settings. */
  defaultPosition?: WidgetPosition;
  /**
   * Draw-only widget (e.g. the stash grid highlight): never captures the mouse, so the game
   * underneath stays clickable. It can still be moved/resized in edit mode.
   */
  passThrough?: boolean;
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
