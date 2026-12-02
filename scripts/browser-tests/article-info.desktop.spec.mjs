import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, openRoute } from './support.mjs';

test('Text-only graphics become native article information while genuine charts and photographs remain', async ({ page }) => {
  await openRoute(page, '/germany/ja/living/germany-waste-sorting-guide/');
  const block = page.locator('.article-info-block').filter({ hasText: '瓶を捨てる前に' });
  await expect(block.getByRole('table')).toBeVisible();
  await expect(block.getByRole('table').getByRole('row')).toHaveCount(4);
  expect(await block.evaluate(element => element.getBoundingClientRect().height)).toBeLessThan(500);
  await expect(page.locator('.article-body img[src$=".webp"]').first()).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await openRoute(page, '/germany/ja/living/armenia-travel-guide/');
  await expect(page.locator('.article-body img[src$="armenia-route-overview.svg"]')).toHaveCount(1);
});
