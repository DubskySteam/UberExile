// The keyboard drawn on the Hotkeys page: a US layout in key units, which keys the picked category
// uses (alone or with modifiers) and which other categories use, and the plain F-keys still free.
// Key ids are the lower-case names of a normalised accelerator (`ctrl+shift+d` → `ctrl`, `d`).

export interface KeyCap {
  id: string;
  label: string;
  /** Width in key units; 1 when missing. */
  w?: number;
}
/** A key, or empty space of `gap` units. */
export type KeySlot = KeyCap | { gap: number };

const keys = (ids: string) => [...ids].map((c) => ({ id: c.toLowerCase(), label: c }));
const fn = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ id: `f${from + i}`, label: `F${from + i}` }));

/** Six rows of 15 units each. */
export const KEYBOARD: readonly (readonly KeySlot[])[] = [
  [
    { id: 'escape', label: 'Esc' },
    { gap: 1 },
    ...fn(1, 4),
    { gap: 0.5 },
    ...fn(5, 8),
    { gap: 0.5 },
    ...fn(9, 12),
  ],
  [
    { id: 'backquote', label: '`' },
    ...keys('1234567890'),
    { id: 'minus', label: '-' },
    { id: 'equal', label: '=' },
    { id: 'backspace', label: 'Back', w: 2 },
  ],
  [
    { id: 'tab', label: 'Tab', w: 1.5 },
    ...keys('QWERTYUIOP'),
    { id: 'bracketleft', label: '[' },
    { id: 'bracketright', label: ']' },
    { id: 'backslash', label: '\\', w: 1.5 },
  ],
  [
    { id: 'capslock', label: 'Caps', w: 1.75 },
    ...keys('ASDFGHJKL'),
    { id: 'semicolon', label: ';' },
    { id: 'quote', label: "'" },
    { id: 'enter', label: 'Enter', w: 2.25 },
  ],
  [
    { id: 'shift', label: 'Shift', w: 2.25 },
    ...keys('ZXCVBNM'),
    { id: 'comma', label: ',' },
    { id: 'period', label: '.' },
    { id: 'slash', label: '/' },
    { id: 'shift', label: 'Shift', w: 2.75 },
  ],
  [
    { id: 'ctrl', label: 'Ctrl', w: 1.25 },
    { id: 'super', label: 'Win', w: 1.25 },
    { id: 'alt', label: 'Alt', w: 1.25 },
    { id: 'space', label: 'Space', w: 6.25 },
    { id: 'alt', label: 'Alt', w: 1.25 },
    { id: 'super', label: 'Win', w: 1.25 },
    { id: 'contextmenu', label: 'Menu', w: 1.25 },
    { id: 'ctrl', label: 'Ctrl', w: 1.25 },
  ],
];

/** `picked`: the picked category, alone; `pickedMod`: the picked one with modifiers; else another. */
export type KeyLight = 'picked' | 'pickedMod' | 'other';
const RANK: Record<KeyLight, number> = { other: 0, pickedMod: 1, picked: 2 };

/** A bound key: the action and its canonical accelerator (`ctrl+shift+d`). */
export interface BoundKey {
  actionId: string;
  key: string;
}

const split = (key: string) => {
  const parts = key.split('+');
  const main = parts.at(-1) ?? '';
  const mods = parts.slice(0, -1).map((m) => (m === 'altgr' ? 'alt' : m));
  return { main, mods };
};

/** How each key lights up; keys nobody uses are missing. */
export function keyLights(
  bound: readonly BoundKey[],
  picked: (actionId: string) => boolean,
): Map<string, KeyLight> {
  const lights = new Map<string, KeyLight>();
  const light = (id: string, l: KeyLight) => {
    const was = lights.get(id);
    if (was === undefined || RANK[l] > RANK[was]) lights.set(id, l);
  };
  for (const b of bound) {
    const { main, mods } = split(b.key);
    const mine = picked(b.actionId);
    light(main, mine ? (mods.length > 0 ? 'pickedMod' : 'picked') : 'other');
    for (const m of mods) light(m, mine ? 'pickedMod' : 'other');
  }
  return lights;
}

/** `F1 to F5 and F12`: the F-keys nothing uses on their own, as ranges; null when none are. */
export function freeFunctionKeys(bound: readonly BoundKey[]): string | null {
  const used = new Set(
    bound.flatMap((b) => {
      const { main, mods } = split(b.key);
      return mods.length === 0 ? [main] : [];
    }),
  );
  const free = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => !used.has(`f${n}`));
  if (free.length === 0) return null;
  const runs: string[] = [];
  let start = free[0] ?? 1;
  for (let i = 1; i <= free.length; i++) {
    const prev = free[i - 1] ?? start;
    if (free[i] === prev + 1) continue;
    runs.push(
      prev === start
        ? `F${start}`
        : prev === start + 1
          ? `F${start}, F${prev}`
          : `F${start} to F${prev}`,
    );
    start = free[i] ?? start;
  }
  return runs.length === 1
    ? (runs[0] ?? null)
    : `${runs.slice(0, -1).join(', ')} and ${runs.at(-1)}`;
}
