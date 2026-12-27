import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, openRoute } from './support.mjs';

for (const language of ['ja', 'en']) {
  test(`Christmas Eve explainer is listed with two venues and credited archive photos (${language})`, async ({ page }) => {
    const hub = `/germany/${language}/events/`;
    const route = `${hub}news/nrw-christmas-together-2026/`;
    await openRoute(page, `${hub}?section=news#news`);
    const newsLink = page.locator(`#newsGrid a[href="${route}"]`);
    await expect(newsLink).toHaveCount(1);
    // Mobile lists reveal 12 cards at a time; follow the real pagination control.
    const showMore = page.locator('#newsGrid + .jc-show-more');
    const cardCount = await page.locator('#newsGrid > [data-news-card]').count();
    for (let attempt = 0; attempt < cardCount && !(await newsLink.isVisible()); attempt++) {
      await expect(showMore).toBeVisible();
      await showMore.click();
    }
    await expect(newsLink).toBeVisible();
    await newsLink.click();
    await expect(page).toHaveURL(url => url.pathname === route);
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
