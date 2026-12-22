// The options of each export, in the card under the images list.
import { Select } from '@/shared/ui';
import type { ExportContext } from '../exports/context';
import { dayKey, MAP_WORDS, timeOfDay, weekdayDate } from '../exports/format';
import { recapCharacters, recapLeague } from '../exports/league';
import { earlierSessions } from '../exports/session';
import type { ExportSettings } from '../settings';
import { CampaignOptions } from './CampaignOptions';
import { Choice, DayRange, Option, Sections } from './controls';

type Update = (patch: Partial<ExportSettings>) => void;

export interface Props {
  settings: ExportSettings;
  update: Update;
  ctx: ExportContext;
}

/** Fills an empty custom range with the last 7 days so the pickers start somewhere useful. */
const customDefaults = (o: { from: string; to: string }, now: number) => ({
  from: o.from || dayKey(now - 6 * 86_400_000),
  to: o.to || dayKey(now),
});

function TradeOptions({ settings, update, ctx }: Props) {
  const o = settings.trade;
  const set = (patch: Partial<typeof o>) => update({ trade: { ...o, ...patch } });
  return (
    <>
      <Choice
        label="Time range"
        menu
        value={o.range}
        onChange={(range) =>
          set(range === 'custom' ? { range, ...customDefaults(o, ctx.now) } : { range })
        }
        options={[
          { value: 'today', label: 'Today' },
          { value: 'session', label: 'Session' },
          { value: '7d', label: '7 days' },
          { value: 'league', label: 'League' },
          { value: 'custom', label: 'Custom' },
        ]}
      />
      {o.range === 'custom' && <DayRange from={o.from} to={o.to} onChange={set} />}
      <Choice
        label="Trades"
        value={o.side}
        onChange={(side) => set({ side })}
        options={[
          { value: 'sold', label: 'Sold' },
          { value: 'bought', label: 'Bought' },
          { value: 'all', label: 'Both' },
        ]}
      />
      <Sections
        label="Show"
        value={o.sections}
        onChange={(sections) => set({ sections })}
        options={[
          { value: 'totals', label: 'Totals' },
          { value: 'days', label: 'Per-day chart' },
          { value: 'top', label: 'Top items' },
        ]}
      />
      {o.sections.includes('top') && (
        <Choice
          label="Top items by"
          value={o.topBy}
          onChange={(topBy) => set({ topBy })}
          options={[
            { value: 'price', label: 'Price' },
            { value: 'newest', label: 'Newest' },
          ]}
        />
      )}
    </>
  );
}

function SessionOptions({ settings, update, ctx }: Props) {
  const o = settings.session;
  const set = (patch: Partial<typeof o>) => update({ session: { ...o, ...patch } });
  const earlier = earlierSessions(ctx);
  return (
    <>
      <Choice
        label="Session"
        value={o.which}
        onChange={(which) =>
          set(
            which === 'pick' && o.picked === null
              ? { which, picked: earlier[0]?.startedAt ?? null }
              : { which },
          )
        }
        options={[
          { value: 'current', label: 'Current' },
          { value: 'previous', label: 'Previous' },
          { value: 'pick', label: 'Pick one' },
        ]}
      />
      {o.which === 'pick' && (
        <Select
          size="sm"
          aria-label="Earlier session"
          value={o.picked ?? ''}
          disabled={earlier.length === 0}
          onChange={(e) => set({ picked: Number(e.currentTarget.value) })}
        >
          {earlier.length === 0 && <option value="">No earlier sessions</option>}
          {earlier.slice(0, 50).map((s) => (
            <option key={s.startedAt} value={s.startedAt}>
              {weekdayDate(s.startedAt)} · {timeOfDay(s.startedAt)} – {timeOfDay(s.lastEventAt)}
            </option>
          ))}
        </Select>
      )}
      <Sections
        label="Show"
        value={o.sections}
        onChange={(sections) => set({ sections })}
        options={[
          { value: 'numbers', label: 'Numbers' },
          { value: 'runs', label: 'Run strip' },
          { value: 'trades', label: 'Trades' },
          { value: 'character', label: 'Character' },
        ]}
      />
    </>
  );
}

