// Small stash tab picture with the trade's cell lit; a click toggles the overlay highlight.
import type { GameId } from '@uberexile/domain';
import { stashCellRect, stashGridCells, stashTabKind } from '@uberexile/domain/stash';
import type { StashPosition } from '@uberexile/domain/whisper-trade';
import { Archive } from 'lucide-react';
import { cn } from '@/shared/ui';

interface Props {
  pos: StashPosition;
  game: GameId;
  quadTabs: readonly string[];
  active: boolean;
  onToggle(): void;
}

/** Side of the picture in px; quad tabs keep it and get smaller cells. */
const SIDE = 96;

export function MiniStash({ pos, game, quadTabs, active, onToggle }: Props) {
  const kind = stashTabKind(game, pos, quadTabs);
  const n = stashGridCells(game, kind);
  const cell = stashCellRect(game, kind, pos);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      title={active ? 'Hide stash highlight' : 'Highlight this cell over the stash'}
      className={cn(
        'flex shrink-0 flex-col items-center gap-1.5 rounded-lg border p-2 text-xs transition',
        active
          ? 'border-accent bg-accent/15 text-accent'
          : 'border-border bg-panel text-muted hover:border-accent/60 hover:text-accent',
      )}
    >
      <div
        aria-hidden="true"
        className="relative rounded-sm bg-bg"
        style={{
          width: SIDE,
          height: SIDE,
          backgroundImage:
            'linear-gradient(to right, var(--color-border) 1px, transparent 1px), linear-gradient(to bottom, var(--color-border) 1px, transparent 1px)',
          backgroundSize: `${SIDE / n}px ${SIDE / n}px`,
        }}
      >
        {cell && (
          <span
            className="absolute bg-accent"
            style={{
              left: cell.x * SIDE,
              top: cell.y * SIDE,
              width: Math.max(3, cell.size * SIDE),
              height: Math.max(3, cell.size * SIDE),
            }}
          />
        )}
      </div>
      <span className="flex max-w-36 items-center gap-1">
        <Archive className="size-3 shrink-0" />
        <span className="truncate">“{pos.tab}”</span>
      </span>
      <span>
        left {pos.left}, top {pos.top}
      </span>
    </button>
  );
}
