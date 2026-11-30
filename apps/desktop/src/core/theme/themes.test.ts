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

describe('theme setting', () => {
  it('defaults when missing (older settings) or invalid, keeps a valid value', () => {
    expect(migrateAppSettings({ game: 'poe2' }).theme).toBe(DEFAULT_THEME);
    expect(migrateAppSettings({ theme: 'neon' }).theme).toBe(DEFAULT_THEME);
    expect(migrateAppSettings({ theme: 'void' }).theme).toBe('void');
  });
});
