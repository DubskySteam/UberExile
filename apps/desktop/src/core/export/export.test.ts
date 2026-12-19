import { EMPTY_MAP_HISTORY, type MapHistory } from '@uberexile/domain/session';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import { EMPTY_EXPORT_DATA, publishExportData, useExportData } from './catalog';
import { exportFileName } from './files';
import {
  bundledFontDataUrl,
  embeddedFontCss,
  type RenderDeps,
  stackFamilies,
  svgToPng,
} from './render';
import { FALLBACK_THEME, themeFromTokens } from './theme';

afterEach(() => useExportData.setState(EMPTY_EXPORT_DATA, true));

describe('export data catalog', () => {
  it('mirrors a store into its slot until disposed', () => {
    const history: MapHistory = { runs: [], spans: [] };
    const store = create(() => ({ value: history }));
    const stop = publishExportData('mapHistory', { useStore: store });
    expect(useExportData.getState().mapHistory).toBe(history);
    const next: MapHistory = { ...EMPTY_MAP_HISTORY, spans: [] };
    store.setState({ value: next });
    expect(useExportData.getState().mapHistory).toBe(next);
    stop();
    store.setState({ value: history });
    expect(useExportData.getState().mapHistory).toBe(next);
    expect(useExportData.getState().trades).toEqual([]);
  });
});

describe('export theme', () => {
  it('reads tokens and falls back for blank ones', () => {
    const tokens: Record<string, string> = { '--color-bg': ' #000 ', '--font-sans': 'Barlow' };
    const t = themeFromTokens((name) => tokens[name] ?? '');
    expect(t).toEqual({ ...FALLBACK_THEME, bg: '#000', fontSans: 'Barlow' });
  });
});

describe('fonts', () => {
  it('stackFamilies drops quotes and generic families', () => {
    expect(stackFamilies('"Grenze Gotisch", Grenze, serif')).toEqual(['Grenze Gotisch', 'Grenze']);
    expect(stackFamilies('system-ui, sans-serif')).toEqual([]);
  });

  it('bundledFontDataUrl finds a bundled font by file name, hashed or not', async () => {
    const dev = await bundledFontDataUrl(
      '/node_modules/@fontsource/barlow/files/barlow-latin-700-normal.woff2',
    );
    expect(dev).toMatch(/^data:font\/woff2;base64,/);
    await expect(bundledFontDataUrl('/assets/barlow-latin-700-normal-a1b2c3.woff2')).resolves.toBe(
      dev,
    );
    await expect(bundledFontDataUrl('/assets/nope.woff2')).rejects.toThrow('no bundled font');
  });

  it('embeddedFontCss inlines each face and skips ones that fail', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const css = await embeddedFontCss(
      [
        { family: 'Barlow', weight: '700', style: 'normal', url: 'ok' },
        { family: 'Eczar', weight: '400', style: 'normal', url: 'bad' },
      ],
      async (url) => {
        if (url === 'bad') throw new Error('404');
        return 'data:font/woff2;base64,AQID';
      },
    );
    expect(css).toBe(
      '@font-face{font-family:"Barlow";font-weight:700;font-style:normal;src:url(data:font/woff2;base64,AQID) format("woff2");}',
    );
  });
});

describe('svgToPng', () => {
  const fakeDeps = (png: Blob | null) => {
    const drawImage = vi.fn();
    const deps: RenderDeps = {
      loadImage: vi.fn(async () => ({}) as CanvasImageSource),
      createCanvas: vi.fn(() => ({
        getContext: () => ({ drawImage, clearRect: vi.fn() }),
        toBlob: (done: (b: Blob | null) => void) => done(png),
      })),
    };
    return { deps, drawImage };
  };

  it('draws the SVG twice at the given size and returns the PNG', async () => {
    const png = new Blob(['png'], { type: 'image/png' });
    const { deps, drawImage } = fakeDeps(png);
    await expect(svgToPng('<svg/>', 1200, 675, deps)).resolves.toBe(png);
    expect(deps.createCanvas).toHaveBeenCalledWith(1200, 675);
    expect(drawImage).toHaveBeenCalledTimes(2);
  });

  it('fails when the canvas gives no PNG', async () => {
    await expect(svgToPng('<svg/>', 10, 10, fakeDeps(null).deps)).rejects.toThrow('PNG');
  });
});

describe('exportFileName', () => {
  it('slugs the export id and adds the local date and time', () => {
    expect(exportFileName('trade-history', new Date(2026, 11, 8, 9, 5))).toBe(
      'trade-history-2026-12-08-0905',
    );
    expect(exportFileName('League Recap!', new Date(2026, 0, 1, 23, 59))).toBe(
      'league-recap-2026-01-01-2359',
    );
  });
});
