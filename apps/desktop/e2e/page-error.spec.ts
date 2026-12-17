// A page that throws while rendering shows the error card in the content area; the header,
// sidebar and other pages keep working, and the card fits 1280×720. The page's module is
// swapped for one that throws, so nothing in src/ knows about this test.
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const BROKEN_PAGE = `export function HotkeysPage() { throw new Error('page error test'); }`;

test('a page that throws shows the error card and the rest keeps working', async ({
  page,
}, info) => {
  await page.route('**/src/features/hotkeys/ui/Page.tsx*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: BROKEN_PAGE }),
  );
  await page.goto('/?scenario=live&page=hotkeys');

  const main = page.locator('main');
  await expect(main.getByText('This page hit an error')).toBeVisible();
  await expect(main.getByText('page error test')).toBeVisible();
  // Only the page body broke: its header is still there.
  await expect(main.locator('h1')).toHaveText('Hotkeys');
  // The boot splash fades out over the page; wait until it is gone.
  await expect(page.locator('#boot')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: join(info.project.outputDir, 'pages', 'errors', 'page-error.png'),
  });

  const fits = await page.evaluate(() => {
    const el = document.querySelector('main');
    const doc = document.documentElement;
    return (
      !!el &&
      el.scrollHeight <= el.clientHeight &&
      el.scrollWidth <= el.clientWidth &&
      doc.scrollHeight <= doc.clientHeight
    );
  });
  expect(fits, 'the error card fits 1280×720').toBe(true);

  // "Reload page" renders the page again (which throws again here) without taking anything down.
  await main.getByRole('button', { name: 'Reload page' }).click();
  await expect(main.getByText('This page hit an error')).toBeVisible();

  // Another page still opens and has no error card.
  await page.goto('/?scenario=live&page=settings');
  await expect(main.locator('h1')).toHaveText('Settings');
  await expect(main.getByText('This page hit an error')).toHaveCount(0);
});
