// The zone and session widget's options on the Overlays page: its layout and stats, a live
// preview drawn from the current session, and the one-line summary for the widget list.

import { displayedCharacter, lastCharacterStore, sessionStore } from '@/core/session/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import type { WidgetSettings } from '@/core/widgets';
import { useNow } from '@/shared/lib/use-now';
import { Button, Checkbox, Segmented } from '@/shared/ui';
import {
  DEFAULT_WIDGET_STATS,
  orderStats,
  SESSION_STATS,
  statLabel,
  type WidgetLayout,
  widgetView,
} from '../session-widget';
import { dashboardSettingsOwner } from '../settings';
import { SessionWidgetView } from './widgets/SessionWidgetView';

function Options() {
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  const game = useSettings((s) => s.settings.game);
  const picked = settings.widgetStats;
  const toggle = (id: (typeof SESSION_STATS)[number], on: boolean) =>
    update({ widgetStats: orderStats(on ? [...picked, id] : picked.filter((p) => p !== id)) });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="w-14 text-muted">Layout</span>
        <Segmented<WidgetLayout>
          aria-label="Widget layout"
          value={settings.widgetLayout}
          onChange={(widgetLayout) => update({ widgetLayout })}
          options={[
            { value: 'horizontal', label: 'Horizontal', title: 'Grows to the right' },
            { value: 'vertical', label: 'Vertical', title: 'Grows down' },
          ]}
        />
        <Button
          className="ml-auto px-2 py-1 text-xs"
          onClick={() =>
            update({ widgetStats: [...DEFAULT_WIDGET_STATS], widgetLayout: 'horizontal' })
          }
        >
          Reset to defaults
        </Button>
      </div>
      {/* Two columns, filled top to bottom, so the order reads down the left column first. */}
      <div
        className="grid grid-flow-col grid-cols-2 gap-x-4 gap-y-1.5"
        style={{ gridTemplateRows: `repeat(${Math.ceil(SESSION_STATS.length / 2)}, auto)` }}
      >
        {SESSION_STATS.map((id) => (
          <Checkbox
            key={id}
            label={statLabel(id, game)}
            checked={picked.includes(id)}
            onChange={(e) => toggle(id, e.target.checked)}
          />
        ))}
      </div>
    </div>
  );
}

function Preview() {
  const [settings] = useFeatureSettings(dashboardSettingsOwner);
  const game = useSettings((s) => s.settings.game);
  const session = sessionStore.useStore();
  const stored = lastCharacterStore.useStore((s) => s.value);
  const now = useNow();
  if (settings.widgetStats.length === 0) {
    return <p className="text-xs text-muted">Nothing picked: the widget stays hidden.</p>;
  }
  const level = displayedCharacter(session, stored, game)?.character.level ?? null;
  const view = widgetView({ session, level, stats: settings.widgetStats, game }, now);
  return (
    <div className="overflow-hidden rounded-md bg-bg p-3">
      <SessionWidgetView view={view} layout={settings.widgetLayout} />
    </div>
  );
}

function Summary() {
  const [settings] = useFeatureSettings(dashboardSettingsOwner);
  const n = settings.widgetStats.length;
  if (n === 0) return <>Nothing picked</>;
  return (
    <>
      {n} {n === 1 ? 'stat' : 'stats'} · {settings.widgetLayout}
    </>
  );
}

export const sessionWidgetSettings: WidgetSettings = { Options, Preview, Summary };
