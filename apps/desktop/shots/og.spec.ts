// The share image for link previews (Open Graph) and the GitHub social preview: the site's hero,
// captured at 1280×640 and written to apps/site/assets/og.jpg. The site is served from disk under a
// made-up origin (file:// would block the icon sprite and the modules); every other request is
// blocked, so the download line keeps its static text.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const SITE = new URL('../../site/', import.meta.url);
const ORIGIN = 'http://site.test/';

test.use({ viewport: { width: 1280, height: 640 }, reducedMotion: 'reduce' });

test('og image', async ({ page }) => {
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (!url.startsWith(ORIGIN)) return route.abort();
    const path = new URL(url).pathname.slice(1) || 'index.html';
    return route.fulfill({ path: fileURLToPath(new URL(path, SITE)) });
  });
  await page.goto(ORIGIN);
  await expect(page.locator('.hero-title')).toBeVisible();
  // Lit by the script: the search and its maps are drawn.
  await expect(page.locator('#tool-map .map-item[data-lit]').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 88 });
  await writeFile(fileURLToPath(new URL('assets/og.jpg', SITE)), jpg);
});
