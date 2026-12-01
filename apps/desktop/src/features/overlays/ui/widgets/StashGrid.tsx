// Stash grid highlight. Draw-only overlay widget (passThrough): its frame is the stash
// grid. In edit mode it shows 12×12 lines so the user can drag/resize it onto the stash once;
// otherwise it outlines the cell of the trade focused in the trade manager.
import { stashCellRect, stashGridCells, stashTabKind } from '@uberexile/domain/stash';
import { useCallback } from 'react';
import { STASH_HIGHLIGHT_STORE, type StashHighlightState } from '@/core/stash-highlight';
import { useSynced } from '@/core/sync';
import { OVERLAY_LAYOUT_STORE, type OverlayLayoutState } from '@/core/widgets';

/** Unscaled side: the normal stash grid is roughly this tall; edit-mode resize fine-tunes it. */
const SIDE = '40vh';

const gridLines = (cells: number) => ({
  backgroundImage:
    'linear-gradient(to right, var(--color-accent) 1px, transparent 1px), linear-gradient(to bottom, var(--color-accent) 1px, transparent 1px)',
  backgroundSize: `calc(100% / ${cells}) calc(100% / ${cells})`,
});

export function StashGrid() {
  const editing = useSynced(
    OVERLAY_LAYOUT_STORE,
    useCallback((s: OverlayLayoutState) => s.editing === true, []),
  );
  const state = useSynced<StashHighlightState>(STASH_HIGHLIGHT_STORE);
  const target = state?.target ?? null;

  let cell: ReturnType<typeof stashCellRect> = null;
  let kind: 'normal' | 'quad' = 'normal';
  if (state && target) {
    kind = stashTabKind(state.game, target, state.quadTabs);
    cell = stashCellRect(state.game, kind, target);
  }

  return (
    <div className="relative" style={{ width: SIDE, height: SIDE }}>
      {editing && (
        <div
          className="absolute inset-0 opacity-40"
          style={gridLines(stashGridCells(state?.game ?? 'poe1', 'normal'))}
        />
      )}
      {!editing && target && cell && (
        <>
          <span className="absolute -top-6 left-0 rounded bg-bg/85 px-1.5 py-0.5 text-accent text-xs">
            {target.tab} · left {target.left}, top {target.top}
            {kind === 'quad' && ' · quad'}
          </span>
          <div
            className="absolute animate-pulse rounded-sm border-2 border-accent-strong bg-accent/25 shadow-[0_0_12px_var(--color-accent)]"
            style={{
              left: `${cell.x * 100}%`,
              top: `${cell.y * 100}%`,
              width: `${cell.size * 100}%`,
              height: `${cell.size * 100}%`,
            }}
          />
        </>
      )}
    </div>
  );
}
