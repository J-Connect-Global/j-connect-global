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
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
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
  test(`Stuttgart guide preserves four mapped squares, real photos and a readable food table (${edition})`, async ({ page }, testInfo) => {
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
      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveAttribute('src', `/assets/img/events/stuttgart-${venue.photo}-real-20261206.webp`);
      photoSources.push(await figure.locator('img').getAttribute('src'));
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
      await expect(figure.locator('figcaption')).not.toContainText(/AI生成|AI.generated/i);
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
    expect(new Set(photoSources).size, 'Each square needs its own identified photograph').toBe(4);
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
    await expect(directions).toHaveCount(1);
    await expect(directions.locator('tbody tr')).toHaveCount(4);
    for (const [index, venue] of venues.entries()) {
      const row = directions.locator('tbody tr').nth(index);
      await expect(row).toContainText(venue.de);
      expect(new URL(await row.locator('a').getAttribute('href')).searchParams.get('query')).toBe(venue.query);
    }
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))), 'Contents links must resolve').toBe(true);
    await expect(page.locator('.article-mobile-toc')).not.toContainText(/Google マップ|Google Maps/);

    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    const foodRows = foodTable.locator('tbody tr');
    expect(await foodRows.count()).toBeGreaterThan(0);
    for (const row of await foodRows.all()) {
      const cells = row.locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.nth(0).locator('img')).toHaveAttribute('src', /\.webp$/);
      await expect(cells.nth(1).locator('[lang="de"]')).toHaveCount(1);
      // An illustration-only cell has no text by design; check its image separately.
      await expect(cells.nth(0).locator('img')).toBeVisible();
      for (const cell of (await cells.all()).slice(1)) await expect(cell).not.toBeEmpty();
      if (page.viewportSize().width <= 640) await expect(row).toHaveCSS('display', 'grid');
    }
    await expect(foodTable.locator('tbody')).not.toContainText(/€|\bEUR\b|ユーロ|\bAI\b/i);
    const note = foodTable.locator('caption.article-illustrated-table-note');
    await expect(note).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    await expect(note).toHaveCSS('caption-side', 'bottom');
    expect(await foodTable.evaluate(table => table.querySelector('caption').getBoundingClientRect().top
      >= [...table.querySelectorAll('tbody tr')].at(-1).getBoundingClientRect().bottom - 1)).toBe(true);
    const phrasesRoute = `/germany/${edition}/learn-german/christmas-market-phrases/`;
    await expect(article.locator(`a[href="${phrasesRoute}"]`).first()).toBeVisible();
    expect((await page.request.get(phrasesRoute)).ok()).toBe(true);
    await expect(article.locator('[data-learn-de]')).toHaveCount(0);
    if (edition === 'en') {
      expect(await article.innerText(), 'English prose must not retain Japanese').not.toMatch(/[\p{Script=Hiragana}\p{Script=Katakana}]/u);
    }
    // Load every lazy photo before visual capture, including those below the fold.
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.market-city-schedule img)').all()) {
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
      page.locator('h3.venue-heading').first().locator('xpath=following-sibling::*[1]').locator('a.article-inline-image-zoom'),
      page.locator('table.article-illustrated-table a.article-inline-image-zoom').first()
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
