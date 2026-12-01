// Every overlay widget in the registry, published at boot for the widget manager:
// features can't import the registry, so core holds the list.
import { create } from 'zustand';
import type { KeyedWidget } from './layout';

export interface OverlayWidgetCatalog {
  widgets: KeyedWidget[];
  /** Feature id → feature title (group heading). */
  groups: Record<string, string>;
}

export const useOverlayWidgetCatalog = create<OverlayWidgetCatalog>(() => ({
  widgets: [],
  groups: {},
}));
