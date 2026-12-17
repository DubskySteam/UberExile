// Every overlay widget in the registry, published at boot for the widget manager:
// features can't import the registry, so core holds the list.
import type { ComponentType } from 'react';
import { create } from 'zustand';
import type { KeyedWidget } from './layout';
import type { WidgetSettings } from './types';

export interface OverlayWidgetCatalog {
  widgets: KeyedWidget[];
  /** Feature id → feature title (group heading). */
  groups: Record<string, string>;
  /** Feature id → its sidebar icon. */
  icons: Record<string, ComponentType<{ className?: string }>>;
  /** Widget key → its own options, for widgets that have any. */
  settings: Record<string, WidgetSettings>;
}

export const useOverlayWidgetCatalog = create<OverlayWidgetCatalog>(() => ({
  widgets: [],
  groups: {},
  icons: {},
  settings: {},
}));
