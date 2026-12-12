import type { GameId } from '@uberexile/domain';
import { MAP_MOD_SETS, MAP_MODS, MAP_QUANTITY_FILTER } from '@uberexile/domain/regex';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Input, Segmented } from '@/shared/ui';
import { MAP_SET_LABEL } from '../map-sets';
import { clampInt, modMark, toggleChip, toggleModMark } from '../selection';
import type { MapsState } from '../settings';
import { MapModRow } from './MapModRow';

export function modLabel(lines: readonly string[]): string {
  return lines.join(' / ');
}

const QUANTITY_CHIPS = [50, 70, 80, 90, 100, 120] as const;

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
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {sets.length > 1 && (
          <Segmented
            aria-label="Item type"
            value={state.set}
            onChange={(set) => onChange({ ...state, set, avoid: [], want: [] })}
            options={sets.map((set) => ({ value: set, label: MAP_SET_LABEL[set] }))}
          />
        )}
        <span className="flex items-center gap-2">
          <span className="text-muted">Wanted mods:</span>
          <Segmented
            aria-label="Wanted mods mode"
            value={state.wantMode}
            onChange={(wantMode) => onChange({ ...state, wantMode })}
            options={[
              { value: 'all', label: 'all of them', title: 'AND: the map has every wanted mod' },
              { value: 'any', label: 'at least one', title: 'OR: the map has any wanted mod' },
            ]}
          />
        </span>
        {MAP_QUANTITY_FILTER[game] && (
          <span className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-muted">Quantity ≥</span>
            {QUANTITY_CHIPS.map((q) => (
              <Button
                key={q}
                variant={state.minQuantity === q ? 'primary' : 'ghost'}
                aria-pressed={state.minQuantity === q}
                className="px-2 py-1"
                onClick={() =>
                  onChange({ ...state, minQuantity: toggleChip(state.minQuantity, q) })
                }
              >
                {q}%
              </Button>
            ))}
            <Input
              width="w-20"
              type="number"
              min={0}
              max={999}
              aria-label="Custom minimum quantity"
              value={state.minQuantity || ''}
              placeholder="other"
              onChange={(e) =>
                onChange({ ...state, minQuantity: clampInt(e.target.value, 0, 999) })
              }
            />
          </span>
        )}
      </div>

      <div className="flex shrink-0 gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
          <Input
            className="pl-8"
            aria-label="Filter mods"
            placeholder="Filter mods…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <Button onClick={() => onChange({ ...state, avoid: [], want: [] })}>Clear</Button>
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {shown.map((m) => (
          <MapModRow
            key={m.id}
            label={modLabel(m.lines)}
            mark={modMark(state, m.id)}
            onMark={(mark) => onChange(toggleModMark(state, m.id, mark))}
          />
        ))}
        {shown.length === 0 && (
          <li className="p-4 text-center text-sm text-muted">No mod matches “{filter}”.</li>
        )}
      </ul>
    </div>
  );
}
