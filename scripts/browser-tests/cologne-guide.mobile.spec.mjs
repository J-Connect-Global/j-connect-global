import { test, expect } from '@playwright/test';

for (const edition of ['ja', 'en']) {
  test(`Cologne Christmas guide is readable and its venue assets load (${edition})`, async ({ page }) => {
    const url = `/germany/${edition}/events/cologne-christmas-markets-2026-guide/`;
    await page.goto(url);
    await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
    const article = page.locator('.article-body');
    await expect(article).toContainText('2027');
    await expect(article).toContainText('Heumarkt');
    await expect(article.locator('table').first().locator('tbody tr')).toHaveCount(9);
    await expect(article.locator('[data-learn-de]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${url}`);
    for (const asset of ['cologne-angel-market-20261204', 'cologne-harbor-market-20261204', 'cologne-christmas-market-orientation-20261204']) {
      const image = article.locator(`img[src*="${asset}"]`);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const relatedGuide = article.locator(`a[href="/germany/${edition}/events/columns/christmas-market-food-guide/"]`);
    await expect(relatedGuide).toBeVisible();
    expect((await page.request.get(`/germany/${edition}/events/columns/christmas-market-food-guide/`)).ok()).toBe(true);
  });
}
