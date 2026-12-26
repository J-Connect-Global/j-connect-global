import fs from 'node:fs';
import { expect, test } from '@playwright/test';

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
const { cities } = read('../../content/christmas-maps/venues.json');
const registry = read('../../content/registry/events.json');

for (const city of cities) {
  const venues = [...city.venues, ...(city.supplementary_venues || [])];
  const article = registry.find(entry => entry.slug === city.article_slug);
  for (const edition of ['ja', 'en']) {
    const url = article.url.replace('/ja/', `/${edition}/`);
    test(`${city.city} Christmas guide in ${edition}`, async ({ page }, testInfo) => {
      test.setTimeout(60_000);
      if (testInfo.project.name === 'mobile-chromium') {
        await page.setViewportSize({ width: 320, height: 800 });
      }
      // Verify the outgoing map request independently of Google's availability in CI.
      await page.route('https://www.google.com/maps/d/embed?**', route =>
        route.fulfill({ contentType: 'text/html', body: '<title>Google Maps test frame</title>' }));
      const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
      expect(response.status()).toBe(200);
      await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', edition);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${url}`);
      const body = page.locator('.article-body');
      const panel = body.locator('[data-cologne-schedule]');
      const timeline = panel.locator('.cologne-timeline');
      const scheduleTable = panel.locator('.market-city-hours');
      const comparison = body.locator('.cologne-venue-table');
      const map = body.locator('[data-cologne-map]');
      await expect(panel.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
      await expect(timeline).toBeVisible();
      await expect(scheduleTable).toBeHidden();
      await expect(timeline.locator('tbody tr')).toHaveCount(venues.length);
      await expect(scheduleTable.locator('tbody tr')).toHaveCount(venues.length);
      await expect(comparison.locator('tbody tr')).toHaveCount(venues.length);
      const tableTab = panel.getByRole('tab').last();
      await panel.getByRole('tab').first().focus();
      await panel.getByRole('tab').first().press('ArrowRight');
      await expect(tableTab).toBeFocused();
      await expect(scheduleTable).toBeVisible();
      if (city.city === 'neuss') {
        const dates = ['2026-12-05', '2026-12-06', '2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20'];
        const row = scheduleTable.locator('tbody tr').nth(4);
        await expect(row.locator('td').nth(1).locator('time')).toHaveText(dates);
        const bars = timeline.locator('tbody tr').nth(4).locator('.market-timeline-limited');
        expect(await bars.evaluateAll(nodes => nodes.flatMap(node => [node.dataset.from, node.dataset.to]))).toEqual(dates);
        await expect(timeline.locator('tbody tr').nth(1).locator('[data-status="pending"][data-date="2027-01-01"]')).toHaveCount(1);
      }
      if (city.city === 'duesseldorf') {
        const market = scheduleTable.locator('tbody tr').nth(1);
        await expect(market.locator('li').filter({ hasText: '2026-12-26' })).toContainText('14:00–20:00');
        await expect(timeline.locator('tbody tr').nth(1).locator('.cologne-timeline-closed[data-date="2026-12-25"]')).toHaveCount(1);
        await expect(scheduleTable.locator('tbody tr').first().locator('time[datetime="2027-01-03"]')).toHaveCount(1);
      }
      const mapFigure = map.locator('#cologne-map-illustration figure');
      const mapImage = mapFigure.locator('img');
      await expect(mapImage).toBeVisible();
      await mapImage.scrollIntoViewIfNeeded();
      await expect.poll(() => mapImage.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      await mapFigure.locator('a.article-inline-image-zoom').click();
      const lightbox = page.locator('#jc-article-image-dialog');
      await expect(lightbox).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(lightbox).toBeHidden();
      await map.getByRole('tab').last().click();
      await expect(map.locator('select')).toHaveCount(0);
      if (city.google_my_maps_id) {
        const mapFrame = map.locator('iframe');
        const embed = new URL(await mapFrame.getAttribute('src'));
        const viewer = new URL(await map.locator('[data-map-external]').getAttribute('href'));
        expect(embed.searchParams.get('mid')).toBe(city.google_my_maps_id);
        expect(viewer.searchParams.get('mid')).toBe(city.google_my_maps_id);
        expect(embed.searchParams.get('hl')).toBe(edition);
        const center = embed.searchParams.get('ll');
        const zoom = embed.searchParams.get('z');
        expect(viewer.searchParams.get('ll')).toBe(center);
        expect(viewer.searchParams.get('z')).toBe(zoom);
        const [latitude, longitude] = center.split(',').map(Number);
        const { width, height } = await mapFrame.boundingBox();
        const worldSize = 256 * Math.pow(2, Number(zoom));
        const y = degrees => Math.log(Math.tan(Math.PI / 4 + degrees * Math.PI / 360)) / (2 * Math.PI);
        for (const venue of venues) {
          expect(Math.abs(venue.lon - longitude) * worldSize / 360).toBeLessThan(width / 2 - 30);
          expect(Math.abs(y(venue.lat) - y(latitude)) * worldSize).toBeLessThan(height / 2 - 72);
        }
      } else {
        await expect(map.locator('#cologne-map-google a[href*="/maps/search/"]')).toHaveCount(venues.length);
      }
      for (const [index, venue] of venues.entries()) {
        const number = String.fromCodePoint(0x2460 + index);
        const coords = `${venue.lat},${venue.lon}`;
        const heading = body.locator('h3.article-heading-with-map').filter({ hasText: new RegExp(`^${number} `) });
        await expect(heading).toHaveCount(1);
        const headingLink = await heading.locator('a.article-heading-map').getAttribute('href');
        const headingQuery = new URL(headingLink).searchParams.get('query');
        if (city.city !== 'cologne') expect(headingQuery).toBe(coords);
        const figure = heading.locator('xpath=following-sibling::*[1][self::figure] | following-sibling::*[1][@data-article-gallery]/figure');
        if (await figure.count()) {
          await expect(figure.locator('img')).toHaveCount(1);
          await expect(figure.locator('figcaption')).toBeVisible();
          const img = figure.locator('img');
          await img.scrollIntoViewIfNeeded();
          await expect.poll(() => img.evaluate(node => node.complete && node.naturalWidth > 0
            && node.getAttribute('src') !== node.dataset.fallbackSrc)).toBe(true);
        }
        const spots = [scheduleTable, comparison, timeline].map(table => table.locator('tbody tr').nth(index));
        for (const spot of spots) {
          const label = spot.locator('td, th').first();
          await expect(label).toContainText(number);
          const href = await spot.locator('a.article-heading-map').getAttribute('href');
          if (city.city !== 'cologne') expect(new URL(href).searchParams.get('query')).toBe(coords);
          else expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\//);
        }
      }
      await map.getByRole('tab').first().click();

      const localFood = body.locator('.cologne-local-food-grid');
      const standardFood = body.locator('.cologne-food-grid:not(.cologne-local-food-grid)');
      await expect(localFood.locator('.cologne-food-card').first()).toBeVisible();
      await expect(standardFood.locator('.cologne-food-card').first()).toBeVisible();
      await expect(standardFood.locator('.bird-card-media').first()).toHaveCSS('aspect-ratio', '4 / 3');
      const images = await page.locator('.article-hero-image, .cologne-food-grid img').all();
      for (const image of images) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      }
      const cards = body.locator('.reader-inline-card a[data-reader-card]');

      const expectedLinks = [`/germany/${edition}/events/columns/christmas-market-food-guide/`,
        `/germany/${edition}/learn-german/christmas-market-phrases/`];
      for (const href of expectedLinks) {
        const inlineLink = body.locator(`p > a[href="${href}"]`);
        await expect(inlineLink).toHaveCount(1);
        await expect(inlineLink).toBeVisible();
        await expect(inlineLink).toHaveAccessibleName(/\S+/);
        expect((await page.request.get(href)).ok()).toBe(true);
      }
      for (const card of await cards.all()) {
        const image = card.locator('img');
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      }
      const faq = body.locator('.cologne-faq');
      await expect(faq.locator('h3').first()).toBeVisible();
      expect(await faq.locator('h3').first().evaluate(h => getComputedStyle(h, '::before').content)).toContain('Q');
      expect(await faq.locator('p').first().evaluate(p => getComputedStyle(p, '::before').content)).toContain('A');
      const references = page.locator('section.official-source-section');
      await expect(references.locator('.cologne-source-grid')).toBeVisible();
      expect(await page.locator('#reader-related-articles').evaluate(node =>
        Boolean(node.compareDocumentPosition(document.querySelector('section.official-source-section')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
    });
  }
}

for (const edition of ['ja', 'en']) {
  test.describe(`Christmas timetable without JavaScript (${edition})`, () => {
    test.use({ javaScriptEnabled: false });
    test('Neuss exposes the timetable and hides the tab controls', async ({ page }) => {
      await page.goto(`/germany/${edition}/events/neuss-christmas-markets-2026-guide/`);
      await expect(page.locator('.market-city-hours')).toBeVisible();
      await expect(page.locator('.cologne-schedule-switches')).toBeHidden();
      await expect(page.locator('.market-city-hours time[datetime="2027-01-06"]')).toBeVisible();
    });
  });
}
