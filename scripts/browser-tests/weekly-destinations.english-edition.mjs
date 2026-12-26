import { expect, test } from '@playwright/test';
import { openRoute, assertNoHorizontalOverflow } from './support.mjs';

for (const lang of ['ja', 'en']) {
  test(`${lang} shows a real photo in every weekend destination and keeps credits accessible`, async ({ page }) => {
    test.setTimeout(120_000);
    await openRoute(page, `/germany/${lang}/living/duesseldorf-weekend-trips/`);
    const body = page.locator('.article-body');
    const map = body.locator('.travel-atlas');
    await expect(map).toHaveCount(3);
    await expect(body.locator('.guide-map, .cologne-map-switches, iframe[src*="google.com/maps"]')).toHaveCount(0);
    const durations = lang === 'ja'
      ? ['日帰り（14か所）', '1泊2日（15か所）', '2泊3日（4か所）']
      : ['Day trips (14)', '1 night, 2 days (15)', '2 nights, 3 days (4)'];
    await expect(body.locator('.travel-atlas-duration-heading')).toHaveText(durations);
    const allTargets = [];
    for (const [i, [start, count]] of [[1, 14], [15, 15], [30, 4]].entries()) {
      const panel = map.nth(i);
      await expect(panel).toBeVisible();
      const pins = panel.locator('.christmas-atlas-map-markers a');
      const index = panel.locator('.christmas-atlas-index a');
      await expect(pins).toHaveCount(count);
      await expect(index).toHaveCount(count);
      await expect(pins.locator('text')).toHaveText(Array.from({ length: count }, (_, n) => String(start + n)));
      await expect(index.locator('.christmas-atlas-number')).toHaveText(Array.from({ length: count }, (_, n) => String(start + n)));
      const targets = await pins.evaluateAll(links => links.map(a => a.getAttribute('href')));
      expect(await index.evaluateAll(links => links.map(a => a.getAttribute('href')))).toEqual(targets);
      expect(await pins.evaluateAll(links => links.every(a => !!document.getElementById(a.getAttribute('href').slice(1))))).toBe(true);
      allTargets.push(...targets);
      await pins.first().click();
      await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe(targets[0]);
      await index.last().click();
      await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe(targets.at(-1));
    }
    expect(new Set(allTargets).size).toBe(33);
    const galleries = body.locator('[data-article-gallery]');
    await expect(galleries).toHaveCount(33);
    // The Cologne viewer loads supporting photos when their destination enters the viewport.
    for (const gallery of await galleries.all()) {
      await gallery.scrollIntoViewIfNeeded();
      await expect(gallery).toHaveClass(/is-gallery-ready/);
    }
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
    expect(destinations.reduce((n, d) => n + d.photos.length, 0)).toBe(236);
    for (const { name, photos } of destinations) {
      expect(photos.length, name).toBeGreaterThanOrEqual(2);
      expect(photos.every(p => p.alt && p.credited), name).toBe(true);
    }
    const added = body.locator('img[src*="/t022-"],img[src$="/c023-zollverein-xii-2013.webp"]');
    await expect(added).toHaveCount(29);
    const windmillSelector = 'img[src$="/t022-haarlem-windmill.webp"]';
    for (const image of await added.and(body.locator(`img:not(${windmillSelector})`)).all()) {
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
    const windmill = page.locator(windmillSelector);
    const haarlem = galleries.filter({ has: windmill });
    await expect(haarlem.locator('[data-gallery-overflow]').filter({ has: windmill })).toHaveCount(1);
    const openHaarlem = haarlem.getByRole('button', {
      name: lang === 'ja' ? '残り2枚の写真を見る' : 'View 2 more photos'
    });
    await openHaarlem.click();
    const galleryDialog = page.locator('#jc-article-image-dialog');
    const galleryPosition = galleryDialog.locator('.jc-article-gallery-position');
    await expect(galleryPosition).toHaveText('5 / 6');
    await page.keyboard.press('ArrowRight');
    await expect(galleryPosition).toHaveText('6 / 6');
    const windmillPreview = galleryDialog.locator('img');
    await expect(windmillPreview).toHaveAttribute('src', /\/t022-haarlem-windmill\.webp$/);
    await expect.poll(() => windmillPreview.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    const creditLinks = galleryDialog.locator('.article-photo-credit a');
    await expect(creditLinks).toHaveCount(2);
    await expect(creditLinks.filter({ hasText: 'Wikimedia Commons' })).toBeVisible();
    await expect(creditLinks.filter({ hasText: 'CC BY-SA 3.0' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(galleryDialog).toBeHidden();
    await expect(openHaarlem).toBeFocused();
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
