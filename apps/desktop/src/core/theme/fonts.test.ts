import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { migrateAppSettings } from '@/core/settings';
import { applyFont, DEFAULT_FONT, FONT_IDS, FONTS, isFontId } from './fonts';

const fakeRoot = () => ({ dataset: {} as DOMStringMap }) as HTMLElement;
const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');

describe('fonts', () => {
  it('has metadata for every id, default first', () => {
    expect(FONTS.map((f) => f.id)).toEqual([...FONT_IDS]);
    expect(FONT_IDS[0]).toBe(DEFAULT_FONT);
  });

  it('applies known fonts and falls back for unknown values', () => {
    const root = fakeRoot();
    applyFont('grenze', root);
    expect(root.dataset.font).toBe('grenze');
    for (const bad of [undefined, null, 'comic-sans', 3]) {
      applyFont(bad, root);
      expect(root.dataset.font).toBe(DEFAULT_FONT);
    }
    expect(isFontId('eczar')).toBe(true);
    expect(isFontId('Eczar')).toBe(false);
  });

  it('sets a body and a title font in styles.css for every font, each bundled in fonts.css', () => {
    const css = read('styles.css');
    const faces = read('fonts.css');
    for (const id of FONT_IDS) {
      const block = css.match(new RegExp(`\\[data-font="${id}"\\] \\{([^}]*)\\}`))?.[1] ?? '';
      // Its own weight and size adjust, so a preview never inherits the font in use.
      expect(block, `${id} font-weight`).toMatch(/font-weight: \d+;/);
      expect(block, `${id} font-size-adjust`).toMatch(/font-size-adjust: [\w.]+;/);
      for (const token of ['--font-sans', '--font-title']) {
        expect(block, `${id} ${token}`).toContain(`${token}:`);
        // The first family of each stack is either Segoe UI (system) or one we ship.
        const family = block.match(new RegExp(`${token}:\\s*"([^"]+)"`))?.[1];
        if (family !== 'Segoe UI') {
          expect(faces, `${id} ${family}`).toContain(`font-family: "${family}";`);
        }
      }
    }
  });

  it('scopes title rules to the nearest data-font', () => {
    const css = read('styles.css');
    // A bare descendant rule would let the font in use restyle a preview of another font.
    expect(css).not.toMatch(/(^|,\s*)\[data-font="[\w-]+"\] \.font-title/m);
    for (const [, id] of css.matchAll(/:root \[data-font="([\w-]+)"\] \.font-title/g)) {
      expect(css, id).toContain(
        `:root[data-font="${id}"] .font-title:not(:where([data-font] [data-font] *)),`,
      );
    }
  });
});

describe('font setting', () => {
  it('defaults when missing (older settings) or invalid, keeps a valid value', () => {
    expect(migrateAppSettings({ game: 'poe2' }).font).toBe(DEFAULT_FONT);
    expect(migrateAppSettings({ font: 'papyrus' }).font).toBe(DEFAULT_FONT);
    expect(migrateAppSettings({ font: 'barlow' }).font).toBe('barlow');
  });
});
