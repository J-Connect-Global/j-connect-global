import { expect, test } from '@playwright/test';
import { openRoute, assertNoHorizontalOverflow } from './support.mjs';

for (const lang of ['ja', 'en']) {
  test(`${lang} shows a real photo in every weekend destination and keeps credits accessible`, async ({ page }) => {
    await openRoute(page, `/germany/${lang}/living/duesseldorf-weekend-trips/`);
    const body = page.locator('.article-body');
    const destinations = await body.evaluate(element => {
      const chapters = [...element.querySelectorAll(':scope > h3')].slice(0, 33);
      return chapters.map(heading => {
        const photos = [];
        for (let next = heading.nextElementSibling; next && !next.matches('h2,h3'); next = next.nextElementSibling) {
          for (const figure of (next.matches('figure') ? [next] : next.querySelectorAll('figure'))) {
            const image = figure.querySelector('img');
            if (image && !image.src.includes('-map-')) photos.push({
              src: image.getAttribute('src'),
              alt: image.alt,
              credited: !!figure.querySelector('figcaption :is(.article-photo-credit,.article-editorial-photo-credit)')
            });
          }
        }
        return { name: heading.textContent, photos };
      });
    });
    expect(destinations).toHaveLength(33);
    for (const { name, photos } of destinations) {
      expect(photos.length, name).toBeGreaterThan(0);
      expect(photos.every(p => p.alt && p.credited), name).toBe(true);
    }
    const added = body.locator('img[src*="/t022-"],img[src$="/c023-zollverein-xii-2013.webp"]');
    await expect(added).toHaveCount(24);
    for (const image of await added.all()) {
      await image.scrollIntoViewIfNeeded();
      const pixels = await image.evaluate(async img => {
        await img.decode();
        const file = new Image();
        file.src = img.currentSrc;
        await file.decode();
        return { loaded: file.naturalWidth, displayed: img.clientWidth };
      });
      expect(pixels.loaded).toBeGreaterThanOrEqual(pixels.displayed - 2);
    }
    const lead = body.locator('a.article-inline-image-zoom[href$="/t022-venlo.webp"]');
    await lead.click();
    await expect(page.locator('#jc-article-image-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#jc-article-image-dialog')).toBeHidden();
    await assertNoHorizontalOverflow(page);
  });
  test(`${lang} queues clicks before the image viewer has loaded`, async ({ page }) => {
    let release, requested;
    const gate = new Promise(resolve => { release = resolve; });
    const importStarted = new Promise(resolve => { requested = resolve; });
    await page.route('**/assets/js/article-image-lightbox.js', async route => {
      requested();
      await gate;
      await route.continue();
    });
    try {
      await page.goto(`/germany/${lang}/living/duesseldorf-weekend-trips/`, { waitUntil: 'domcontentloaded' });
      await importStarted;
      const lead = page.locator('a.article-inline-image-zoom[href$="/t022-venlo.webp"]');
      await expect(lead).toHaveAttribute('target', '_blank');
      await expect(lead).toHaveAttribute('rel', 'noreferrer');
      const url = page.url();
      await lead.evaluate(link => link.click());
      await expect(lead).not.toHaveAttribute('target', '_blank');
      expect(page.url()).toBe(url);
      await expect(page.locator('#jc-article-image-dialog')).toBeHidden();
    } finally {
      release();
    }
    await expect(page.locator('#jc-article-image-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#jc-article-image-dialog')).toBeHidden();
  });

}
