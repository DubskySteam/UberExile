// Settings → Data fits 1280×720 in every scenario and lists the sizes the fake Rust side reports.
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { SCENARIOS } from '../preview/scenarios';

for (const scenario of SCENARIOS) {
  test(`Settings → Data fits and lists the storage (${scenario})`, async ({ page }, info) => {
    await page.goto(`/?scenario=${scenario}&page=settings`);
    const skip = page.getByRole('button', { name: 'Skip setup' });
    const main = page.locator('main');
    await expect(page.locator('main h1, #quick-start-title').first()).toBeVisible();
    // A first start shows the quick start over the page; skipping it keeps the page.
    if (await skip.isVisible()) await skip.click();
    await expect(main.locator('h1')).toHaveText('Settings');
    await main.getByRole('button', { name: 'Data', exact: true }).click();

    await expect(main.getByText('Browser cache')).toBeVisible();
    await expect(main.getByText('59 MB')).toBeVisible();
    await expect(main.getByText('Data per league')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(info.project.outputDir, 'pages', 'data', `settings-data-${scenario}.png`),
    });
    const fits = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollHeight <= doc.clientHeight && doc.scrollWidth <= doc.clientWidth;
    });
    expect(fits, 'Settings → Data fits 1280×720').toBe(true);
    await expect(main.getByText(/didn't work/)).toHaveCount(0);
  });
}
