// Lays an ImageSpec out for one size and draws it as a standalone SVG document. Landscape
// (Discord) puts two panels side by side; square and tall stack them.
import type { ExportTheme } from '@/core/export/main';
import type { ImageSize } from '../settings';
import { drawKeys } from './keys';
import {
  type Bar,
  type Chip,
  IMAGE_DIMENSIONS,
  type ImageSpec,
  type ListRow,
  type Panel,
  type Tile,
} from './spec';
import { clip, line, parts, rect, text, textWidth, toneColor } from './svg';

const PAD = 52;
const GAP = 14;
const SECTION_GAP = 24;
/** Width of the right-hand panel in landscape. */
const SIDE_PANEL = 470;
const MAX_BAR = 120;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The whole image as an SVG document; `fontCss` holds the embedded @font-face rules. */
export function renderImage(
  spec: ImageSpec,
  size: ImageSize,
  theme: ExportTheme,
  fontCss = '',
): string {
  const { width: W, height: H } = IMAGE_DIMENSIONS[size];
  const inner = W - 2 * PAD;
  const out: string[] = [rect(0, 0, W, H, { fill: theme.bg })];

  out.push(
    text(PAD, 82, clip(spec.title, inner - 200, 38, true), {
      size: 38,
      weight: 600,
      color: theme.text,
      font: 't',
    }),
    text(W - PAD, 66, 'UberExile', {
      size: 15,
      weight: 700,
      color: theme.accent,
      anchor: 'end',
      spacing: 1.8,
      upper: true,
    }),
    text(PAD, 112, clip(spec.subtitle.filter(Boolean).join(' · '), inner, 17), {
      size: 17,
      color: theme.muted,
    }),
  );
  let y = 142;
  if (spec.tiles.length > 0) y = drawTiles(out, spec.tiles, { x: PAD, y, w: inner, h: 0 }, theme);
  if (spec.chips?.length) y = drawChips(out, spec.chips, { x: PAD, y, w: inner, h: 0 }, theme);

  const area: Box = { x: PAD, y, w: inner, h: H - 44 - y };
  if (spec.empty || spec.panels.length === 0) {
    out.push(
      text(W / 2, area.y + area.h / 2, spec.empty ?? 'Nothing to show', {
        size: 22,
        color: theme.muted,
        anchor: 'middle',
      }),
    );
  } else {
    panelBoxes(spec.panels, area, W > H).forEach((box, i) => {
      drawPanel(out, spec.panels[i] as Panel, box, theme, W > H);
    });
  }

  const style = `.s{font-family:${theme.fontSans}}.t{font-family:${theme.fontTitle}}.m{font-family:"Cascadia Mono",Consolas,monospace}${fontCss}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>${style}</style>${out.join('')}</svg>`;
}

function panelBoxes(panels: readonly Panel[], area: Box, landscape: boolean): Box[] {
  if (panels.length === 1) return [area];
  if (landscape && panels.length === 2) {
    const left = area.w - SIDE_PANEL - 28;
    return [
      { ...area, w: left },
      { ...area, x: area.x + left + 28, w: SIDE_PANEL },
    ];
  }
  // Stacked: lists take the rows they need, charts and key sheets share the rest.
  const free = area.h - SECTION_GAP * (panels.length - 1);
  const wanted = panels.map((p) => (p.kind === 'list' ? listHeight(p.rows.length) : null));
  const fixed = wanted.reduce<number>((sum, h) => sum + (h ?? 0), 0);
  const flexible = wanted.filter((h) => h === null).length;
  const share = flexible > 0 ? (free - fixed) / flexible : 0;
  let y = area.y;
  return panels.map((_, i) => {
    const h = flexible > 0 ? (wanted[i] ?? share) : free / panels.length;
    const box = { ...area, y, h };
    y += h + SECTION_GAP;
    return box;
  });
}

/** Title plus `rows` list rows. */
const listHeight = (rows: number): number => 34 + Math.min(rows, 5) * 54 - 10;

function drawTiles(out: string[], tiles: readonly Tile[], box: Box, theme: ExportTheme): number {
  const weights = tiles.map((t) => (t.hero ? 1.5 : 1));
  const unit = (box.w - GAP * (tiles.length - 1)) / weights.reduce((a, b) => a + b, 0);
  const lines = Math.max(0, ...tiles.map((t) => t.lines?.length ?? 0));
  const h = lines > 1 ? 54 + lines * 30 : 104;
  let x = box.x;
  tiles.forEach((t, i) => {
    const w = unit * (weights[i] ?? 1);
    out.push(
      rect(x, box.y, w, h, {
        fill: theme.panel,
        stroke: t.hero ? theme.accent : theme.border,
        radius: 12,
      }),
      text(x + 18, box.y + 32, clip(t.label, w - 36, 14), { size: 14, color: theme.muted }),
    );
    if (t.lines) {
      t.lines.forEach((l, j) => {
        out.push(
          text(x + 18, box.y + 66 + j * 30, clip(l.text, w - 36, 24, true), {
            size: 24,
            weight: 600,
            color: toneColor(theme, l.tone),
          }),
        );
      });
    } else {
      const value = t.value ?? '';
      const size = Math.min(t.hero ? 50 : 40, (w - 36) / Math.max(1, value.length * 0.6));
      out.push(
        text(x + 18, box.y + 82, value, {
          size: Math.floor(size),
          weight: 600,
          color: toneColor(theme, t.tone ?? (t.hero ? 'accent' : 'text')),
        }),
      );
    }
    x += w + GAP;
  });
  return box.y + h + 22;
}

