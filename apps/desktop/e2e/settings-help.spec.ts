// Settings → Help fits 1280×720 and its buttons work against the preview's fake Rust side.
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test('Settings → Help fits, copies the diagnostics and switches crash reports', async ({
  page,
}, info) => {
  await page.goto('/?scenario=live&page=settings');
  const main = page.locator('main');
  await expect(main.locator('h1')).toHaveText('Settings');
  await main.getByRole('button', { name: 'Help' }).click();

  await expect(main.getByRole('button', { name: 'Report a bug' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Open log folder' })).toBeVisible();
  await expect(page.locator('#boot')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: join(info.project.outputDir, 'pages', 'help', 'settings-help.png'),
  });

  const fits = await page.evaluate(() => {
    const doc = document.documentElement;
    return doc.scrollHeight <= doc.clientHeight && doc.scrollWidth <= doc.clientWidth;
  });
  expect(fits, 'Settings → Help fits 1280×720').toBe(true);

  const reports = main.getByRole('checkbox', { name: /Send anonymous crash reports/ });
  await expect(reports).not.toBeChecked();
  await reports.check();
  await expect(reports).toBeChecked();

  await main.getByRole('button', { name: 'Copy diagnostics' }).click();
  await expect(main.getByRole('button', { name: 'Copied' })).toBeVisible();
  await expect(main.getByText(/didn't work/)).toHaveCount(0);
});
