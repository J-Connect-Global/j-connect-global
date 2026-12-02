import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, openRoute } from './support.mjs';

test('Text-only waste diagram is a compact, readable native table in both themes', async ({ page }) => {
  await openRoute(page, '/germany/ja/living/germany-waste-sorting-guide/');
  const block = page.locator('.article-info-block').filter({ hasText: '瓶を捨てる前に' });
  await expect(block).toHaveCount(1);
  await expect(block.getByRole('table').getByRole('row')).toHaveCount(4);
  await expect(block).toContainText('青など他の色は緑へ');
  await expect(page.locator('img[src$="waste-glass-routes.svg"], a[href$="waste-glass-routes.svg"]')).toHaveCount(0);
  await block.scrollIntoViewIfNeeded();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((theme) => { document.documentElement.dataset.theme = theme; }, theme);
    await assertNoHorizontalOverflow(page);
    const dimensions = await block.evaluate((element) => ({
      width: element.clientWidth, contentWidth: element.scrollWidth,
      fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
      color: getComputedStyle(element).color, background: getComputedStyle(element).backgroundColor
    }));
    expect(dimensions.contentWidth).toBeLessThanOrEqual(dimensions.width + 2);
    expect(dimensions.fontSize).toBeGreaterThanOrEqual(14);
    expect(dimensions.fontSize).toBeLessThanOrEqual(17);
    expect(dimensions.color).not.toBe(dimensions.background);
  }
});
