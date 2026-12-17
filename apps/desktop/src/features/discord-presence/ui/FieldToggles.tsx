// "Show" card: which fields the presence includes + league style and SSF.
import {
  formatLeague,
  type LeagueStyle,
  type PresenceFields,
  type PresenceTimer,
} from '@uberexile/domain/presence';
import { Fragment } from 'react';
import { Checkbox, Segmented } from '@/shared/ui';

type FlagKey =
  | 'zone'
  | 'areaLevel'
  | 'character'
  | 'characterName'
  | 'league'
  | 'deaths'
  | 'websiteButton';

const FLAGS: readonly { key: FlagKey; label: string; hint?: string }[] = [
  { key: 'zone', label: 'Zone' },
  { key: 'areaLevel', label: 'Area level', hint: 'not in towns and hideouts' },
  { key: 'character', label: 'Class and level' },
  { key: 'characterName', label: 'Character name', hint: 'anyone who sees your profile sees it' },
  { key: 'league', label: 'League' },
  { key: 'deaths', label: 'Deaths this session' },
  {
    key: 'websiteButton',
    label: '"Visit website" button',
    hint: 'opens the UberExile website',
  },
];

const TIMERS: readonly { value: PresenceTimer; label: string; title: string }[] = [
  { value: 'zone', label: 'Zone', title: 'Time in the current zone' },
  { value: 'session', label: 'Session', title: 'Time since UberExile started' },
  { value: 'off', label: 'Off', title: 'No timer' },
];

const LEAGUE_STYLES: readonly { value: LeagueStyle; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'short', label: 'Short' },
  { value: 'mode', label: 'Mode' },
];

/** Example league for the style tooltips when none is selected yet. */
const EXAMPLE_LEAGUE = 'Hardcore Covens';

export function FieldToggles({
  show,
  league,
  onChange,
}: {
  show: PresenceFields;
  league: string | null;
  onChange: (show: PresenceFields) => void;
}) {
  const styles = LEAGUE_STYLES.map((o) => ({
    ...o,
    title: league
      ? formatLeague(league, o.value, show.ssf)
      : `e.g. ${formatLeague(EXAMPLE_LEAGUE, o.value, show.ssf)}`,
  }));
  return (
    <div className="flex flex-col gap-2 text-sm">
      {FLAGS.map(({ key, label, hint }) => (
        <Fragment key={key}>
          <Checkbox
            checked={show[key]}
            disabled={key === 'areaLevel' && !show.zone}
            onChange={(e) => onChange({ ...show, [key]: e.target.checked })}
            label={
              <>
                {label}
                {hint && <span className="ml-1 text-xs text-muted">({hint})</span>}
              </>
            }
          />
          {key === 'league' && (
            <fieldset
              disabled={!show.league}
              className="m-0 flex flex-wrap items-center gap-3 border-0 p-0 pl-6 disabled:opacity-50"
            >
              <Segmented<LeagueStyle>
                aria-label="League style"
                value={show.leagueStyle}
                onChange={(leagueStyle) => onChange({ ...show, leagueStyle })}
                options={styles}
              />
              <Checkbox
                title="SSF leagues are not in the trade league list, so tick this if you play one"
                checked={show.ssf}
                onChange={(e) => onChange({ ...show, ssf: e.target.checked })}
                label="I play SSF"
              />
            </fieldset>
          )}
        </Fragment>
      ))}
      <div className="mt-1 flex items-center gap-2">
        <span className="text-muted">Timer</span>
        <Segmented<PresenceTimer>
          aria-label="Presence timer"
          value={show.timer}
          onChange={(timer) => onChange({ ...show, timer })}
          options={TIMERS}
        />
      </div>
    </div>
  );
}
