import { expect, test } from '@playwright/test';
import { verifyPurposeGuideCards } from './purpose-guide-card-support.mjs';

test('Purpose guide cards fit phone and tablet with legible article links and responsive images', async ({ page }) => {
  const columns = page.viewportSize().width < 600 ? 1 : 2;
  const { section, cards } = await verifyPurposeGuideCards(page, columns);
  await section.screenshot({ path: test.info().outputPath('purpose-guide-mobile.png'), animations: 'disabled' });
  const target = cards.nth(1).locator('.living-route-articles a').first();
  await expect(target).toBeVisible();
  if (columns === 1) expect((await target.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await target.click();
  await expect(page).toHaveURL(/\/living\/rent-apartment-germany\/$/);
});
