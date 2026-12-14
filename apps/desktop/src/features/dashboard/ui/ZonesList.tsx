// Zones view of the run log card: recently left zones, hideouts and towns optional.
import type { SessionState } from '@uberexile/domain/session';
import { useFeatureSettings } from '@/core/settings';
import { formatDuration } from '@/shared/lib/time';
import { Checkbox } from '@/shared/ui';
import { visibleZones } from '../format';
import { dashboardSettingsOwner } from '../settings';

export function ZonesList({ session }: { session: SessionState }) {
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
            <li
              key={`${z.enteredAt}-${z.name}`}
              className="flex justify-between gap-2 rounded px-2 py-1.5 text-sm odd:bg-panel-2/40"
            >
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
