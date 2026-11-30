// Stash grid maths for the stash cell highlight.
// (normal tab 12×12, quad tab 24×24; whisper left/top are 1-based cells).
import type { GameId } from '../game';
import type { StashPosition } from '../whisper-trade';

export type StashTabKind = 'normal' | 'quad';

/** Cells per side, per game (PoE2 assumed equal until verified). */
const GRID_CELLS: Record<GameId, Record<StashTabKind, number>> = {
  poe1: { normal: 12, quad: 24 },
  poe2: { normal: 12, quad: 24 },
};

export function stashGridCells(game: GameId, kind: StashTabKind): number {
  return GRID_CELLS[game][kind];
}

/** True when the position can only exist in a quad tab (a coordinate beyond the normal grid). */
export function needsQuadTab(game: GameId, pos: Pick<StashPosition, 'left' | 'top'>): boolean {
  const normal = GRID_CELLS[game].normal;
  return pos.left > normal || pos.top > normal;
}

/** Kind for `pos`: quad if the coordinates demand it or the tab is known to be quad. */
export function stashTabKind(
  game: GameId,
  pos: StashPosition,
  knownQuadTabs: readonly string[],
): StashTabKind {
  return needsQuadTab(game, pos) || knownQuadTabs.includes(pos.tab) ? 'quad' : 'normal';
}

/** Cell rect as fractions (0..1) of the grid, or null when the cell is outside it. */
export function stashCellRect(
  game: GameId,
  kind: StashTabKind,
  pos: Pick<StashPosition, 'left' | 'top'>,
): { x: number; y: number; size: number } | null {
  const n = GRID_CELLS[game][kind];
  const { left, top } = pos;
  if (!Number.isInteger(left) || !Number.isInteger(top)) return null;
  if (left < 1 || top < 1 || left > n || top > n) return null;
  return { x: (left - 1) / n, y: (top - 1) / n, size: 1 / n };
}
