// "Where it is": the stash tab drawn cell by cell with the trade's cell lit, its tab and cell, and
// the button that toggles the highlight over the stash in the game.
import type { GameId } from '@uberexile/domain';
import { stashCellRect, stashGridCells, stashTabKind } from '@uberexile/domain/stash';
import type { StashPosition } from '@uberexile/domain/whisper-trade';
import type { ReactNode } from 'react';
import { Button, Card, CardTitle, cn } from '@/shared/ui';

interface Props {
  pos: StashPosition;
  item: string;
  game: GameId;
  quadTabs: readonly string[];
  /** The highlight shows this cell right now. */
  active: boolean;
  /** Your own stash (selling), or the seller's (buying). */
  mine: boolean;
  onToggle(): void;
}

/** Width of the drawn tab in px; a quad tab keeps it and gets smaller cells. */
const SIDE = 167;

export function StashCard({ pos, item, game, quadTabs, active, mine, onToggle }: Props) {
  const kind = stashTabKind(game, pos, quadTabs);
  const n = stashGridCells(game, kind);
  const lit = stashCellRect(game, kind, pos) ? (pos.top - 1) * n + (pos.left - 1) : -1;
  const where = mine ? 'my stash' : 'the stash';
  return (
    <Card aria-label="Where the item is" className="flex min-h-0 flex-1 items-start gap-6.5">
      <div
        aria-hidden="true"
        className="grid shrink-0 gap-px rounded-md border border-border/70 bg-bg p-1.5"
        style={{ width: SIDE + 12 + 2, gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: n * n }, (_, i) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed grid, cells never move
            key={i}
            className={cn(
              'aspect-square rounded-[2px]',
              i === lit
                ? 'bg-accent-strong shadow-[0_0_10px_var(--color-accent-strong)] ring-2 ring-accent-strong/35'
                : 'bg-panel-2/70',
            )}
          />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <CardTitle as="h3" className="mb-1.5">
          Where it is
        </CardTitle>
        <Row label="Stash tab">
          <b className="truncate font-semibold">{pos.tab}</b>
        </Row>
        <Row label="Cell">
          <b className="font-mono font-semibold">
            left {pos.left}, top {pos.top}
          </b>
        </Row>
        <Row label="Item">
          <b className="truncate font-semibold" title={item}>
            {item}
          </b>
        </Row>
        <Button
          aria-pressed={active}
          onClick={onToggle}
          className={cn(
            'mt-3 h-[34px] self-start rounded-[7px] px-3.5 text-[13px] font-semibold',
            active && 'border-accent text-accent-strong',
          )}
        >
          {active ? `Hide the cell over ${where}` : `Show the cell over ${where}`}
        </Button>
      </div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex h-7 min-w-0 items-center gap-2.5 text-[13px]">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="ml-auto flex min-w-0 justify-end text-right">{children}</span>
    </div>
  );
}
