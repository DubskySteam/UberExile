// First-run quick start: only a new install (`fresh`) sees it; every step fits 1280×720, applies
// its choice, and the last one opens the Dashboard. Screenshots: test-results/pages/quick-start/.
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const fits = (page: Page) =>
  page.evaluate(() => {
    const d = document.documentElement;
    return d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth;
  });

test('a first start walks through every step and lands on the Dashboard', async ({
  page,
}, info) => {
  await page.goto('/?scenario=fresh');
  const title = page.locator('#quick-start-title');
  await expect(title).toHaveText('Which game do you play?');
  await expect(page.locator('#boot')).toHaveCount(0);
  const next = page.getByRole('button', { name: 'Next' });
  const shot = async (n: number, name: string) => {
    // Fonts loaded and the selection's transition finished, so the screenshot shows the end state.
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(document.getAnimations().map((a) => a.finished));
    });
    await page.screenshot({
      path: join(info.project.outputDir, 'pages', 'quick-start', `${n}-${name}.png`),
    });
    expect.soft(await fits(page), `${name} fits 1280×720`).toBe(true);
  };

  await page.getByRole('radio', { name: /Path of Exile 2/ }).click();
  await expect(page.getByRole('radio', { name: /Path of Exile 2/ })).toBeChecked();
  await shot(1, 'game');
  await next.click();

  await expect(title).toHaveText('The game’s log file');
  await shot(2, 'client-txt');
  await next.click();

  await expect(title).toHaveText('Pick a look');
  await page.getByRole('button', { name: /Abyss/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'abyss');
  await shot(3, 'theme');
  await next.click();

  await expect(title).toHaveText('Pick a font');
  await page.getByRole('button', { name: /Atkinson/ }).click();
  await shot(4, 'font');
  await next.click();

  await expect(title).toHaveText('Hotkeys at a glance');
  // New installs: the new price check key and the preset chat commands on F6 / F7.
  await expect(page.getByRole('img', { name: 'Alt+Shift+F' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'F6' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'F7' })).toBeVisible();
  await shot(5, 'hotkeys');
  await next.click();

  await expect(title).toHaveText('Show what you play on Discord?');
  // On by default, like the tool itself.
  await expect(page.getByRole('radio', { name: /Yes, show it/ })).toBeChecked();
  await shot(6, 'discord');
  await page.getByRole('radio', { name: /No, keep it off/ }).click();
  await expect(page.getByRole('radio', { name: /No, keep it off/ })).toBeChecked();
  await next.click();

  await expect(title).toHaveText('Send anonymous crash reports?');
  await expect(next).toBeDisabled();
  await shot(7, 'crash-reports');
  await page.getByRole('radio', { name: /No thanks/ }).click();
  await page.getByRole('radio', { name: /Yes, send them/ }).click();
  await next.click();

  await expect(title).toHaveText('You’re set');
  const summary = page.locator('dl');
  await expect(summary).toContainText('Path of Exile 2');
  await expect(summary).toContainText('Abyss');
  await expect(summary).toContainText('Atkinson');
  await expect(summary).toContainText(/Discord\s*off/);
  await expect(summary).toContainText(/Crash reports\s*on/);
  await shot(8, 'done');

  await page.getByRole('button', { name: 'Open the Dashboard' }).click();
  await expect(page.locator('main h1')).toHaveText('Dashboard');
  await expect(title).toHaveCount(0);
});

test('Skip setup leaves crash reports off and closes the quick start', async ({ page }) => {
  await page.goto('/?scenario=fresh&page=settings');
  await page.getByRole('button', { name: 'Skip setup' }).click();
  await expect(page.locator('main h1')).toHaveText('Settings');
  await page.locator('main').getByRole('button', { name: 'Help' }).click();
  await expect(
    page.getByRole('checkbox', { name: /Send anonymous crash reports/ }),
  ).not.toBeChecked();
});

test('an existing install never sees the quick start', async ({ page }) => {
  await page.goto('/?scenario=live');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('#quick-start-title')).toHaveCount(0);
});
