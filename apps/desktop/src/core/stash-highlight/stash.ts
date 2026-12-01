// Stash cell highlight: which trade's stash cell the overlay grid highlights.
// Shared by both windows; trade-manager sets the target, the overlays grid widget draws it.
import type { GameId } from '@uberexile/domain';
import type { StashPosition, Trade } from '@uberexile/domain/whisper-trade';

export const STASH_HIGHLIGHT_STORE = 'core.stash-highlight';

export interface StashTarget extends StashPosition {
  tradeId: string;
}

export interface StashHighlightState {
  target: StashTarget | null;
  /** Mirror settings.stashQuadTabs / settings.game (the overlay has no settings). */
  quadTabs: string[];
  game: GameId;
}

export const stashHighlightReducers = {
  /** Same trade again = toggle off. */
  toggle: (s: StashHighlightState, target: StashTarget): StashHighlightState => ({
    ...s,
    target: s.target?.tradeId === target.tradeId ? null : target,
  }),
  /** Clears only if `tradeId` (when given) is the current target. */
  clear: (s: StashHighlightState, tradeId: string | undefined): StashHighlightState =>
    s.target && (tradeId === undefined || s.target.tradeId === tradeId)
      ? { ...s, target: null }
      : s,
};

/** Highlight target for a trade, or null when its request has no stash position. */
export function stashTargetOf(trade: Pick<Trade, 'id' | 'request'>): StashTarget | null {
  const { request } = trade;
  if (request.kind !== 'item' || !request.stash) return null;
  return { tradeId: trade.id, ...request.stash };
}

/** Click handler that toggles the highlight for `trade`, or undefined when it has no stash cell. */
export function stashToggleFor(
  trade: Pick<Trade, 'id' | 'request'>,
  toggle: (target: StashTarget) => void,
): (() => void) | undefined {
  const target = stashTargetOf(trade);
  return target ? () => toggle(target) : undefined;
}

/** True when the highlighted trade is gone or no longer open (the highlight should clear). */
export function isStaleHighlight<T extends { id: string }>(
  trades: readonly T[],
  tradeId: string,
  isOpen: (t: T) => boolean,
): boolean {
  return !trades.some((t) => t.id === tradeId && isOpen(t));
}

/** Tabs list after seeing `tab` in a quad-only position (newest last, capped). */
export function rememberQuadTab(tabs: readonly string[], tab: string, max = 200): string[] {
  if (tabs.includes(tab)) return [...tabs];
  return [...tabs, tab].slice(-max);
}
