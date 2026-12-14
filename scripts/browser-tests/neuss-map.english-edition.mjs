import { test, expect } from '@playwright/test';

const slug = 'neuss-christmas-markets-2026-guide';
const locations = ['Münsterplatz', 'Am Konvent', 'Freithof', 'Further Nikolausmarkt', 'Wetthalle'];

for (const edition of ['ja', 'en']) {
  test(`Neuss bilingual map, five venues and 2026 opening hours (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(75_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    const route = `/germany/${edition}/events/${slug}/`;
    const response = await page.goto(route);
    expect(response.ok()).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('lang', edition);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${route}`);
    const main = page.locator('main.article-main');
    await expect(main).toBeVisible();
    const hero = main.locator('.article-hero-image');
    await expect(hero).toHaveCount(1);

    const imagePath = `/assets/images/events/neuss-christmas-market-3d-winter-${edition}-20261207.webp`;
    const map = main.locator(`img[src="${imagePath}"]`);
    await expect(map).toHaveCount(1);
    await expect(main.locator('img[src*="/christmas-maps-2026/neuss-christmas-map-2026-"]')).toHaveCount(0);
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    await map.scrollIntoViewIfNeeded();
    await expect(map).toBeVisible();
    // Responsive srcset width descriptors may report a density-corrected naturalWidth.
    // Check that the rendered image actually loaded, then decode the original URL
    // without srcset to assert the source raster's native dimensions.
    await expect.poll(() => map.evaluate(img => img.complete && img.naturalWidth > 0 && img.naturalHeight > 0)).toBe(true);
    const decodedDimensions = await page.evaluate(async src => {
      const probe = new Image();
      probe.src = src;
      await probe.decode();
      return { width: probe.naturalWidth, height: probe.naturalHeight };
    }, imagePath);
    expect(decodedDimensions).toEqual({ width: 1440, height: 960 });
    await expect(map.locator('xpath=ancestor::figure[1]').locator('figcaption')).toContainText('OpenStreetMap');

    const mapTable = main.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(mapTable).toHaveCount(1);
    const rows = mapTable.locator('tbody tr');
    await expect(rows).toHaveCount(5);
    for (const [index, place] of locations.entries()) {
      const row = rows.nth(index);
      await expect(row).toContainText(place);
      await expect(row.locator('a[href*="google.com/maps/search/"]')).toHaveCount(1);
    }
    await expect(rows.nth(2)).toContainText(edition === 'ja' ? '終了' : 'ended');

    const entireArticle = await main.innerText();
    expect(entireArticle).toContain('2026');
    expect(entireArticle).toContain('2027');
    const schedule = main.locator('[data-market-schedule]');
    await schedule.getByRole('tab').last().click();
    const hours = schedule.locator('.market-city-hours tbody tr').nth(3);
    await expect(hours).toBeVisible();
    await expect(hours).toContainText(edition === 'ja' ? '土14:00–21:00' : 'Sat 14:00–21:00');
    await expect(hours).toContainText(edition === 'ja' ? '日11:00–20:00' : 'Sun 11:00–20:00');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2),
      'No horizontal page overflow on this viewport').toBe(true);
    expect(errors).toEqual([]);

    const capture = async (target, key) => {
      const pathname = testInfo.outputPath(`neuss-${edition}-${testInfo.project.name}-${key}.png`);
      await target.screenshot({ path: pathname, animations: 'disabled' });
      await testInfo.attach(`neuss-${edition}-${testInfo.project.name}-${key}`, { path: pathname, contentType: 'image/png' });
    };
    await capture(map.locator('xpath=ancestor::figure[1]'), 'map');
    await capture(mapTable, 'locations');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await capture(page, 'header');
  });
}
