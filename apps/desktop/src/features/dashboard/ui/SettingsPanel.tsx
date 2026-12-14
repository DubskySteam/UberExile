// Dashboard section on the Settings page: the zone and session overlay widget's layout and stats,
// with a live preview drawn from the current session.
import { useNav } from '@/core/nav';
import { displayedCharacter, lastCharacterStore, sessionStore } from '@/core/session/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { useNow } from '@/shared/lib/use-now';
import { Button, Card, Checkbox, Segmented } from '@/shared/ui';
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

export function DashboardSettingsPanel() {
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  const game = useSettings((s) => s.settings.game);
  const go = useNav((s) => s.go);
  const picked = settings.widgetStats;
  const toggle = (id: (typeof SESSION_STATS)[number], on: boolean) =>
    update({ widgetStats: orderStats(on ? [...picked, id] : picked.filter((p) => p !== id)) });
  return (
    <Card title="Zone and session widget">
      <div className="flex flex-col gap-3 text-sm">
        <p className="text-xs text-muted">
          What the overlay widget shows, in this order. Turn the widget itself on under{' '}
          <button
            type="button"
            className="text-accent underline-offset-2 hover:underline"
            onClick={() => go('overlays')}
          >
            Overlays
          </button>
          .
        </p>
        <div className="flex items-center gap-3">
          <span>Layout</span>
          <Segmented<WidgetLayout>
            aria-label="Widget layout"
            value={settings.widgetLayout}
            onChange={(widgetLayout) => update({ widgetLayout })}
            options={[
              { value: 'horizontal', label: 'Horizontal', title: 'Grows to the right' },
              { value: 'vertical', label: 'Vertical', title: 'Grows down' },
            ]}
          />
        </div>
        {/* Two columns, filled top to bottom, so the order reads down the left column first. */}
        <div
          className="grid max-w-xl grid-flow-col grid-cols-2 gap-x-4 gap-y-1.5"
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
        <div>
          <Button
            className="px-2 py-1 text-xs"
            onClick={() =>
              update({ widgetStats: [...DEFAULT_WIDGET_STATS], widgetLayout: 'horizontal' })
            }
          >
            Reset to defaults
          </Button>
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <span className="text-xs text-muted">Preview</span>
          <Preview />
        </div>
      </div>
    </Card>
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
    <div className="rounded-md bg-bg p-3">
      <SessionWidgetView view={view} layout={settings.widgetLayout} />
    </div>
  );
}
