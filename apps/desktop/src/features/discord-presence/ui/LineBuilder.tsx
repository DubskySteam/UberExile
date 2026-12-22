// "Lines" card, top half: which parts go on each of the two lines, the league style and the timer.
import {
  formatLeague,
  type LeagueStyle,
  PRESENCE_PARTS,
  type PresenceFields,
  type PresencePart,
  type PresenceTimer,
  uniqueParts,
} from '@uberexile/domain/presence';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Checkbox, Segmented, Select } from '@/shared/ui';

type LineKey = 'details' | 'state';

const LINES: readonly { key: LineKey; label: string }[] = [
  { key: 'details', label: 'Line 1' },
  { key: 'state', label: 'Line 2' },
];

const PARTS: Record<PresencePart, { label: string; title?: string }> = {
  zone: { label: 'Zone' },
  areaLevel: { label: 'Area level', title: 'Not in towns and hideouts' },
  characterName: { label: 'Character name', title: 'Anyone who sees your profile sees it' },
  class: { label: 'Class' },
  level: { label: 'Level' },
  league: { label: 'League' },
  deaths: { label: 'Deaths', title: 'Deaths this session' },
};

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

/** Example league for the style tooltip when none is selected yet. */
const EXAMPLE_LEAGUE = 'Hardcore Covens';

function Chip({
  part,
  onRemove,
  children,
}: {
  part: PresencePart;
  onRemove: () => void;
  children?: ReactNode;
}) {
  const { label, title } = PARTS[part];
  return (
    <span
      title={title}
      className="inline-flex h-7 items-center gap-1.5 rounded border border-border bg-panel-2 pr-1 pl-2.5 text-sm"
    >
      {label}
      {children}
      <button
        type="button"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
        className="rounded p-0.5 text-muted hover:text-text"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}

export function LineBuilder({
  show,
  league,
  onChange,
}: {
  show: PresenceFields;
  league: string | null;
  onChange: (show: PresenceFields) => void;
}) {
  const used = new Set([...show.details, ...show.state]);
  const unused = PRESENCE_PARTS.filter((p) => !used.has(p));
  const leagueTitle = (style: LeagueStyle) =>
    league ? formatLeague(league, style, show.ssf) : formatLeague(EXAMPLE_LEAGUE, style, show.ssf);
  const set = (key: LineKey, parts: PresencePart[]) => onChange({ ...show, [key]: parts });

  return (
    <div className="flex flex-col gap-3 text-sm">
      {LINES.map(({ key, label }) => (
        <div key={key} className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">{label}</span>
          <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border border-border bg-bg p-2">
            {uniqueParts(show[key]).map((part) => (
              <Chip
                key={part}
                part={part}
                onRemove={() =>
                  set(
                    key,
                    show[key].filter((p) => p !== part),
                  )
                }
              >
                {part === 'league' && (
                  <Select
                    size="sm"
                    aria-label="League style"
                    title={leagueTitle(show.leagueStyle)}
                    value={show.leagueStyle}
                    onChange={(e) =>
                      onChange({ ...show, leagueStyle: e.target.value as LeagueStyle })
                    }
                  >
                    {LEAGUE_STYLES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Chip>
            ))}
            {unused.length > 0 && (
              <Select
                size="sm"
                aria-label={`Add to ${label}`}
                className="border-dashed text-accent"
                value=""
                onChange={(e) => set(key, [...show[key], e.target.value as PresencePart])}
              >
                <option value="">+ Add</option>
                {unused.map((p) => (
                  <option key={p} value={p}>
                    {PARTS[p].label}
                  </option>
                ))}
              </Select>
            )}
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">
        {unused.length > 0
          ? `Not used: ${unused.map((p) => PARTS[p].label).join(' · ')}.`
          : 'Every part is on a line.'}{' '}
        Parts with nothing to show are left out, like the area level in town.
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="flex items-center gap-2">
          <span className="w-14 text-muted">Timer</span>
          <Segmented<PresenceTimer>
            aria-label="Presence timer"
            value={show.timer}
            onChange={(timer) => onChange({ ...show, timer })}
            options={TIMERS}
          />
        </span>
        <Checkbox
          size="sm"
          disabled={!used.has('league')}
          title="SSF leagues are not in the trade league list, so tick this if you play one"
          checked={show.ssf}
          onChange={(e) => onChange({ ...show, ssf: e.target.checked })}
          label="I play SSF"
        />
      </div>
    </div>
  );
}
