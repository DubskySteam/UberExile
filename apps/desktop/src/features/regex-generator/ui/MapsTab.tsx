// Maps tab, the main card: the mod set and AND / OR in the header, a filter, the quantity minimum
// (PoE1), then every mod with its avoid · either · want switch.
import type { GameId } from '@uberexile/domain';
import { MAP_MOD_SETS, MAP_MODS, MAP_QUANTITY_FILTER } from '@uberexile/domain/regex';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Input, Segmented } from '@/shared/ui';
import { MAP_SET_LABEL } from '../map-sets';
import { clampInt, modMark, setModMark, toggleChip } from '../selection';
import type { MapsState } from '../settings';
import { MapModRow } from './MapModRow';

export function modLabel(lines: readonly string[]): string {
  return lines.join(' / ');
}

const QUANTITY_CHIPS = [50, 70, 80, 90, 100, 120] as const;

function Quantity({ state, onChange }: { state: MapsState; onChange: (s: MapsState) => void }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1 text-[13px]">
      <span className="mr-1.5 text-muted">Item Quantity at least</span>
      {QUANTITY_CHIPS.map((q) => (
        <Button
          key={q}
          variant={state.minQuantity === q ? 'primary' : 'ghost'}
          aria-pressed={state.minQuantity === q}
          className="px-2 py-0.5 text-xs"
          onClick={() => onChange({ ...state, minQuantity: toggleChip(state.minQuantity, q) })}
        >
          {q}%
        </Button>
      ))}
      <Input
        width="w-20"
        size="sm"
        type="number"
        min={0}
        max={999}
        aria-label="Custom minimum quantity"
        value={state.minQuantity || ''}
        placeholder="other"
        onChange={(e) => onChange({ ...state, minQuantity: clampInt(e.target.value, 0, 999) })}
      />
    </div>
  );
}

export function MapsTab({
  game,
  state,
  onChange,
}: {
  game: GameId;
  state: MapsState;
  onChange: (next: MapsState) => void;
}) {
  const [filter, setFilter] = useState('');
  const mods = MAP_MODS[state.set];
  const sets = MAP_MOD_SETS[game];
  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? mods.filter((m) => modLabel(m.lines).toLowerCase().includes(f)) : mods;
  }, [mods, filter]);
  const picked = state.avoid.length + state.want.length;
  return (
    <Card
      fill
      aria-label="Map mods"
      className="min-h-0 flex-1"
      title="Map mods"
      actions={
        <span className="flex items-center gap-2">
          {sets.length > 1 && (
            <Segmented
              aria-label="Item type"
              value={state.set}
              onChange={(set) => onChange({ ...state, set, avoid: [], want: [] })}
              options={sets.map((set) => ({ value: set, label: MAP_SET_LABEL[set] }))}
            />
          )}
          <Segmented
            aria-label="Wanted mods"
            value={state.wantMode}
            onChange={(wantMode) => onChange({ ...state, wantMode })}
            options={[
              { value: 'all', label: 'Want all', title: 'The map has every wanted mod' },
              { value: 'any', label: 'Want one', title: 'The map has at least one wanted mod' },
            ]}
          />
        </span>
      }
    >
      <div className="flex h-full min-h-0 flex-col gap-2.5">
        <div className="flex shrink-0 gap-2">
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              className="pl-8"
              aria-label="Filter mods"
              placeholder="Filter mods"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <Button
            disabled={picked === 0}
            onClick={() => onChange({ ...state, avoid: [], want: [] })}
          >
            Clear
          </Button>
        </div>
        {MAP_QUANTITY_FILTER[game] && <Quantity state={state} onChange={onChange} />}
        <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto pr-1">
          {shown.map((m) => (
            <MapModRow
              key={m.id}
              label={modLabel(m.lines)}
              mark={modMark(state, m.id)}
              onMark={(mark) => onChange(setModMark(state, m.id, mark))}
            />
          ))}
          {shown.length === 0 && (
            <li className="p-4 text-center text-sm text-muted">No mod matches “{filter}”.</li>
          )}
        </ul>
      </div>
    </Card>
  );
}