function MapsOptions({ settings, update, ctx }: Props) {
  const o = settings.maps;
  const set = (patch: Partial<typeof o>) => update({ maps: { ...o, ...patch } });
  const words = MAP_WORDS[ctx.game];
  return (
    <>
      <Choice
        label="Time range"
        menu
        value={o.range}
        onChange={(range) =>
          set(range === 'custom' ? { range, ...customDefaults(o, ctx.now) } : { range })
        }
        options={[
          { value: 'session', label: 'Session' },
          { value: '7d', label: '7 days' },
          { value: 'league', label: 'League' },
          { value: 'custom', label: 'Custom' },
        ]}
      />
      {o.range === 'custom' && <DayRange from={o.from} to={o.to} onChange={set} />}
      <Choice
        label="Chart"
        value={o.chart}
        onChange={(chart) => set({ chart })}
        options={[
          { value: 'days', label: `${words.title} per day` },
          { value: 'times', label: 'Run times' },
        ]}
      />
      <Choice
        label="List"
        value={o.list}
        onChange={(list) => set({ list })}
        options={[
          { value: 'most', label: `Most run ${words.many}` },
          { value: 'fastest', label: 'Fastest runs' },
          { value: 'deaths', label: 'Deaths' },
        ]}
      />
    </>
  );
}

function HotkeysOptions({ settings, update }: Props) {
  const o = settings.hotkeys;
  const set = (patch: Partial<typeof o>) => update({ hotkeys: { ...o, ...patch } });
  return (
    <>
      <Sections
        label="Include"
        value={o.include}
        onChange={(include) => set({ include })}
        options={[
          { value: 'tools', label: 'Tool keys' },
          { value: 'commands', label: 'Chat commands' },
        ]}
      />
      <Choice
        label="Layout"
        value={o.layout}
        onChange={(layout) => set({ layout })}
        options={[
          { value: 'tool', label: 'By tool' },
          { value: 'list', label: 'One list' },
        ]}
      />
    </>
  );
}

function LeagueOptions({ settings, update, ctx }: Props) {
  const o = settings.league;
  const set = (patch: Partial<typeof o>) => update({ league: { ...o, ...patch } });
  const league = recapLeague(ctx, o.which);
  const characters = league ? recapCharacters(ctx, league) : [];
  const name = (c: (typeof characters)[number]) =>
    ctx.show.characterNames
      ? c.name
      : [c.characterClass, c.level && `Lv ${c.level}`].filter(Boolean).join(' ') || c.name;
  return (
    <>
      <Choice
        label="League"
        value={o.which}
        onChange={(which) => set({ which, character: null })}
        options={[
          { value: 'current', label: 'Current' },
          { value: 'last', label: 'Last league' },
        ]}
      />
      <Option label="Characters">
        <Select
          size="sm"
          aria-label="Characters"
          value={characters.some((c) => c.name === o.character) ? (o.character ?? '') : ''}
          onChange={(e) => set({ character: e.currentTarget.value || null })}
        >
          <option value="">All characters</option>
          {characters.map((c) => (
            <option key={c.name} value={c.name}>
              {name(c)}
            </option>
          ))}
        </Select>
      </Option>
      <Sections
        label="Show"
        value={o.sections}
        onChange={(sections) => set({ sections })}
        options={[
          { value: 'totals', label: 'Totals' },
          { value: 'weeks', label: 'Per week' },
          { value: 'highlights', label: 'Highlights' },
          { value: 'trades', label: 'Trades' },
        ]}
      />
    </>
  );
}

export function ExportOptions(props: Props) {
  switch (props.settings.pick) {
    case 'trade':
      return <TradeOptions {...props} />;
    case 'session':
      return <SessionOptions {...props} />;
    case 'maps':
      return <MapsOptions {...props} />;
    case 'hotkeys':
      return <HotkeysOptions {...props} />;
    case 'league':
      return <LeagueOptions {...props} />;
    case 'campaign-run':
      return <CampaignOptions {...props} />;
  }
}
