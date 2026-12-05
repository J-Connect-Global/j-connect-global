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
    for (const asset of ['cologne-angel-market-20261204', 'cologne-harbor-market-20261204', 'cologne-christmas-market-3d-winter-20261205']) {
      const image = article.locator(`img[src*="${asset}"]`);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    }
    const map = article.locator('img[src="/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp"]');
    await expect(map).toHaveCount(1);
    // With a width-descriptor srcset, naturalWidth is density-corrected to
    // the selected layout slot. Decode the actual original separately without srcset.
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    const originalDimensions = await map.evaluate(async node => {
      const original = new Image();
      original.src = node.src;
      await original.decode();
      return { width: original.naturalWidth, height: original.naturalHeight };
    });
    expect(originalDimensions).toEqual({ width: 1440, height: 960 });
    await expect(map.locator('xpath=ancestor::a[1]')).toHaveAttribute('href', '/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const relatedGuide = article.locator(`a[href="/germany/${edition}/events/columns/christmas-market-food-guide/"]`);
    await expect(relatedGuide).toBeVisible();
    expect((await page.request.get(`/germany/${edition}/events/columns/christmas-market-food-guide/`)).ok()).toBe(true);
  });
}
