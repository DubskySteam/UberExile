import type { MapsState } from './settings';

// Pure click handlers for the pickers. One click selects, clicking the active choice clears.

export type ModMark = 'want' | 'avoid';

export function modMark(s: MapsState, id: string): ModMark | null {
  if (s.want.includes(id)) return 'want';
  if (s.avoid.includes(id)) return 'avoid';
  return null;
}

export function removeMod(s: MapsState, id: string): MapsState {
  return { ...s, want: s.want.filter((x) => x !== id), avoid: s.avoid.filter((x) => x !== id) };
}

/** Sets a mod to `mark`, or clears it when it already has that mark. Never in both lists. */
export function toggleModMark(s: MapsState, id: string, mark: ModMark): MapsState {
  const want = s.want.filter((x) => x !== id);
  const avoid = s.avoid.filter((x) => x !== id);
  if (modMark(s, id) === mark) return { ...s, want, avoid };
  return mark === 'want'
    ? { ...s, want: [...want, id], avoid }
    : { ...s, want, avoid: [...avoid, id] };
}

export const SOCKET_COLOURS = ['r', 'g', 'b', 'w'] as const;
export type SocketColour = (typeof SOCKET_COLOURS)[number];
export const MAX_CHAIN = 4;

/** Linked colour chain as stored (`'rgb'`), as a list of colours. Unknown letters are dropped. */
export function chainOf(colours: string): SocketColour[] {
  return [...colours.toLowerCase()].filter((c): c is SocketColour =>
    (SOCKET_COLOURS as readonly string[]).includes(c),
  );
}

/** Appends a socket to the chain (max 4); returns the stored string. */
export function addSocket(colours: string, c: SocketColour): string {
  const chain = chainOf(colours);
  return chain.length >= MAX_CHAIN ? chain.join('') : [...chain, c].join('');
}

export function removeSocketAt(colours: string, index: number): string {
  return chainOf(colours)
    .filter((_, i) => i !== index)
    .join('');
}

/** Option for chip pickers: `value` 0 = off. Selecting the active chip turns it off. */
export function toggleChip(current: number, value: number): number {
  return current === value ? 0 : value;
}

/** Parses a number input; empty/invalid -> `min`, clamped to [min, max]. */
export function clampInt(raw: string, min: number, max: number): number {
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}
