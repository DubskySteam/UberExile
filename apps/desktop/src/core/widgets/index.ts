// Overlay-safe: widget definitions, layout maths and edit-mode helpers shared by both windows.
// The synced layout store that writes back to settings is main-window only, in
// `@/core/widgets/main`.
export { type OverlayWidgetCatalog, useOverlayWidgetCatalog } from './catalog';
export {
  layoutReducers,
  type MoveWidget,
  type PlaceWidget,
  resizeScale,
  resolutionKey,
  setPlacement,
  toFractions,
} from './edit';
export {
  clampScale,
  DEFAULT_WIDGET_POSITION,
  gatedFeatures,
  type KeyedWidget,
  keyWidgets,
  MAX_WIDGET_SCALE,
  MIN_WIDGET_OPACITY,
  MIN_WIDGET_SCALE,
  OVERLAY_LAYOUT_STORE,
  type OverlayLayoutState,
  type PlacedWidget,
  patchWidgetPrefs,
  placeInViewport,
  type RectLike,
  resolveWidgets,
  type Size,
  sameRegions,
  toHitRegions,
  type WidgetPlacement,
  type WidgetPrefs,
  widgetFeature,
} from './layout';
export type {
  FeatureOverlay,
  OverlayWidgetDefinition,
  WidgetPosition,
  WidgetProps,
  WidgetSettings,
  WidgetSize,
} from './types';
