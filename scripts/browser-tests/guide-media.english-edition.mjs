import { expect, test } from '@playwright/test';
import { openRoute, assertNoHorizontalOverflow } from './support.mjs';

for (const [slug, counts] of [
  ['nrw-winter-scenic-day-trips', [9, 9, 9, 9]],
  ['duesseldorf-family-trip', [9, 8, 9]],
  ['cologne-family-trip', [9, 2, 2]]
]) {
  for (const lang of ['ja', 'en']) {
    test(`${lang} ${slug}: map choices, sources and return focus`, async ({ page }) => {
      const maps = [];
      await page.route('https://www.google.com/maps**', route => {
        maps.push(new URL(route.request().url()).searchParams.get('q'));
        return route.fulfill({ contentType: 'text/html', body: '<title>Map</title>' });
      });
      await openRoute(page, `/germany/${lang}/living/${slug}/`);
      const map = page.locator('.guide-map');
      const tabs = map.getByRole('tab');
      const stops = page.locator('.article-body a.article-heading-map');
      await expect(stops).toHaveCount(counts.length);
      await expect(map.locator('iframe')).toHaveCount(0);
      await tabs.first().press('ArrowRight');
      for (let i = 0; i < counts.length; i++) {
        const url = await stops.nth(i).getAttribute('href');
        if (i) await map.locator('select').selectOption(String(i));
        await expect(map.locator('.guide-map-links a')).toHaveAttribute('href', url);
        await expect.poll(() => maps.at(-1)).toBe(new URL(url).searchParams.get('query'));
      }
      await assertNoHorizontalOverflow(page);
      await tabs.last().press('Home');
      await expect(map.locator('figure')).toBeVisible();
      const groups = page.locator('.guide-gallery');
      await expect(groups).toHaveCount(counts.length);
      for (const [i, size] of counts.entries()) {
        const group = groups.nth(i);
        const previews = group.locator('.cologne-gallery-previews figure:visible');
        await expect(previews).toHaveCount(Math.min(4, size - 1));
        if (size > 5) await expect(previews.last()).toContainText('+' + (size - 4));
        const first = group.locator('a.article-inline-image-zoom').first();
        if (page.viewportSize().width < 900) await first.tap();
        else await first.click();
        const dialog = page.locator('#jc-article-image-dialog');
        await expect(dialog).toBeVisible();
        await page.keyboard.press('ArrowLeft');
        await expect(dialog.locator('.jc-article-gallery-position')).toHaveText(`${size} / ${size}`);
        await expect(dialog.locator('.jc-article-gallery-caption a').first()).toHaveAttribute('href', /^https:/);
        await dialog.locator('.jc-article-lightbox-toolbar button').nth(1).click();
        await expect(dialog.locator('.jc-article-gallery-position')).toHaveText(`1 / ${size}`);
        await page.keyboard.press('Escape');
        await expect(first).toBeFocused();
      }
      await assertNoHorizontalOverflow(page);
    });
  }
}

for (const lang of ['ja', 'en']) {
  test(`${lang} E034 ice rinks: no overview map, preserve venue links and galleries`, async ({ page }) => {
    const requests = [];
    await page.route('https://www.google.com/maps**', route => {
      requests.push(route.request().url());
      return route.abort();
    });
    await openRoute(page, `/germany/${lang}/events/nrw-ice-rinks-winter-2026-27/`);
    const body = page.locator('.article-body');
    await expect(body.locator('.guide-map, .cologne-map-switches, iframe[src*="google.com/maps"], img[src*="nrw-ice-rinks-winter-2026-27-guide-map"]')).toHaveCount(0);
    const stops = body.locator('a.article-heading-map');
    await expect(stops).toHaveCount(3);
    const queries = ['51.22581124,6.77890778', '50.936257,6.960679', '51.49007,7.03724'];
    for (let i = 0; i < queries.length; i++) {
      const stop = stops.nth(i);
      await expect(stop).toBeVisible();
      await expect(stop).toHaveAttribute('target', '_blank');
      expect(new URL(await stop.getAttribute('href')).searchParams.get('query')).toBe(queries[i]);
    }
    // The lightbox upgrades the source photo-gallery class to guide-gallery.
    const galleries = body.locator('.guide-gallery.is-gallery-ready[data-article-gallery="inline"]');
    await expect(galleries).toHaveCount(3);
    for (const [i, photos] of [6, 7, 8].entries()) {
      await expect(galleries.nth(i).locator('a.article-inline-image-zoom')).toHaveCount(photos);
    }
    await expect(body.locator('img[src*="nrw-ice-rinks-2026-27-seasons"]')).toHaveCount(1);
    expect(requests).toEqual([]);
    await assertNoHorizontalOverflow(page);
  });
}
