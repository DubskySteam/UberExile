// Page-fit rule: every main-window page fits 1280×720 without scrolling, in every preview
// scenario. Also saves a screenshot of each page to test-results/pages/<scenario>/<page>.png.
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { SCENARIOS } from '../preview/scenarios';
import { type Overflow, overflowLabel, overflowOf } from '../src/shells/main/dev/overflow';

/** Covers the whole `live` log replay, so pages are checked with all their content. */
const SETTLE_MS = 20_000;
/** Real time budget per page in the scenario test. */
const PER_PAGE_MS = 6_000;

/** A first start (`fresh`) opens the quick start over the pages; skip it (it has its own test). */
async function skipQuickStart(page: Page) {
  await expect(page.locator('main h1, #quick-start-title')).toBeVisible();
  const skip = page.getByRole('button', { name: 'Skip setup' });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('main h1')).toBeVisible();
}

async function open(page: Page, scenario: string, id: string) {
  await page.clock.install();
  await page.goto(`/?scenario=${scenario}&page=${id}`);
  await skipQuickStart(page);
  await page.clock.runFor(SETTLE_MS);
  await page.evaluate(() => document.fonts.ready);
}

async function pageIds(page: Page, scenario: string): Promise<string[]> {
  await page.goto(`/?scenario=${scenario}`);
  await skipQuickStart(page);
  return page.evaluate(() =>
    (window as unknown as { previewPages(): Promise<string[]> }).previewPages(),
  );
}

/** Overflow of the document and of the main content area; null = the page fits. */
async function measure(page: Page): Promise<{ document: Overflow | null; main: Overflow | null }> {
  const boxes = await page.evaluate(() => {
    const box = (el: Element) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    });
    const main = document.querySelector('main');
    if (!main) throw new Error('no <main> on the page');
    return { document: box(document.documentElement), main: box(main) };
  });
  return { document: overflowOf(boxes.document), main: overflowOf(boxes.main) };
}

const fitLabel = (o: Overflow | null) => (o ? overflowLabel(o) : 'fits');

for (const scenario of SCENARIOS) {
  test(`every page fits 1280×720 (${scenario})`, async ({ page }, info) => {
    const ids = await pageIds(page, scenario);
    expect(ids.length).toBeGreaterThan(2);
    // Each page loads, replays the scenario and is measured (~3 s); one test covers them all.
    test.setTimeout(10_000 + ids.length * PER_PAGE_MS);
    // The preview serves the built app's content security policy: anything it blocks (an image,
    // a font, a request) works in `pnpm dev` and breaks in the installed app.
    const blocked: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && m.text().includes('Content Security Policy'))
        blocked.push(m.text());
    });
    for (const id of ids) {
      await test.step(id, async () => {
        blocked.length = 0;
        await open(page, scenario, id);
        await page.screenshot({
          path: join(info.project.outputDir, 'pages', scenario, `${id}.png`),
        });
        const { document, main } = await measure(page);
        expect.soft(fitLabel(document), `${id}: document`).toBe('fits');
        expect.soft(fitLabel(main), `${id}: content area`).toBe('fits');
        expect.soft(blocked, `${id}: blocked by the content security policy`).toEqual([]);
      });
    }
  });
}

test('an overflowing page fails the check', async ({ page }) => {
  await open(page, 'live', 'dashboard');
  expect(await measure(page)).toEqual({ document: null, main: null });
  // A fixed-height block inside the page, as a page without PageLayout or <Card fill> would have.
  await page.evaluate(() => {
    const block = document.createElement('div');
    block.style.cssText = 'height: 2000px; flex-shrink: 0';
    document.querySelector('main h1')?.closest('header')?.after(block);
  });
  const { main } = await measure(page);
  expect(main?.down).toBeGreaterThan(1000);
});
