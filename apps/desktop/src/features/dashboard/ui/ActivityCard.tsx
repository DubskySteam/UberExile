// Activity card: this session's map runs or recent zones, one at a time; the list
// scrolls inside the card so the page never scrolls.
import type { SessionState } from '@uberexile/domain/session';
import { useFeatureSettings } from '@/core/settings';
import { formatDuration } from '@/shared/lib/time';
import { Card, Checkbox, cn, Segmented } from '@/shared/ui';
import { visibleZones } from '../format';
import { type ActivityTab, dashboardSettingsOwner } from '../settings';

const TABS = [
  { value: 'runs' as const, label: 'Map runs' },
  { value: 'zones' as const, label: 'Zones' },
];

export function ActivityCard({ session, now }: { session: SessionState; now: number }) {
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  return (
    <Card
      fill
      title="Activity"
      actions={
        <Segmented<ActivityTab>
          aria-label="Activity list"
          value={settings.activityTab}
          onChange={(activityTab) => update({ activityTab })}
          options={TABS}
        />
      }
    >
      {settings.activityTab === 'runs' ? (
        <MapRuns session={session} now={now} />
      ) : (
        <RecentZones session={session} />
      )}
    </Card>
  );
}

const rowClass = 'flex justify-between gap-2 rounded px-1.5 py-1 text-sm odd:bg-panel-2/40';

function MapRuns({ session, now }: { session: SessionState; now: number }) {
  const runs = [...session.maps].reverse();
  const currentStart =
    session.zone?.kind === 'map' ? session.maps[session.maps.length - 1]?.startedAt : undefined;
  if (runs.length === 0) return <p className="text-muted text-sm">No maps this session.</p>;
  return (
    <ul className="flex flex-col">
      {runs.map((m) => {
        const current = m.startedAt === currentStart;
        const live = current && session.zone ? now - session.zone.enteredAt : 0;
        return (
          <li key={m.startedAt} className={rowClass}>
            <span className="truncate">
              {m.name}
              {m.areaLevel !== null && <span className="text-muted"> · {m.areaLevel}</span>}
            </span>
            <span className={cn('font-mono', current ? 'text-accent' : 'text-muted')}>
              {formatDuration(m.activeMs + live)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function RecentZones({ session }: { session: SessionState }) {
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  const zones = visibleZones(session.recentZones, {
    hideouts: settings.hideHideouts,
    towns: settings.hideTowns,
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-3 text-muted text-xs">
        <HideToggle
          label="Hideouts"
          hidden={settings.hideHideouts}
          onChange={(v) => update({ hideHideouts: v })}
        />
        <HideToggle
          label="Towns"
          hidden={settings.hideTowns}
          onChange={(v) => update({ hideTowns: v })}
        />
      </div>
      {zones.length === 0 ? (
        <p className="text-muted text-sm">None yet.</p>
      ) : (
        <ul className="flex flex-col">
          {zones.map((z) => (
            <li key={`${z.enteredAt}-${z.name}`} className={rowClass}>
              <span className="truncate">{z.name}</span>
              <span className="font-mono text-muted">
                {formatDuration((z.leftAt ?? z.enteredAt) - z.enteredAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Checked = shown. */
function HideToggle({
  label,
  hidden,
  onChange,
}: {
  label: string;
  hidden: boolean;
  onChange: (hidden: boolean) => void;
}) {
  return (
    <Checkbox
      label={label}
      title={`Show ${label.toLowerCase()} in this list`}
      checked={!hidden}
      onChange={(e) => onChange(!e.target.checked)}
    />
  );
}