function drawChips(out: string[], chips: readonly Chip[], box: Box, theme: ExportTheme): number {
  const w = (box.w - GAP * (chips.length - 1)) / chips.length;
  chips.forEach((c, i) => {
    const x = box.x + i * (w + GAP);
    out.push(
      rect(x, box.y, w, 52, { stroke: theme.border, radius: 10 }),
      parts(x + 18, box.y + 34, c.parts, theme, { size: 22, weight: 600 }),
    );
  });
  return box.y + 52 + 22;
}

function drawPanel(out: string[], p: Panel, box: Box, theme: ExportTheme, landscape: boolean) {
  if (p.kind === 'bars') drawBars(out, p, box, theme);
  else if (p.kind === 'list') drawList(out, p.title, p.note, p.rows, box, theme);
  else drawKeys(out, p.groups, box, theme, landscape ? 3 : 2);
}

function panelTitle(out: string[], title: string, box: Box, theme: ExportTheme) {
  out.push(
    text(box.x, box.y + 16, title, {
      size: 15,
      color: theme.muted,
      spacing: 1.2,
      upper: true,
    }),
  );
}

const BAR_FILL: Record<NonNullable<Bar['tone']>, (t: ExportTheme) => string> = {
  base: (t) => t.accent,
  highlight: (t) => t.accentStrong,
  success: (t) => t.success,
  danger: (t) => t.danger,
};

function drawBars(
  out: string[],
  p: Extract<Panel, { kind: 'bars' }>,
  box: Box,
  theme: ExportTheme,
) {
  panelTitle(out, p.title, box, theme);
  if (p.note) {
    out.push(parts(box.x + box.w, box.y + 16, p.note, theme, { size: 15, anchor: 'end' }));
  }
  const n = Math.max(1, p.bars.length);
  const gap = n > 20 ? 5 : 14;
  // Few bars stay slim and centred instead of turning into blocks.
  const barW = Math.min(MAX_BAR, (box.w - gap * (n - 1)) / n);
  const startX = box.x + (box.w - (barW * n + gap * (n - 1))) / 2;
  const axisY = box.y + box.h - 28;
  const withValues = p.bars.some((b) => b.valueLabel !== undefined);
  const top = box.y + 34 + (withValues ? 24 : 0);
  const max = Math.max(1, ...p.bars.map((b) => b.value));
  p.bars.forEach((b, i) => {
    const x = startX + i * (barW + gap);
    const h = (b.value / max) * (axisY - top);
    const tone = b.tone ?? 'base';
    out.push(
      `<rect x="${x.toFixed(1)}" y="${(axisY - h).toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(5, barW / 3).toFixed(1)}" fill="${BAR_FILL[tone](theme)}"${tone === 'base' ? ' fill-opacity="0.6"' : ''}/>`,
    );
    if (b.valueLabel !== undefined) {
      out.push(
        text(x + barW / 2, axisY - h - 8, b.valueLabel, {
          size: 15,
          weight: 600,
          color: theme.text,
          anchor: 'middle',
        }),
      );
    }
    if (!p.axis && b.label && barW >= 26) {
      out.push(
        text(x + barW / 2, box.y + box.h - 4, b.label, {
          size: 14,
          color: theme.muted,
          anchor: 'middle',
        }),
      );
    }
  });
  out.push(line(box.x, axisY + 0.5, box.x + box.w, axisY + 0.5, theme.border));
  if (p.axis) {
    const [l, m, r] = p.axis;
    const o = { size: 14, color: theme.muted };
    out.push(
      text(box.x, box.y + box.h - 4, l, o),
      text(box.x + box.w / 2, box.y + box.h - 4, m, { ...o, anchor: 'middle' }),
      text(box.x + box.w, box.y + box.h - 4, r, { ...o, anchor: 'end' }),
    );
  }
}

function drawList(
  out: string[],
  title: string,
  note: string | undefined,
  rows: readonly ListRow[],
  box: Box,
  theme: ExportTheme,
) {
  panelTitle(out, title, box, theme);
  if (note) {
    out.push(
      text(box.x + box.w, box.y + 16, note, { size: 15, color: theme.muted, anchor: 'end' }),
    );
  }
  const rowH = 44;
  const fits = Math.max(0, Math.floor((box.h - 34 + 10) / (rowH + 10)));
  rows.slice(0, fits).forEach((row, i) => {
    const y = box.y + 34 + i * (rowH + 10);
    const rightW = textWidth(row.right, 17, true);
    const middleW = row.middle ? textWidth(row.middle, 14) + 16 : 0;
    out.push(
      rect(box.x, y, box.w, rowH, { fill: theme.panel, stroke: theme.border, radius: 9 }),
      text(box.x + 14, y + 28, clip(row.left, box.w - 28 - rightW - middleW - 12, 17, true), {
        size: 17,
        weight: 600,
        color: toneColor(theme, row.leftTone),
      }),
      text(box.x + box.w - 14, y + 28, row.right, {
        size: 17,
        weight: 600,
        color: toneColor(theme, row.rightTone),
        anchor: 'end',
      }),
    );
    if (row.middle) {
      out.push(
        text(box.x + box.w - 14 - rightW - 16, y + 28, row.middle, {
          size: 14,
          color: theme.muted,
          anchor: 'end',
        }),
      );
    }
  });
}
