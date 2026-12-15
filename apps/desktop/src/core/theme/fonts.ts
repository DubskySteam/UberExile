// UI fonts. Each sets a body font and a title font (page and card titles, item names); the
// faces and per-font rules live in fonts.css and styles.css under
// `[data-font="<id>"]`. This file only knows ids + labels. Safe to import from any window.

// Stored in settings: append new ids, never rename or reorder.
export const FONT_IDS = ['segoe', 'atkinson', 'alegreya', 'grenze', 'barlow', 'eczar'] as const;
export type FontId = (typeof FONT_IDS)[number];

export const DEFAULT_FONT: FontId = 'segoe';

export interface FontMeta {
  id: FontId;
  label: string;
  description: string;
}

export const FONTS: readonly FontMeta[] = [
  { id: 'segoe', label: 'Segoe UI', description: 'The Windows system font' },
  {
    id: 'atkinson',
    label: 'Atkinson Hyperlegible',
    description: 'Every letter easy to tell apart',
  },
  { id: 'alegreya', label: 'Alegreya Sans', description: 'Warm, with an old-book feel' },
  { id: 'grenze', label: 'Grenze Gotisch', description: 'Heavy blackletter titles' },
  { id: 'barlow', label: 'Barlow Condensed', description: 'Bold, condensed, like a HUD' },
  { id: 'eczar', label: 'Eczar', description: 'Chunky, heavy serif' },
];

export function isFontId(v: unknown): v is FontId {
  return typeof v === 'string' && (FONT_IDS as readonly string[]).includes(v);
}

/** Sets `data-font` on <html>; unknown values fall back to the default font. */
export function applyFont(font: unknown, root: HTMLElement = document.documentElement): void {
  root.dataset.font = isFontId(font) ? font : DEFAULT_FONT;
}
