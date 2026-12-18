// SVG → PNG for export images. An SVG drawn as an image can't see the page's fonts, so the
// @font-face rules of the families it uses are embedded as data URLs first. Plain SVG only (no
// foreignObject), so the canvas stays untainted. Main window only.

export interface FontFaceSource {
  family: string;
  weight: string;
  style: string;
  /** Absolute URL of the font file. */
  url: string;
}

/** Family names in a CSS font stack, without quotes and generic families. */
export function stackFamilies(stack: string): string[] {
  const generic = new Set(['serif', 'sans-serif', 'monospace', 'system-ui', 'cursive', 'fantasy']);
  return stack
    .split(',')
    .map((f) => f.trim().replace(/^["']|["']$/g, ''))
    .filter((f) => f !== '' && !generic.has(f));
}

/** The font faces of `families` declared in the page's stylesheets. */
export function pageFontFaces(families: readonly string[]): FontFaceSource[] {
  const wanted = new Set(families);
  const out: FontFaceSource[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // a cross-origin sheet can't be read
    }
    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const s = rule.style;
      const family = s
        .getPropertyValue('font-family')
        .trim()
        .replace(/^["']|["']$/g, '');
      const url = /url\(["']?([^"')]+)["']?\)/.exec(s.getPropertyValue('src'))?.[1];
      if (!wanted.has(family) || !url) continue;
      out.push({
        family,
        weight: s.getPropertyValue('font-weight') || '400',
        style: s.getPropertyValue('font-style') || 'normal',
        url: new URL(url, sheet.href ?? document.baseURI).href,
      });
    }
  }
  return out;
}

/** The bundled font files (fonts.css), inlined on demand as data URLs, keyed by file name. */
const BUNDLED_FONTS = import.meta.glob<string>(
  '../../../node_modules/@fontsource/*/files/*-latin-*-normal.woff2',
  { query: '?inline', import: 'default' },
);

const fileStem = (url: string): string =>
  (url.split(/[?#]/)[0] ?? '')
    .split('/')
    .pop()
    ?.replace(/\.woff2$/, '') ?? '';

/** Data URL of a bundled font, found by its file name (built assets add a hash after it). */
export async function bundledFontDataUrl(url: string): Promise<string> {
  const stem = fileStem(url);
  for (const [path, load] of Object.entries(BUNDLED_FONTS)) {
    const name = fileStem(path);
    if (stem === name || stem.startsWith(`${name}-`)) return load();
  }
  throw new Error(`no bundled font for ${url}`);
}

/** `@font-face` rules with the font files inlined. Faces that fail to load are left out. */
export async function embeddedFontCss(
  faces: readonly FontFaceSource[],
  load: (url: string) => Promise<string> = bundledFontDataUrl,
): Promise<string> {
  const rules = await Promise.all(
    faces.map(async (f) => {
      try {
        const data = await load(f.url);
        return `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};src:url(${data}) format("woff2");}`;
      } catch (e) {
        console.warn(`export: font ${f.family} ${f.weight} not embedded`, e);
        return '';
      }
    }),
  );
  return rules.join('');
}

export interface RenderDeps {
  loadImage(url: string): Promise<CanvasImageSource>;
  createCanvas(
    width: number,
    height: number,
  ): {
    getContext(kind: '2d'): Pick<CanvasRenderingContext2D, 'drawImage' | 'clearRect'> | null;
    toBlob(done: (blob: Blob | null) => void, type: string): void;
  };
}

const browserDeps: RenderDeps = {
  async loadImage(url) {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  },
  createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  },
};

/** Draws `svg` (a complete document with width, height and xmlns) to a PNG of that size. */
export async function svgToPng(
  svg: string,
  width: number,
  height: number,
  deps: RenderDeps = browserDeps,
): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await deps.loadImage(url);
    const canvas = deps.createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');
    // Fonts in an SVG image can finish loading after the first draw: draw once to warm up.
    ctx.drawImage(img, 0, 0, width, height);
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))),
        'image/png',
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
