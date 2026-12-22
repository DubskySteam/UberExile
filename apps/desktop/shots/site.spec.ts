// Captures one page per tool in the `showcase` preview scenario and writes them as WebP to
// apps/site/assets/shots/, where the site and the README use them. The overlays shot is taken
// over the real game and is not produced here.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { SHOWCASE_MS } from '../preview/scenarios';

const OUT_DIR = new URL('../../site/assets/shots/', import.meta.url);
/** The replayed session plus the item checks at its end (see preview/showcase.ts). */
const SETTLE_MS = SHOWCASE_MS + 15_000;
/** The site's stage figures and cards are 1200×750 (16:10). */
const OUT = { width: 1200, height: 750 };
const WEBP_QUALITY = 0.85;
/** Fast-forwarding the replay re-renders the dashboard once per second of it, which takes a while. */
const SHOT_TIMEOUT_MS = 120_000;

interface Shot {
  page: string;
  /** File name in assets/shots/, without .webp. */
  file: string;
  /** Clicks after the page settles. */
  prepare?(page: Page): Promise<void>;
}

const SHOTS: Shot[] = [
  { page: 'item-inspector', file: 'inspector' },
  {
    page: 'campaign-splits',
    file: 'splits',
    // The run on the second Discord line, so the Runs card says what Discord shows. Done here
    // rather than in the seed, which keeps the Presence shot on its usual lines.
    prepare: async (page) => {
      const nav = page.getByRole('navigation');
      await nav.getByRole('button', { name: 'Discord Presence' }).click();
      await page.getByRole('combobox', { name: 'Add to Line 2' }).selectOption('campaign');
      await nav.getByRole('button', { name: 'Campaign Splits' }).click();
      await expect(page.getByText('Discord shows')).toBeVisible();
    },
  },
  { page: 'trade-manager', file: 'trade' },
  { page: 'regex-generator', file: 'regex' },
  { page: 'socket-helper', file: 'sockets' },
  {
    page: 'stash-names',
    file: 'stash-names',
    // The glyph test exists only in development builds; players never see it.
    prepare: (page) =>
      page.getByRole('button', { name: 'Glyph test' }).evaluate((el) => {
        el.style.display = 'none';
      }),
  },
  { page: 'dashboard', file: 'dashboard' },
  { page: 'discord-presence', file: 'presence' },
  {
    page: 'export',
    file: 'export',
    // The tall size fills the preview, so the image reads at the site's size.
    prepare: (page) => page.getByRole('button', { name: 'Tall', exact: true }).click(),
  },
  {
    page: 'hotkeys',
    file: 'hotkeys',
    prepare: (page) =>
      page
        .getByRole('region', { name: 'Hotkey categories' })
        .getByRole('button', { name: 'Chat commands' })
        .click(),
  },
];

async function open(page: Page, shot: Shot) {
  await page.clock.install();
  await page.goto(`/?scenario=showcase&page=${shot.page}`);
  await expect(page.locator('main h1')).toBeVisible();
  await page.clock.runFor(SETTLE_MS);
  await shot.prepare?.(page);
  // The fake clock doesn't drive CSS transitions: let the ones a click started finish, or the
  // shot catches a tab or switch halfway between two states.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  // The Dev entry exists only in development builds; players never see it.
  await page.getByRole('button', { name: 'Dev', exact: true }).evaluate((el) => {
    el.style.display = 'none';
  });
  await page.evaluate(() => document.fonts.ready);
}

/**
 * PNG → 1200×750 WebP through the browser's own encoder (Playwright writes only PNG and JPEG).
 * The page is laid out at 1280×800, the window size the layouts are written for, and scaled down.
 */
async function toWebp(page: Page, png: Buffer): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    async ({ src, quality, width, height }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2d canvas');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      return canvas.toDataURL('image/webp', quality);
    },
    { src: `data:image/png;base64,${png.toString('base64')}`, quality: WEBP_QUALITY, ...OUT },
  );
  expect(dataUrl.startsWith('data:image/webp;base64,')).toBe(true);
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
}

for (const shot of SHOTS) {
  test(`${shot.file}.webp`, async ({ page }) => {
    test.setTimeout(SHOT_TIMEOUT_MS);
    await open(page, shot);
    const png = await page.screenshot();
    const file = fileURLToPath(new URL(`${shot.file}.webp`, OUT_DIR));
    await writeFile(file, await toWebp(page, png));
  });
}
