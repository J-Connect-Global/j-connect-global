import { test, expect } from '@playwright/test';

const slug = 'nuremberg-christkindlesmarkt-2026-guide';
const venueNames = ['Hauptmarkt', 'Hans-Sachs-Platz', 'Rathausplatz', 'Original Regional', 'Feuerzangenbowle'];
const mapQueries = ['49.45369,11.07735', '49.45361,11.08006', '49.45466,11.07741', '49.4552303,11.0770971', '49.4530101,11.0763508'];
const foods = new Map([
  ['Drei im Weggla', '/assets/images/events/nuremberg-food-drei-im-weggla-ai-20261206.webp'],
  ['Lebkuchen', '/assets/images/events/nuremberg-food-lebkuchen-ai-20261206.webp'],
  ['Feuerzangenbowle', '/assets/images/events/nuremberg-food-feuerzangenbowle-ai-20261206.webp'],
  ['Glühwein', '/assets/images/events/cologne-food-gluehwein-ai-20261205.webp'],
  ['Kinderpunsch', '/assets/images/events/cologne-food-kinderpunsch-ai-20261205.webp'],
  ['Gebrannte Mandeln', '/assets/images/events/cologne-food-gebrannte-mandeln-ai-20261205.webp']
]);

async function openGuide(page, edition) {
  await page.addInitScript(() =>  window === window.top && localStorage.setItem('jconnect_cookie_consent', 'denied'));
  const response = await page.goto(`/germany/${edition}/events/${slug}/`);
  expect(response.ok()).toBe(true);
  await expect(page.locator('#cookie-banner')).toHaveCount(0);
  await page.evaluate(async () => { await document.fonts.ready; });
}

