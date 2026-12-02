import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { migrateAppSettings } from '@/core/settings';
import { applyTheme, DEFAULT_THEME, isThemeId, THEME_IDS, THEMES } from './themes';

const fakeRoot = () => ({ dataset: {} as DOMStringMap }) as HTMLElement;

describe('themes', () => {
  it('has metadata for every id, default first', () => {
    expect(THEMES.map((t) => t.id)).toEqual([...THEME_IDS]);
    expect(THEME_IDS[0]).toBe(DEFAULT_THEME);
  });

  it('applies known themes and falls back for unknown values', () => {
    const root = fakeRoot();
    applyTheme('abyss', root);
    expect(root.dataset.theme).toBe('abyss');
    for (const bad of [undefined, null, 'light', 3]) {
      applyTheme(bad, root);
      expect(root.dataset.theme).toBe(DEFAULT_THEME);
    }
    expect(isThemeId('void')).toBe(true);
    expect(isThemeId('VOID')).toBe(false);
  });

  it('defines a palette block in styles.css for every theme', () => {
    const css = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');
    for (const id of THEME_IDS) {
      const block = css.match(new RegExp(`\\[data-theme="${id}"\\] \\{([^}]*)\\}`))?.[1] ?? '';
      for (const token of ['bg', 'panel', 'panel-2', 'border', 'text', 'muted', 'accent']) {
        expect(block, `${id} --color-${token}`).toContain(`--color-${token}:`);
      }
    }
  });
});

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe('theme contrast (WCAG AA)', () => {
  const css = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');
  const token = (id: string, name: string) => {
    const block = css.match(new RegExp(`\\[data-theme="${id}"\\] \\{([^}]*)\\}`))?.[1] ?? '';
    const hex = block.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))?.[1];
    if (!hex) throw new Error(`${id}: no --color-${name}`);
    return hex;
  };
  it.each([...THEME_IDS])('%s keeps text, muted text and accent buttons readable', (id) => {
    expect(contrast(token(id, 'text'), token(id, 'panel'))).toBeGreaterThanOrEqual(7);
    expect(contrast(token(id, 'muted'), token(id, 'panel'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(id, 'muted'), token(id, 'panel-2'))).toBeGreaterThanOrEqual(4.5);
    // Accent text on the background, and `text-bg` on accent buttons (the ratio is symmetric).
    expect(contrast(token(id, 'bg'), token(id, 'accent'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('theme setting', () => {
  it('defaults when missing (older settings) or invalid, keeps a valid value', () => {
    expect(migrateAppSettings({ game: 'poe2' }).theme).toBe(DEFAULT_THEME);
    expect(migrateAppSettings({ theme: 'neon' }).theme).toBe(DEFAULT_THEME);
    expect(migrateAppSettings({ theme: 'void' }).theme).toBe('void');
  });
});
