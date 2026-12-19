// Key caps for the hotkeys cheat sheet: groups flow into the shortest column.
import type { ExportTheme } from '@/core/export/main';
import type { Box } from './layout';
import type { Panel } from './spec';
import { clip, esc, rect, text } from './svg';

type KeyGroup = Extract<Panel, { kind: 'keys' }>['groups'][number];

export function drawKeys(
  out: string[],
  groups: readonly KeyGroup[],
  box: Box,
  theme: ExportTheme,
  columns: number,
) {
  const colW = (box.w - 18 * (columns - 1)) / columns;
  const cardH = (g: KeyGroup) => 56 + g.keys.length * 36;
  const colY = Array.from({ length: columns }, () => box.y);
  for (const g of groups) {
    const c = colY.indexOf(Math.min(...colY));
    const x = box.x + c * (colW + 18);
    const y = colY[c] as number;
    const h = cardH(g);
    if (y + h > box.y + box.h) continue; // doesn't fit: left out rather than cut
    out.push(
      rect(x, y, colW, h, { fill: theme.panel, stroke: theme.border, radius: 12 }),
      text(x + 20, y + 32, clip(g.title, colW - 40, 15), {
        size: 15,
        weight: 600,
        color: theme.accent,
        spacing: 1.2,
        upper: true,
      }),
    );
    g.keys.forEach((k, i) => {
      const ky = y + 50 + i * 36;
      const capW = k.key.length * 9 + 20;
      out.push(
        text(x + 20, ky + 20, clip(k.action, colW - 60 - capW, 17), {
          size: 17,
          color: theme.text,
        }),
        rect(x + colW - 20 - capW, ky + 1, capW, 28, {
          fill: theme.bg,
          stroke: theme.border,
          radius: 6,
        }),
        `<text x="${(x + colW - 20 - capW / 2).toFixed(1)}" y="${ky + 21}" class="m" font-size="15" font-weight="700" fill="${theme.accentStrong}" text-anchor="middle">${esc(k.key)}</text>`,
      );
    });
    colY[c] = y + h + 18;
  }
}
