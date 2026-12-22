// The Campaign run widget's options on the Overlays page: its shape, a live preview of the run in
// progress, and the one-line summary for the widget list.
import { useMemo } from 'react';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings } from '@/core/settings';
import type { WidgetSettings } from '@/core/widgets';
import { useNow } from '@/shared/lib/use-now';
import { Segmented } from '@/shared/ui';
import { splitsSettingsOwner, type WidgetLayout } from '../settings';
import { campaignZone } from '../view';
import { widgetState } from '../widget-sync';
import { FitWidth } from './FitWidth';
import { useLeagueRuns } from './use-runs';
import { SplitsWidgetView } from './widgets/SplitsWidgetView';

const LABEL: Record<WidgetLayout, string> = { stacked: 'Stacked', across: 'Across' };

function Options() {
  const [settings, update] = useFeatureSettings(splitsSettingsOwner);
  return (
    <div className="flex items-center gap-3">
      <span className="w-14 text-muted">Layout</span>
      <Segmented<WidgetLayout>
        aria-label="Widget layout"
        value={settings.widgetLayout}
        onChange={(widgetLayout) => update({ widgetLayout })}
        options={[
          { value: 'stacked', label: LABEL.stacked, title: 'One card with the last three acts' },
          { value: 'across', label: LABEL.across, title: 'One line' },
        ]}
      />
    </div>
  );
}

function Preview() {
  const { game, state, settings } = useLeagueRuns();
  const zone = sessionStore.useStore(campaignZone);
  const now = useNow();
  const widget = useMemo(
    () => widgetState(state, game, zone, settings.widgetLayout),
    [state, game, zone, settings.widgetLayout],
  );
  if (!widget.run) return <p className="text-xs text-muted">No run in progress.</p>;
  return (
    <div className="rounded-md bg-bg p-3">
      <FitWidth>
        <SplitsWidgetView state={widget} now={now} />
      </FitWidth>
    </div>
  );
}

function Summary() {
  const [settings] = useFeatureSettings(splitsSettingsOwner);
  return <>{LABEL[settings.widgetLayout]}</>;
}

export const splitsWidgetSettings: WidgetSettings = { Options, Preview, Summary };
