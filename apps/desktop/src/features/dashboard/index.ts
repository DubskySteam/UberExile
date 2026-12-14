import { Gauge } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { appDeps } from './deps';
import { ID } from './id';
import { activateMapRuns } from './map-runs-store';
import { overlay } from './overlay';
import { type DashboardSettings, dashboardSettings } from './settings';
import { DashboardPage } from './ui/Page';
import { SessionActions } from './ui/SessionActions';

export const dashboard: FeatureDefinition<DashboardSettings> = {
  id: ID,
  title: 'Dashboard',
  icon: Gauge,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'in-game',
  Page: DashboardPage,
  HeaderActions: SessionActions,
  settings: dashboardSettings,
  overlayWidgets: overlay.overlayWidgets,
  // The session itself is tracked by the app; the dashboard records map runs from it.
  activate: (ctx) => activateMapRuns(ctx, appDeps),
};
