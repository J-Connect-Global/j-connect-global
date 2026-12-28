import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, openRoute } from './support.mjs';

for (const language of ['ja', 'en']) {
  test(`Christmas Eve explainer is listed with two venues and credited archive photos (${language})`, async ({ page }) => {
    const hub = `/germany/${language}/events/`;
    const route = `${hub}news/nrw-christmas-together-2026/`;
    await openRoute(page, hub);
    const grid = page.locator('#newsGrid');
    const link = grid.locator(`a[href="${route}"]`);
    await expect(link).toHaveCount(1);

    // Mobile news lists show twelve eligible cards at a time. An older article
    // must remain reachable through the actual list controls as newer items arrive.
    const more = page.locator('#newsGrid + .jc-show-more');
    const maxExpansions = Math.ceil(await grid.locator('[data-news-card]').count() / 12);
    for (let i = 0; i < maxExpansions && !(await link.isVisible()); i++) {
      await expect(more).toBeVisible();
      await more.click();
    }
    await expect(link).toBeVisible();
    const [response] = await Promise.all([
      page.waitForNavigation({ waitUntil: 'load' }),
      link.click(),
    ]);
    expect(response?.ok(), `Opening ${route} from the news list failed`).toBe(true);
    await expect(page).toHaveURL(new RegExp(`${route}import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, openRoute } from './support.mjs';

for (const language of ['ja', 'en']) {
  test(`Christmas Eve explainer is listed with two venues and credited archive photos (${language})`, async ({ page }) => {
    const hub = `/germany/${language}/events/`;
    const route = `${hub}news/nrw-christmas-together-2026/`;
    await openRoute(page, hub);
));
    const body = page.locator('.article-body');
    await expect(body).toBeVisible();
    const venues = body.locator('table').first();
    await expect(venues.getByText('CAFE mittendrin', { exact: false }).first()).toBeVisible();
    await expect(venues.getByText('Theater an der Ruhr', { exact: false }).first()).toBeVisible();
    await expect(body.locator('.article-editorial-photo-gallery').first()).toBeVisible();
    await expect(body.locator('figcaption .article-photo-credit a').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    const archiveImages = page.locator('.article-hero-image, .article-body img');
    expect(await archiveImages.count()).toBeGreaterThanOrEqual(8);
    await expect.poll(async () => archiveImages.evaluateAll(async images => (
      await Promise.all(images.map(async image => {
        image.loading = 'eager';
        try { await image.decode(); } catch { return false; }
        return image.naturalWidth > 0 && Boolean(image.alt.trim());
      }))
    ).every(Boolean))).toBe(true);
    for (const link of await body.locator('a.article-inline-image-zoom').all()) {
      const imagePath = await link.getAttribute('href');
      expect(imagePath).toMatch(/^\/assets\/.*\.webp$/);
      expect((await page.request.get(imagePath)).ok()).toBe(true);
    }
  });
}
