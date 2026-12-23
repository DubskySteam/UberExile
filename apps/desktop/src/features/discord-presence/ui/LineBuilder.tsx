// "Lines" card: the parts of each presence line in the player's order, with how the line reads,
// the parts not shown, and the league style, timer and SSF under them. Parts move by drag and
// drop or with the ‹ › buttons (keyboard reachable); "+ Add" puts a part at the end of a line.
import { GAME_LABEL, type GameId } from '@uberexile/domain';
import {
  formatLeague,
  type LeagueStyle,
  PRESENCE_PARTS,
  type PresenceFields,
  type PresenceInput,
  type PresencePart,
  type PresenceTimer,
  presenceLine,
} from '@uberexile/domain/presence';
import { type DragEvent, useState } from 'react';
import { Checkbox, cn, Segmented, Select } from '@/shared/ui';
import { type LineKey, movePart, placePart } from '../line-edit';
import { PART_INFO, PART_MIME, PartChip, PoolChip } from './PartChip';

const LINES: readonly { key: LineKey; label: string; empty(game: GameId): string }[] = [
  { key: 'details', label: 'Line 1', empty: (game) => `Empty: shows ${GAME_LABEL[game]}` },
  { key: 'state', label: 'Line 2', empty: () => 'Empty: this line is left out' },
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

const dropped = (e: DragEvent): PresencePart | null => {
  const part = e.dataTransfer.getData(PART_MIME);
  return (PRESENCE_PARTS as readonly string[]).includes(part) ? (part as PresencePart) : null;
};

export function LineBuilder({
  show,
  input,
  game,
  disabled,
  onChange,
}: {
  show: PresenceFields;
  input: PresenceInput;
  game: GameId;
  /** While the presence is off: nothing moves (the fieldset around disables the controls). */
  disabled: boolean;
  onChange: (show: PresenceFields) => void;
}) {
  const [dragging, setDragging] = useState<PresencePart | null>(null);
  const used = new Set([...show.details, ...show.state]);
  const unused = PRESENCE_PARTS.filter((p) => !used.has(p));
  const league = input.league ?? EXAMPLE_LEAGUE;

  /** Drop handler: the dragged part goes to line `to` before `before` (null: off the lines). */
  const drop = (e: DragEvent, to: LineKey | null, before: PresencePart | null = null) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(null);
    const part = dropped(e);
    if (part && !disabled) onChange(placePart(show, part, to, before));
  };
  const target = dragging ? 'border-accent/55' : 'border-border';
  const onDrag = disabled ? null : setDragging;

  return (
    <div className="flex min-h-full flex-col gap-3 text-sm">
      {LINES.map(({ key, label, empty }) => {
        const parts = show[key];
        const reads = presenceLine(parts, input, show);
        return (
          <div key={key} className="flex flex-col gap-1.5">
            <p className="flex min-w-0 items-baseline gap-2.5">
              <span className="text-[11px] tracking-[0.1em] text-muted uppercase">{label}</span>
              <span className="min-w-0 truncate text-xs text-soft" title={reads || undefined}>
                {parts.length === 0
                  ? empty(game)
                  : reads
                    ? `Reads as: ${reads}`
                    : 'Nothing to show yet'}
              </span>
            </p>
            <section
              aria-label={label}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => drop(e, key)}
              className={cn(
                'flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border bg-bg/60 p-1.5 transition',
                target,
              )}
            >
              {parts.map((part, i) => (
                <PartChip
                  key={part}
                  part={part}
                  place={i + 1}
                  first={i === 0}
                  last={i === parts.length - 1}
                  onMove={(step) => onChange(movePart(show, key, part, step))}
                  onRemove={() => onChange(placePart(show, part, null))}
                  onDrag={onDrag}
                  onDropHere={(e, after) => drop(e, key, after ? (parts[i + 1] ?? null) : part)}
                />
              ))}
              {unused.length > 0 && (
                <Select
                  size="sm"
                  aria-label={`Add to ${label}`}
                  className="w-[5.5rem] border-dashed text-accent"
                  value=""
                  onChange={(e) => onChange(placePart(show, e.target.value as PresencePart, key))}
                >
                  <option value="">+ Add</option>
                  {unused.map((p) => (
                    <option key={p} value={p}>
                      {PART_INFO[p].label}
                    </option>
                  ))}
                </Select>
              )}
            </section>
          </div>
        );
      })}
      <section
        aria-label="Not shown"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => drop(e, null)}
        className={cn(
          'flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-dashed px-1.5 py-1',
          dragging ? target : 'border-transparent',
        )}
      >
        <span className="mr-1 text-[11px] tracking-[0.1em] text-muted uppercase">Not shown</span>
        {unused.map((p) => (
          <PoolChip key={p} part={p} onDrag={onDrag} />
        ))}
        <span className="text-xs text-muted">
          {unused.length > 0 ? 'drag one into a line' : 'drop a part here to hide it'}
        </span>
      </section>
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3">
        <span className="flex items-center gap-2">
          <span className="text-soft">League as</span>
          <Segmented<LeagueStyle>
            aria-label="League style"
            value={show.leagueStyle}
            onChange={(leagueStyle) => onChange({ ...show, leagueStyle })}
            options={LEAGUE_STYLES.map((o) => ({
              ...o,
              title: formatLeague(league, o.value, show.ssf),
            }))}
          />
        </span>
        <span className="flex items-center gap-2">
          <span className="text-soft">Timer</span>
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
        <Checkbox
          size="sm"
          title="While Campaign Splits times a run: its category, act, gap to your best run and clock"
          checked={show.campaignRun}
          onChange={(e) => onChange({ ...show, campaignRun: e.target.checked })}
          label="A campaign run takes the whole presence"
        />
      </div>
    </div>
  );
}
