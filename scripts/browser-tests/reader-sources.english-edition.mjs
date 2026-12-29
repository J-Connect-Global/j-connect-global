import { expect, test } from '@playwright/test';
import { openRoute, assertNoHorizontalOverflow } from './support.mjs';

for (const lang of ['ja', 'en']) {
  test(`${lang} groups theatre links after recommendations and loads a full-width lead`, async ({ page }) => {
    await openRoute(page, `/germany/${lang}/events/germany-opera-ballet-classical-guide/`);
    const sources = page.locator('.reader-related-footer + .reader-sources');
    await expect(sources.locator('h2')).toBeVisible();
    await expect(sources.locator('h3')).toHaveCount(3);
    await expect(sources.locator('a')).toHaveCount(5);
    const lead = page.locator('.guide-gallery > figure img[src$="germany-theatre-2027-cologne-01.webp"]');
    await lead.scrollIntoViewIfNeeded();
    const size = await lead.evaluate(async img => {
      await img.decode();
      const actual = new Image();
      actual.src = img.currentSrc;
      await actual.decode();
      return { pixels: actual.naturalWidth, slot: img.clientWidth };
    });
    expect(size.pixels).toBeGreaterThanOrEqual(size.slot);
    await lead.click();
    await expect(page.locator('#jc-article-image-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#jc-article-image-dialog')).toBeHidden();
    await assertNoHorizontalOverflow(page);
  });

  test(`${lang} keeps the source anchor and dated references on the outlet guide`, async ({ page }) => {
    await openRoute(page, `/germany/${lang}/living/nrw-winter-outlet-shopping/`);
    const oldId = '3-ルールモント-12月26-27日は営業-クリスマスセールは24日まで';
    const currentId = '3-ルールモント-12月26-27日は営業-新セールは2月14日まで';
    await expect(page.locator(`[id="${oldId}"]`)).toHaveCount(1);
    await expect(page.locator(`h2[id="${currentId}"] .article-anchor-alias[id="${oldId}"]`)).toHaveCount(1);
    const sources = page.locator('.reader-related-footer + .reader-sources');
    await expect(sources.locator('h2[id="公式情報-参考ソース"]')).toBeVisible();
    await expect(sources.locator('a[href*="ochtrup"]').first()).toBeVisible();
    await expect(sources).toContainText('2026');
    await assertNoHorizontalOverflow(page);
  });

  test(`${lang} never stretches a small original across the bread gallery`, async ({ page }) => {
    await openRoute(page, `/germany/${lang}/events/columns/german-bread-culture/`);
    const photo = page.locator('.guide-gallery img[src$="c003-martin-weckmann.webp"]');
    await photo.scrollIntoViewIfNeeded();
    await photo.evaluate(img => img.decode());
    await expect(photo).toBeVisible();
    await expect.poll(() => photo.evaluate(img => img.clientWidth <= Number(img.getAttribute('width')))).toBe(true);
    await assertNoHorizontalOverflow(page);
  });
}
