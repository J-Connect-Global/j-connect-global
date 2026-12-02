import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, openRoute } from './support.mjs';
const guides = JSON.parse(readFileSync(new URL('../../content/registry/living.json', import.meta.url))).filter(x => x.guide_scope === 'country' && x.published);
for (const guide of guides) {
  test(`${guide.slug} loads its credited photographs and map without overflow`, async ({ page }) => {
    await openRoute(page, guide.url);
    await expect(page.locator('h1')).toHaveCount(1);
    const reject = page.getByRole('button', {name:'拒否する', exact:true});
    if (await reject.isVisible()) await reject.click();
    const hero = page.locator('.article-hero-image');
    await expect.poll(() => hero.evaluate(x => x.complete && x.naturalWidth > 0)).toBe(true);
    await expect(page.locator('.article-hero-media .article-editorial-photo-credit')).toHaveText('J-Connect編集部撮影');
    for (const photo of await page.locator('.article-editorial-photo img').all()) {
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate(x => x.complete && x.naturalWidth > 0)).toBe(true);
      await expect(photo).toHaveAttribute('alt', /.+/);
    }
    const map = page.locator('.article-body img[src$="-route-overview.svg"]');
    await map.scrollIntoViewIfNeeded();
    await expect.poll(() => map.evaluate(x => x.complete && x.naturalWidth > 0)).toBe(true);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({path:test.info().outputPath(`${guide.slug}-map.png`)});
    await page.locator('.article-hero-media').scrollIntoViewIfNeeded();
    await page.screenshot({path:test.info().outputPath(`${guide.slug}.png`)});
  });
}
