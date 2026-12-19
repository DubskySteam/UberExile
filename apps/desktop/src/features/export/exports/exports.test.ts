import { describe, expect, it } from 'vitest';
import { FALLBACK_THEME } from '@/core/export/main';
import { renderImage } from '../image/layout';
import { EXPORT_IDS, exportSettings, IMAGE_SIZES } from '../settings';
import { buildExport } from './build';
import { context, full } from './test-context';

/** Catches the usual ways a template string breaks the SVG (an <img> shows nothing then). */
function expectCleanSvg(svg: string) {
  expect(svg).toMatch(/^<svg [^>]+>.*<\/svg>$/s);
  expect(svg).not.toMatch(/NaN|undefined|Infinity|\[object/);
  // Text content is escaped: no raw < or & inside text nodes.
  for (const m of svg.matchAll(/<text[^>]*>(.*?)<\/text>/gs)) {
    expect(m[1]?.replace(/<\/?tspan[^>]*>/g, '')).not.toMatch(/[<>]|&(?!amp;|lt;|gt;|quot;)/);
  }
}

describe('export images', () => {
  const settings = exportSettings.defaults;
  for (const id of EXPORT_IDS) {
    for (const size of IMAGE_SIZES) {
      it(`${id} (${size}) draws with and without data`, () => {
        for (const ctx of [context(), full()]) {
          const spec = buildExport(id, ctx, { ...settings, pick: id, size });
          expectCleanSvg(renderImage(spec, size, FALLBACK_THEME));
        }
      });
    }
  }

  it('the trade image totals sales in the range and hides buyer names by default', () => {
    const spec = buildExport('trade', full(), settings);
    expect(spec.tiles[0]).toMatchObject({ label: 'Items sold', value: '6' });
    const list = spec.panels.find((p) => p.kind === 'list');
    expect(JSON.stringify(list)).not.toContain('SynBuyer');
  });

  it('names other players only when asked', () => {
    const ctx = full();
    const spec = buildExport(
      'trade',
      { ...ctx, show: { ...ctx.show, otherNames: true } },
      settings,
    );
    expect(JSON.stringify(spec.panels)).toContain('to SynBuyer');
  });

  it('leaves the league out when hidden', () => {
    const ctx = full();
    const spec = buildExport('maps', { ...ctx, show: { ...ctx.show, league: false } }, settings);
    expect(spec.subtitle.join(' ')).not.toContain('Settlers');
  });

  it('the league recap counts runs of the chosen character', () => {
    const ctx = full();
    const spec = buildExport('league', ctx, {
      ...settings,
      league: { ...settings.league, character: 'SynChar' },
    });
    expect(spec.tiles[0]).toMatchObject({ value: '8' });
  });

  it('hotkeys can leave out chat commands', () => {
    const spec = buildExport('hotkeys', full(), {
      ...settings,
      hotkeys: { include: ['tools'], layout: 'tool' },
    });
    expect(JSON.stringify(spec.panels)).not.toContain('/hideout');
  });
});
