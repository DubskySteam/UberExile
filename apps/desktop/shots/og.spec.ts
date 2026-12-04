// The share image for link previews (Open Graph) and the GitHub social preview: the site's hero,
// captured at 1280×640 and written to apps/site/assets/og.jpg. Reduced motion shows the hero in its
// final state. The site is served from disk under a made-up origin (file:// would block the icon
// sprite); every other request is blocked, so the download line keeps its static text.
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
  await expect(page.locator('.hero h1')).toBeVisible();
  await page.locator('.window-shot').evaluate((img: HTMLImageElement) => img.decode());
  await page.evaluate(() => document.fonts.ready);
  // The scroll cue points at content that isn't in the picture.
  await page.locator('.scroll-cue').evaluate((el) => {
    (el as HTMLElement).style.visibility = 'hidden';
  });
  const jpg = await page.screenshot({ type: 'jpeg', quality: 88 });
  await writeFile(fileURLToPath(new URL('assets/og.jpg', SITE)), jpg);
});
