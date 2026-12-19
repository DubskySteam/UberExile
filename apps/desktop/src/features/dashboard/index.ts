import { Gauge } from 'lucide-react';
import { registerLeagueData } from '@/core/data/main';
import { publishExportData } from '@/core/export/main';
import type { FeatureDefinition } from '@/core/feature';
import { appDeps, widgetDeps } from './deps';
import { ID } from './id';
import { activateMapRuns, mapRuns, mapRunsLeagueData } from './map-runs-store';
import { overlay } from './overlay';
import { type DashboardSettings, dashboardSettings } from './settings';
import { DashboardPage } from './ui/Page';
import { SessionActions } from './ui/SessionActions';
import { sessionWidgetSettings } from './ui/WidgetSettings';
import { activateWidgetSync } from './widget-store';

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
  widgetSettings: { 'zone-timer': sessionWidgetSettings },
  // The session itself is tracked by the app; the dashboard records map runs from it and keeps
  // the overlay widget's settings and character level in step.
  activate: (ctx) => {
    const stopRuns = activateMapRuns(ctx, appDeps);
    const stopWidget = activateWidgetSync(ctx, widgetDeps);
    const stopExport = publishExportData('mapHistory', mapRuns);
    const stopLeagueData = registerLeagueData(mapRunsLeagueData(mapRuns));
    return () => {
      stopRuns();
      stopWidget();
      stopExport();
      stopLeagueData();
    };
  },
};
