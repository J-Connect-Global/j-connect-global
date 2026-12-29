import { test, expect } from '@playwright/test';

const slug = 'stuttgart-christmas-market-2026-guide';
const venues = [
  { ja: 'マルクト広場', de: 'Marktplatz', query: '48.77516,9.17843', photo: 'marktplatz' },
  { ja: 'シラー広場', de: 'Schillerplatz', query: '48.77715,9.1785', photo: 'schillerplatz' },
  { ja: 'シュロス広場', de: 'Schlossplatz', query: '48.77847,9.17976', photo: 'schlossplatz' },
  { ja: 'カール広場・骨董市', de: 'Karlsplatz', query: '48.77657,9.18093', photo: 'karlsplatz' }
];
const mapAsset = edition => `/assets/images/events/stuttgart-christmas-market-3d-winter-${edition}-20261206.webp`;

async function openGuide(page, edition) {
  await page.addInitScript(() =>  window === window.top && localStorage.setItem('jconnect_cookie_consent', 'denied'));
  const response = await page.goto(`/germany/${edition}/events/${slug}/`);
  expect(response.ok()).toBe(true);
  await expect(page.locator('#cookie-banner')).toHaveCount(0);
  await page.evaluate(async () => { await document.fonts.ready; });
}

async function scrollToTop(page) {
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

async function saveScreenshot(target, testInfo, edition, section, options = {}) {
  const name = `stuttgart-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

for (const edition of ['ja', 'en']) {
  test(`Stuttgart guide preserves four mapped squares, real photos and a readable food cards (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(75_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await openGuide(page, edition);
    const header = page.locator('header.article-header');
    const article = page.locator('.article-body');
    const title = header.locator('h1');
    await expect(header).toHaveClass(/article-header--compact/);
    await expect(header).toHaveClass(/article-header--standard/);
    await expect(header.locator('.article-header-actions .article-ai-link')).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(header.getByRole('button', { name: /チェックリストに追加|Add to checklist/ })).toHaveCount(0);
    await expect(header.locator('.article-summary, .article-freshness, .article-ai-notice, time')).toHaveCount(0);
    await expect(title).toHaveText(edition === 'ja'
      ? 'シュトゥットガルトのクリスマスマーケット完全ガイド'
      : 'Stuttgart Christmas market: complete guide');
    await expect(header.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    await expect(header.locator('.article-ai-link')).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);

    const controls = header.locator('.article-header-actions [data-share-trigger], .article-header-actions .jcr-article-actions button, .article-header-actions .jcr-article-actions a');
    await expect(controls).toHaveCount(3);
    for (const control of await controls.all()) await expect(control).toBeVisible();
    await expect(controls.first()).toHaveAttribute('data-share-trigger', 'true');
    await expect(controls.last()).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      expect(await controls.evaluateAll(nodes => {
        const boxes = nodes.map(node => node.getBoundingClientRect());
        return Math.min(...boxes.map(box => box.bottom)) > Math.max(...boxes.map(box => box.top));
      }), 'Share, save and My J-Connect should share a row').toBe(true);
    }
    await expect(page.locator('link[rel="stylesheet"][href^="/assets/css/cologne-guide.css?"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com/germany/${edition}/events/${slug}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', edition);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.datePublished).toBe('2026-11-01');
    expect(schema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    expect(schema.description).toBeTruthy();
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', '/assets/img/events/stuttgart-rooftops-real-20261206.webp');
    await expect(page.locator('.article-hero-media .article-photo-credit a')).toHaveCount(2);

    const headings = article.locator('h3.venue-heading');
    await expect(headings).toHaveCount(4);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑳]/ })).toHaveCount(4);
    const photoSources = [];
    for (const [index, venue] of venues.entries()) {
      const heading = headings.nth(index);
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(label).toContainText(venue.de);
      if (edition === 'ja') await expect(label).toContainText(venue.ja);
      expect(await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return Number.parseFloat(style.borderLeftWidth) >= 3 && style.borderLeftStyle !== 'none'
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }), 'The numbered square must have the shared accent and background').toBe(true);
      const figure = heading.locator('xpath=following-sibling::*[1][self::figure] | following-sibling::*[1][@data-article-gallery]/figure');
      if (index === 3) {
        await expect(figure.locator('img')).toHaveCount(0);
      } else {
        await expect(figure).toHaveClass(/article-inline-figure/);
        const leadPhoto = venue.de === 'Marktplatz'
          ? '/assets/images/events/stuttgart-marktplatz-rathaus-overlook-2024.webp'
          : `/assets/img/events/stuttgart-${venue.photo}-real-20261206.webp`;
        await expect(figure.locator('img')).toHaveAttribute('src', leadPhoto);
        photoSources.push(await figure.locator('img').getAttribute('src'));
        await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
        await expect(figure.locator('figcaption')).not.toContainText(/AI生成|AI.generated/i);
        const gallery = heading.locator('xpath=following-sibling::*[1][@data-article-gallery]');
        await gallery.scrollIntoViewIfNeeded();
        await expect(gallery).toHaveClass(/is-gallery-ready/);
        const photos = gallery.locator('.cologne-gallery-previews figure');
        const extraCount = await photos.count();
        if (venue.de === 'Marktplatz') {
          await expect(photos).toHaveCount(8);
          await expect(figure.locator('figcaption')).toContainText('2024');
          const photoPaths = await photos.locator('img').evaluateAll(images => images.map(image => image.getAttribute('src')));
          expect(new Set([leadPhoto, ...photoPaths]).size).toBe(9);
        } else {
          expect(extraCount).toBeGreaterThanOrEqual(venue.de === 'Schlossplatz' ? 5 : 4);
        }
        await expect(photos.filter({ visible: true })).toHaveCount(4);
        if (extraCount > 4) await expect(photos.nth(3).locator('[data-gallery-more]')).toHaveText(`+${extraCount - 3}`);
      }
      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      const destination = new URL(await mapLink.getAttribute('href'));
      expect(destination.origin).toBe('https://www.google.com');
      expect(destination.pathname).toBe('/maps/search/');
      expect(destination.searchParams.get('api')).toBe('1');
      expect(destination.searchParams.get('query')).toBe(venue.query);
      const icon = mapLink.locator('img.article-map-icon');
      await expect(icon).toHaveAttribute('src', '/assets/icons/google-maps-pin.png');
      await expect(icon).toHaveAttribute('alt', '');
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      await expect(icon).not.toHaveAttribute('aria-haspopup', 'dialog');
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        const heading = node.getBoundingClientRect();
        const padding = Number.parseFloat(getComputedStyle(node).paddingRight);
        return link.width >= 44 && link.height >= 44 && link.left >= text.right
          && Math.abs(heading.right - padding - link.right) <= 2;
      }), 'Map control must remain on the right, with a 44px target and no text overlap').toBe(true);
    }
    expect(new Set(photoSources).size, 'Each square needs its own identified photograph').toBe(3);
    const map = article.locator(`img[src="${mapAsset(edition)}"]`);
    await expect(map).toHaveCount(1);
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    await expect(article.locator(`img[src="${mapAsset(edition === 'ja' ? 'en' : 'ja')}"]`)).toHaveCount(0);
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText('OpenStreetMap');
    await expect(mapFigure.locator('figcaption')).toContainText('ODbL');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '会場の位置は概略' : 'Venue locations are approximate');
    const directions = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(directions).toHaveCount(0);
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))), 'Contents links must resolve').toBe(true);
    await expect(page.locator('.article-mobile-toc')).not.toContainText(/Google マップ|Google Maps/);

    const foodTable = article.locator('.cologne-food-grid:not(.cologne-local-food-grid)');
    await expect(foodTable).toHaveCount(1);
    expect(await foodTable.locator('.cologne-food-card').count()).toBeGreaterThan(0);
    await expect(article.locator('#cologne-food-note')).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : /Food illustrations:/);
    const phrasesRoute = `/germany/${edition}/learn-german/christmas-market-phrases/`;
    await expect(article.locator(`a[href="${phrasesRoute}"]`).first()).toBeVisible();
    expect((await page.request.get(phrasesRoute)).ok()).toBe(true);
    await expect(article.locator('[data-learn-de]')).toHaveCount(0);
    if (edition === 'en') {
      expect(await article.innerText(), 'English prose must not retain Japanese').not.toMatch(/[\p{Script=Hiragana}\p{Script=Katakana}]/u);
    }
    // Load every photo displayed in the article before visual capture.
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.cologne-schedule img, [data-gallery-overflow] img)').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      expect(await image.evaluate(async node => { await node.decode(); return node.naturalWidth > 0 && node.naturalHeight > 0; })).toBe(true);
    }
    expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= innerWidth + 1), 'Page must not overflow horizontally').toBe(true);
    expect(errors).toEqual([]);
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(foodTable, testInfo, edition, 'food');
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Stuttgart photos and bilingual map enlarge in place with keyboard focus restored (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const initialUrl = page.url();
    const initialTabs = context.pages().length;
    const dialog = page.locator('#jc-article-image-dialog');
    const sources = [
      page.locator(`a.article-inline-image-zoom[href="${mapAsset(edition)}"]`),
      page.locator('h3.venue-heading').first().locator('xpath=following-sibling::*[1][self::figure] | following-sibling::*[1][@data-article-gallery]/figure').locator('a.article-inline-image-zoom'),
      page.locator('.cologne-food-grid:not(.cologne-local-food-grid) a.article-inline-image-zoom').first()
    ];
    for (const [index, link] of sources.entries()) {
      await expect(link).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(link).not.toHaveAttribute('target', '_blank');
      const source = await link.getAttribute('href');
      await link.scrollIntoViewIfNeeded();
      await link.press('Enter');
      await expect(dialog).toBeVisible();
      const image = dialog.locator('img');
      await expect(image).toHaveAttribute('src', new URL(source, initialUrl).href);
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      const close = dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' });
      await expect(close).toBeFocused();
      expect(await image.evaluate(node => node.getBoundingClientRect().width)).toBeLessThanOrEqual(page.viewportSize().width);
      if (index === 0) {
        expect(await image.evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual({ width: 1440, height: 960 });
        await saveScreenshot(page, testInfo, edition, 'map-lightbox');
        const actual = dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' });
        await actual.click();
        await expect(actual).toHaveAttribute('aria-pressed', 'true');
        const width = await image.evaluate(node => node.naturalWidth);
        await expect.poll(() => image.evaluate(node => Math.round(node.getBoundingClientRect().width))).toBe(width);
        await dialog.getByRole('button', { name: edition === 'ja' ? '全体表示' : 'Fit to screen' }).click();
      }
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(link).toBeFocused();
    }
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
    const heroSrc = await hero.getAttribute('src');
    await hero.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('img')).toHaveAttribute('src', new URL(heroSrc, initialUrl).href);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hero).toBeFocused();
    expect(page.url()).toBe(initialUrl);
    expect(context.pages().length).toBe(initialTabs);
  });
}
