// Pages with tabs or states get extra page checks: `?page=<variant id>` opens the page with the
// feature settings that pick the tab (and runs `start`), and `previewPages()` lists the variant
// like a page in the scenarios it is for.
import { useNav } from '@/core/nav';
import { SESSION_STATS } from '@/features/dashboard/session-widget';
import { dashboardSettingsOwner } from '@/features/dashboard/settings';
import { tradeSettingsOwner } from '@/features/trade-manager/settings';
import { copyShowcaseRare } from './showcase';

interface Owner<T> {
  id: string;
  settings: { version: number; defaults: T };
}

export interface PageVariant {
  page: string;
  settings?: { owner: Owner<object>; value: object };
  /** Scenarios to check it in; all when omitted. */
  scenarios?: readonly string[];
  /** Runs after boot (the page check's clock is fake, so timers run as the scenario settles). */
  start?: () => void;
}

export const PAGE_VARIANTS: Record<string, PageVariant> = {
  'trade-manager-history': {
    page: 'trade-manager',
    settings: { owner: tradeSettingsOwner, value: { pageTab: 'history' } },
  },
  // A rare with its search filters and listings (the fake market answers only in showcase).
  'item-inspector-rare': {
    page: 'item-inspector',
    scenarios: ['showcase'],
    start: () => setTimeout(copyShowcaseRare, 2_000),
  },
  // The zone and session widget's options with its live preview, both layouts.
  'settings-dashboard': {
    page: 'settings',
    scenarios: ['showcase', 'poe2'],
    start: () => useNav.getState().go('settings', 'dashboard'),
  },
  'settings-dashboard-vertical': {
    page: 'settings',
    scenarios: ['showcase'],
    settings: {
      owner: dashboardSettingsOwner,
      value: { widgetLayout: 'vertical', widgetStats: [...SESSION_STATS] },
    },
    start: () => useNav.getState().go('settings', 'dashboard'),
  },
};

/** Variant ids to check in `scenario`. */
export const variantIds = (scenario: string): string[] =>
  Object.entries(PAGE_VARIANTS)
    .filter(([, v]) => !v.scenarios || v.scenarios.includes(scenario))
    .map(([id]) => id);

type StoredFeatures = Record<string, { version: number; value: object }>;

/** `features` with the variant's settings applied over what is already stored for its feature. */
export function withVariant(
  features: StoredFeatures,
  variant: PageVariant | undefined,
): StoredFeatures {
  if (!variant?.settings) return features;
  const { owner, value } = variant.settings;
  const prev = features[owner.id]?.value ?? owner.settings.defaults;
  return {
    ...features,
    [owner.id]: { version: owner.settings.version, value: { ...prev, ...value } },
  };
}
