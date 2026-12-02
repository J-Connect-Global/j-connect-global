import { expect, test } from '@playwright/test';
import { verifyPurposeGuideCards } from './purpose-guide-card-support.mjs';

test('Eight photographic purpose guides form a four-column grid with distinct route and article links', async ({ page }) => {
  const { section, cards } = await verifyPurposeGuideCards(page, 4);
  await section.screenshot({ path: test.info().outputPath('purpose-guide-desktop.png'), animations: 'disabled' });
  await cards.first().scrollIntoViewIfNeeded();
  await cards.first().locator('.living-route-main').click();
  await expect(page).toHaveURL(/\/living\/routes\/new-arrival\/$/);
  await page.goBack({ waitUntil: 'load' });
  await cards.first().locator('.living-route-articles a').first().click();
  await expect(page).toHaveURL(/\/living\/germany-first-30-days\/$/);
});