async function saveScreenshot(target, testInfo, edition, section, options = {}) {
  const name = `nuremberg-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

for (const edition of ['ja', 'en']) {
  const mapAsset = `/assets/images/events/nuremberg-christmas-market-3d-winter-${edition}-20261207.webp`;

  test(`Nuremberg guide presents five distinct venues and a readable food cards (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await openGuide(page, edition);
    const header = page.locator('header.article-header');
    const article = page.locator('.article-body');
    await expect(header).toHaveClass(/article-header--compact/);
    await expect(header).toHaveClass(/article-header--standard/);
    await expect(header.locator('.article-header-actions .article-ai-link')).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(header.getByRole('button', { name: /チェックリストに追加|Add to checklist/ })).toHaveCount(0);
    await expect(header.locator('h1')).toHaveText(edition === 'ja'
      ? 'ニュルンベルクのクリスマスマーケット完全ガイド'
      : 'Nuremberg Christmas markets: complete guide');
    await expect(header.locator('.article-summary, .article-freshness, .article-ai-notice, time')).toHaveCount(0);
    await expect(header.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    await expect(header.locator('.article-ai-link')).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    const actions = header.locator('[data-article-actions]');
    const controls = actions.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(controls).toHaveCount(3);
    for (const control of await controls.all()) await expect(control).toBeVisible();
    await expect(actions.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      expect(await controls.evaluateAll(nodes => {
        const bounds = nodes.map(node => node.getBoundingClientRect());
        return Math.min(...bounds.map(box => box.bottom)) > Math.max(...bounds.map(box => box.top));
      }), 'The three article actions should fit on one row').toBe(true);
    }
    await expect(page.locator('link[rel="stylesheet"][href^="/assets/css/cologne-guide.css?"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com/germany/${edition}/events/${slug}/`);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.datePublished).toBe('2026-10-30');
    expect(schema.headline).toBe(await header.locator('h1').innerText());
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    })).toEqual([1200, 630]);
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', '/assets/img/events/nuremberg-christkindlesmarkt-real-20261206.webp');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://j-connect-global.com/assets/img/events/nuremberg-christkindlesmarkt-real-20261206-og.jpg');
    await expect(page.locator('.article-hero-media .article-photo-credit')).toBeVisible();

    const venues = article.locator('h3.venue-heading');
    await expect(venues).toHaveCount(5);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑳]/ })).toHaveCount(5);
    const directions = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(directions).toHaveCount(0);
    for (let index = 0; index < venueNames.length; index += 1) {
      const heading = venues.nth(index);
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(label).toContainText(venueNames[index]);
      const figure = heading.locator('xpath=following-sibling::*[1][self::figure] | following-sibling::*[1][@data-article-gallery]/figure');
      if (index === 3) {
        await expect(figure.locator('img')).toHaveCount(0);
      } else {
        await expect(figure).toHaveClass(/article-inline-figure/);
        await expect(figure.locator('img')).toHaveAttribute('alt', /\S/);
        await expect(figure.locator('figcaption')).toContainText(/\S/);
      }
      const mapLink = heading.locator('a.article-heading-map');
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      await expect(mapLink).toHaveAccessibleName(edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps');
      await expect(mapLink).toHaveAttribute('target', '_blank');
      const destination = new URL(await mapLink.getAttribute('href'));
      expect(destination.origin + destination.pathname).toBe('https://www.google.com/maps/search/');
      expect(destination.searchParams.get('api')).toBe('1');
      expect(destination.searchParams.get('query')).toBe(mapQueries[index]);
      const icon = mapLink.locator('img.article-map-icon');
      await expect(icon).toHaveAttribute('src', '/assets/icons/google-maps-pin.png');
      await expect(icon).toHaveAttribute('alt', '');
      await expect(icon).not.toHaveAttribute('aria-haspopup', 'dialog');
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        const style = getComputedStyle(node);
        return link.width >= 44 && link.height >= 44 && link.left >= text.right
          && Number.parseFloat(style.borderLeftWidth) >= 3
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }), 'Venue names and map controls must not overlap').toBe(true);
    }
    const map = article.locator(`img[src="${mapAsset}"]`);
    await expect(map).toHaveCount(1);
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    await expect(article.locator(`img[src*="nuremberg-christmas-market-3d-winter-${edition === 'ja' ? 'en' : 'ja'}-20261207."]`)).toHaveCount(0);
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText(/OpenStreetMap/);
    await expect(mapFigure.locator('figcaption')).toContainText('ODbL');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '会場の位置は概略' : 'Venue locations are approximate');
    expect(await page.locator('.article-mobile-toc a, .article-sidebar-toc-list a').evaluateAll(links =>
      links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))))).toBe(true);

    const table = article.locator('.cologne-food-grid:not(.cologne-local-food-grid)');
    await expect(table).toHaveCount(1);
    await expect(table.locator('.cologne-food-card')).toHaveCount(foods.size);
    for (const [name, asset] of foods) {
      const card = table.locator('.cologne-food-card').filter({ has: page.getByRole('heading', { name: new RegExp(name, 'i') }) });
      await expect(card.locator('img')).toHaveAttribute('src', asset);
    }
    await expect(table).not.toContainText(/€|ユーロ|Zwetschgenmännle/);
    await expect(article.locator('#cologne-food-note')).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : /Food illustrations:/);
    const phrasesUrl = `/germany/${edition}/learn-german/christmas-market-phrases/`;
    await expect(article.locator(`.reader-inline-card a[data-reader-card][href="${phrasesUrl}"]`)).toHaveCount(1);
    await expect(page.locator(`#reader-related-articles .market-related-links a[href="${phrasesUrl}"]`).first()).toBeVisible();
    // The additional images have no layout box. Check them in the viewer below.
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.cologne-schedule img, [data-gallery-overflow] img)').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      await image.evaluate(async node => { await node.decode(); });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(table, testInfo, edition, 'food');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Nuremberg venue galleries open the remaining photos in sequence (${edition})`, async ({ page }) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const headings = page.locator('.article-body h3.venue-heading');
    const dialog = page.locator('#jc-article-image-dialog');
    for (let index = 0; index < 3; index += 1) {
      const gallery = headings.nth(index).locator('xpath=following-sibling::*[1][@data-article-gallery]');
      await gallery.scrollIntoViewIfNeeded();
      const previews = gallery.locator('.cologne-gallery-previews figure');
      await expect.poll(() => previews.count()).toBeGreaterThanOrEqual(8);
      const total = 1 + await previews.count();
      await expect(gallery.locator('.cologne-gallery-previews figure:visible')).toHaveCount(4);
      const more = previews.nth(3).locator('a.article-inline-image-zoom');
      await expect(more.locator('[data-gallery-more]')).toHaveText(`+${total - 4}`);
      await more.press('Enter');
      await expect(dialog).toBeVisible();
      const urls = await gallery.locator('a.article-inline-image-zoom').evaluateAll(links => links.map(link => link.href));
      expect(new Set(urls).size).toBe(total);
      const image = dialog.locator('img');
      const position = dialog.locator('.jc-article-gallery-position');
      // The fourth thumbnail opens image five. Advance through every photo, including the cover.
      for (let offset = 0; offset < total; offset += 1) {
        if (offset > 0) await page.keyboard.press('ArrowRight');
        const i = (4 + offset) % total;
        await expect(position).toHaveText(`${i + 1} / ${total}`);
        await expect(image).toHaveAttribute('src', urls[i]);
        await image.evaluate(node => node.decode());
        await expect(dialog.locator('.jc-article-gallery-caption .article-photo-credit')).toBeVisible();
      }
      await page.keyboard.press('ArrowLeft');
      await expect(position).toHaveText(`3 / ${total}`);
      await expect(image).toHaveAttribute('src', urls[2]);
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(more).toBeFocused();
    }
  });

  test(`Nuremberg photographs, map and food enlarge on the same page (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const url = page.url();
    const pages = context.pages().length;
    const triggers = [
      page.locator('.article-hero-image'),
      page.locator(`a.article-inline-image-zoom[href="${mapAsset}"]`),
      page.locator('h3.venue-heading').first().locator('xpath=following-sibling::*[1][self::figure] | following-sibling::*[1][@data-article-gallery]/figure').locator('a.article-inline-image-zoom'),
      page.locator('.cologne-food-grid:not(.cologne-local-food-grid) a.article-inline-image-zoom').first()
    ];
    const dialog = page.locator('#jc-article-image-dialog');
    for (const [index, trigger] of triggers.entries()) {
      await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(trigger).not.toHaveAttribute('target', '_blank');
      await trigger.scrollIntoViewIfNeeded();
      await trigger.press('Enter');
      await expect(dialog).toBeVisible();
      await expect.poll(() => dialog.locator('img').evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      if (index === 1) {
        await expect(dialog.locator('img')).toHaveAttribute('src', new URL(mapAsset, url).href);
        expect(await dialog.locator('img').evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual({ width: 1440, height: 960 });
        expect(await dialog.locator('img').evaluate(node => node.getBoundingClientRect().width)).toBeLessThanOrEqual(page.viewportSize().width);
        await saveScreenshot(page, testInfo, edition, 'map-lightbox');
        const actual = dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' });
        await actual.click();
        await expect(actual).toHaveAttribute('aria-pressed', 'true');
        await expect.poll(() => dialog.locator('img').evaluate(node => Math.round(node.getBoundingClientRect().width))).toBe(1440);
        await dialog.getByRole('button', { name: edition === 'ja' ? '全体表示' : 'Fit to screen' }).click();
      }
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(trigger).toBeFocused();
      expect(page.url()).toBe(url);
      expect(context.pages().length).toBe(pages);
    }
  });
}
