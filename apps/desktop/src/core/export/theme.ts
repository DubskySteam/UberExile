// Colours and fonts for export images, read from the app's design tokens so an image matches a
// theme without a second copy of the palettes. Main window only.
import type { FontId, ThemeId } from '@/core/theme';

export interface ExportTheme {
  bg: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentStrong: string;
  success: string;
  danger: string;
  chaos: string;
  divine: string;
  /** CSS font stacks. */
  fontSans: string;
  fontTitle: string;
}

/** Token name per field (`--color-<name>` / `--font-<name>` in styles.css). */
const TOKENS: Record<keyof ExportTheme, string> = {
  bg: '--color-bg',
  panel: '--color-panel',
  border: '--color-border',
  text: '--color-text',
  muted: '--color-muted',
  accent: '--color-accent',
  accentStrong: '--color-accent-strong',
  success: '--color-success',
  danger: '--color-danger',
  chaos: '--color-chaos',
  divine: '--color-divine',
  fontSans: '--font-sans',
  fontTitle: '--font-title',
};

/** Used for a token the stylesheet doesn't set (tests, a missing rule): the Ember palette. */
export const FALLBACK_THEME: ExportTheme = {
  bg: '#0f0d0b',
  panel: '#1a1714',
  border: '#382f26',
  text: '#ebe3d5',
  muted: '#9b8f7f',
  accent: '#c8a45a',
  accentStrong: '#e2bf70',
  success: '#72b05e',
  danger: '#d0573f',
  chaos: '#d9b24c',
  divine: '#bcd3ea',
  fontSans: '"Segoe UI", system-ui, sans-serif',
  fontTitle: '"Segoe UI", system-ui, sans-serif',
};

/** Builds a theme from a token reader (`getPropertyValue`); blank tokens fall back. */
export function themeFromTokens(read: (token: string) => string): ExportTheme {
  const out = { ...FALLBACK_THEME };
  for (const [field, token] of Object.entries(TOKENS) as [keyof ExportTheme, string][]) {
    const v = read(token).trim();
    if (v) out[field] = v;
  }
  return out;
}

/** Reads the tokens of `theme` + `font` from a hidden element carrying both data attributes. */
export function readExportTheme(theme: ThemeId, font: FontId): ExportTheme {
  const probe = document.createElement('div');
  probe.dataset.theme = theme;
  probe.dataset.font = font;
  probe.style.display = 'none';
  document.body.append(probe);
  try {
    const style = getComputedStyle(probe);
    return themeFromTokens((t) => style.getPropertyValue(t));
  } finally {
    probe.remove();
  }
}
