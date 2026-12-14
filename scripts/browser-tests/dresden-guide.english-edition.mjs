import { test, expect } from '@playwright/test';

const slug = 'dresden-striezelmarkt-2026-guide';
const heroAsset = '/assets/img/events/dresden-christmas-markets-real-20261206.webp';
const mapDimensions = { width: 1440, height: 960 };
const venues = [
  { ja: 'シュトリーツェルマルクト', de: 'Striezelmarkt', photo: 'striezelmarkt', query: '51.049904,13.738056' },
  { ja: 'ノイマルクトの市', de: 'Advent auf dem Neumarkt', photo: 'neumarkt', query: '51.05128,13.74076' },
  { ja: '中世のクリスマス市', de: 'Stallhof', photo: 'stallhof', query: '51.05261,13.73893' },
  { ja: 'アウグストゥスの市', de: 'Augustusmarkt', photo: 'augustusmarkt', query: '51.05811,13.74131' },
  { ja: '冬のイルミネーション', de: 'Dresdner Winterlichter', photo: 'winterlichter', query: '51.0458531,13.7364725' }
];
const foods = [
  ['Dresdner Christstollen', '/assets/images/events/dresden-food-stollen-ai-20261206.webp'],
  ['Handbrot', '/assets/images/events/dresden-food-handbrot-ai-20261206.webp'],
  ['Kräppelchen', '/assets/images/events/dresden-food-kraeppelchen-ai-20261206.webp'],
  ['Thüringer Bratwurst', '/assets/images/events/cologne-food-bratwurst-ai-20261205.webp'],
  ['Glühwein', '/assets/images/events/cologne-food-gluehwein-ai-20261205.webp'],
  ['Gebrannte Mandeln', '/assets/images/events/cologne-food-gebrannte-mandeln-ai-20261205.webp']
];
const mapAsset = edition => `/assets/images/events/dresden-christmas-market-3d-winter-${edition}-20261206.webp`;
const photoAsset = venue => `/assets/images/events/dresden-${venue.photo}-real-20261206.webp`;

async function openGuide(page, edition) {
  // Consent handling is covered by the shared tests; keep it from obscuring this guide.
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

async function screenshot(target, testInfo, edition, section, options = {}) {
  const name = `dresden-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

for (const edition of ['ja', 'en']) {
  test(`Dresden guide presents five mapped venues, source credits and six foods (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await openGuide(page, edition);
    const header = page.locator('header.article-header');
    const article = page.locator('.article-body');
    if (edition === 'en') {
      await expect(article.locator('.market-city-hours tbody td:nth-child(2) time')).toHaveText([
        '2026-11-25', '2026-12-24', '2026-11-25', '2027-01-03',
        '2026-11-25', '2027-01-06', '2026-11-25', '2027-01-03',
        '2026-11-25', '2026-12-23'
      ]);
      await expect(article.locator('.market-city-hours tbody tr').nth(2)
        .locator('.market-schedule-exceptions .market-status--closed')).toHaveCount(5);
      await expect(article.locator('td[data-label="Date"]').filter({ hasText: /\b(?:Dec|Jan)\b/ })).toHaveText([
        '24–26 Dec', '27 Dec', '28–30 Dec', '31 Dec', '1 Jan 2027', '2 Jan', '3 Jan', '4–5 Jan', '6 Jan',
      ]);
      await expect(article.locator('td[data-label="Estimated food and drink budget per adult"]')).toHaveText(['€20–30', '€35–50']);
    }
    const title = header.locator('h1');
    await expect(header).toHaveClass(/article-header--compact/);
    await expect(header).toHaveClass(/article-header--standard/);
    await expect(header.locator('.article-header-actions .article-ai-link')).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(header.getByRole('button', { name: /チェックリストに追加|Add to checklist/ })).toHaveCount(0);
    await expect(title).toHaveText(edition === 'ja'
      ? 'ドレスデンのクリスマスマーケット完全ガイド'
      : 'A Complete Guide to Dresden’s Christmas Markets');
    await expect(header.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    await expect(header.locator('.article-summary, .article-freshness, .article-ai-notice, time')).toHaveCount(0);
    await expect(header.locator('a.article-ai-link')).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);
    await expect(page.locator('link[rel="stylesheet"][href^="/assets/css/cologne-guide.css?"]')).toHaveCount(1);

    const actions = header.locator('.article-header-actions[data-article-actions]');
    const controls = actions.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(controls).toHaveCount(3);
    for (const control of await controls.all()) await expect(control).toBeVisible();
    await expect(actions.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      expect(await controls.evaluateAll(nodes => {
        const boxes = nodes.map(node => node.getBoundingClientRect());
        return Math.min(...boxes.map(box => box.bottom)) > Math.max(...boxes.map(box => box.top));
      }), 'The four article actions share a row on tablet and desktop').toBe(true);
    }

    const canonical = `https://j-connect-global.com/germany/${edition}/events/${slug}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.datePublished).toBe('2026-11-01');
    expect(schema.headline).toBe(await title.innerText());
    expect(schema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    expect(schema.description.length).toBeGreaterThan(40);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('src', heroAsset);
    await expect.poll(() => hero.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
    const heroLayout = await hero.evaluate(image => {
      const frameElement = image.closest('.article-hero-frame');
      const frame = frameElement.getBoundingClientRect();
      const style = getComputedStyle(frameElement);
      const innerWidth = frame.width - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
      const innerHeight = frame.height - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth);
      const picture = image.getBoundingClientRect();
      return {
        naturalRatio: image.naturalWidth / image.naturalHeight,
        imageRatio: picture.width / picture.height,
        frameRatio: innerWidth / innerHeight,
        objectFit: getComputedStyle(image).objectFit,
        clippedPixels: Math.max(frame.left - picture.left, frame.top - picture.top,
          picture.right - frame.right, picture.bottom - frame.bottom)
      };
    });
    expect(heroLayout.naturalRatio).toBeCloseTo(3 / 2, 2);
    expect(heroLayout.imageRatio).toBeCloseTo(heroLayout.naturalRatio, 2);
    expect(heroLayout.frameRatio).toBeCloseTo(heroLayout.naturalRatio, 2);
    expect(heroLayout.objectFit).toBe('contain');
    expect(heroLayout.clippedPixels, 'The hero frame retains the full panorama at every viewport').toBeLessThanOrEqual(1);
    expect(await page.locator('.article-hero-media .article-photo-credit a').count()).toBeGreaterThanOrEqual(2);

    const numbered = article.locator('h3.venue-heading');
    await expect(numbered).toHaveCount(5);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑳]/ })).toHaveCount(5);
    for (const [index, venue] of venues.entries()) {
      const heading = numbered.nth(index);
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(label).toContainText(venue.de);
      if (edition === 'ja') await expect(label).toContainText(venue.ja);
      expect(await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return Number.parseFloat(style.borderLeftWidth) >= 3 && style.borderLeftStyle !== 'none'
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }), 'Every numbered venue uses the shared accent and background').toBe(true);

      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveAttribute('src', photoAsset(venue));
      expect(await figure.locator('figcaption .article-photo-credit a').count()).toBeGreaterThanOrEqual(2);
      await expect(figure.locator('figcaption')).not.toContainText(/AI生成|AI.generated/i);
      await expect(figure.locator('img')).not.toHaveAttribute('alt', '');

      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      await expect(mapLink).toHaveAttribute('target', '_blank');
      await expect(mapLink).toHaveAttribute('rel', /noopener/);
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
      await expect(mapLink).not.toHaveClass(/article-inline-image-zoom/);
      expect(await heading.evaluate(node => {
        const label = node.querySelector('.article-heading-label').getBoundingClientRect();
        const map = node.querySelector('.article-heading-map').getBoundingClientRect();
        return map.width >= 44 && map.height >= 44 && map.left >= label.right - 1
          && Math.min(label.bottom, map.bottom) > Math.max(label.top, map.top);
      }), 'Map controls remain on the right, at least 44 px, without text overlap').toBe(true);
      await mapLink.focus();
      await expect(mapLink).toBeFocused();
    }
    // The rink is an activity inside venue ⑤, not a sixth separately numbered market.
    const rinkPhoto = article.locator('img[src="/assets/images/events/dresden-winterlichter-ice-real-20261206.webp"]');
    await expect(rinkPhoto).toHaveCount(1);
    const rinkFigure = rinkPhoto.locator('xpath=ancestor::figure[1]');
    await expect(rinkFigure.locator('figcaption')).toContainText('2023');
    expect(await rinkFigure.locator('.article-photo-credit a').count()).toBeGreaterThanOrEqual(2);
    expect(await rinkFigure.evaluate(figure => {
      let previous = figure.previousElementSibling;
      while (previous && !previous.matches('h2, h3')) previous = previous.previousElementSibling;
      return previous?.matches('h3.venue-heading') && previous.textContent.trim().startsWith('⑤ ');
    })).toBe(true);

    const directions = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(directions).toHaveCount(1);
    const directionsRows = directions.locator('tbody tr');
    await expect(directionsRows).toHaveCount(5);
    for (const [index, venue] of venues.entries()) {
      const row = directionsRows.nth(index);
      await expect(row.locator('td').first()).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      expect(new URL(await row.locator('a').getAttribute('href')).searchParams.get('query')).toBe(venue.query);
    }
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))))).toBe(true);
    await expect(page.locator('.article-mobile-toc')).not.toContainText(/Google マップ|Google Maps/);

    const map = article.locator(`img[src="${mapAsset(edition)}"]`);
    await expect(map).toHaveCount(1);
    await expect(map).toHaveAttribute('width', String(mapDimensions.width));
    await expect(map).toHaveAttribute('height', String(mapDimensions.height));
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText('OpenStreetMap');
    await expect(mapFigure.locator('figcaption')).toContainText(/AI/);
    await expect(mapFigure.locator('figcaption')).toContainText('ODbL');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '会場の位置は概略' : 'Venue locations are approximate');
    await expect(article.locator(`img[src="${mapAsset(edition === 'ja' ? 'en' : 'ja')}"]`)).toHaveCount(0);
    await expect(article.locator('a[href="https://www.openstreetmap.org/copyright"]')).toHaveCount(1);

    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    const foodNote = foodTable.locator('caption.article-illustrated-table-note');
    await expect(foodNote).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    await expect(foodNote).toHaveCSS('caption-side', 'bottom');
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    const rows = foodTable.locator('tbody tr');
    await expect(rows).toHaveCount(6);
    for (const [index, [name, asset]] of foods.entries()) {
      const cells = rows.nth(index).locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.nth(0).locator('img')).toHaveAttribute('src', asset);
      await expect(cells.nth(1)).toHaveText(name);
      await expect(cells.nth(1).locator('[lang="de"]')).toHaveCount(1);
      await expect(cells.nth(2)).not.toBeEmpty();
      await expect(cells.nth(3)).not.toBeEmpty();
    }
    await expect(foodTable.locator('tbody')).not.toContainText(/€|\bEUR\b|ユーロ|\bAI\b/i);
    expect(await foodTable.evaluate(table => table.querySelector('caption').getBoundingClientRect().top
      >= [...table.querySelectorAll('tbody tr')].at(-1).getBoundingClientRect().bottom - 1)).toBe(true);
    if (page.viewportSize().width <= 640) {
      await expect(rows.first()).toHaveCSS('display', 'grid');
      expect(await rows.first().evaluate(row => {
        const image = row.querySelector('td').getBoundingClientRect();
        const name = row.querySelector('td:nth-child(2)').getBoundingClientRect();
        const text = row.querySelector('td:nth-child(4)').getBoundingClientRect();
        return name.left >= image.right && text.left >= image.right && text.width > 100;
      }), 'Mobile food cards put readable names and descriptions beside the image').toBe(true);
    }
    await expect(article.locator(`a[href="/germany/${edition}/learn-german/christmas-market-phrases/"]`)).not.toHaveCount(0);
    if (edition === 'en') {
      expect(await header.innerText(), 'English header should contain no Japanese copy').not.toMatch(/[ぁ-ゟ゠-ヿ一-鿿]/u);
      expect(await article.innerText(), 'English article should contain no Japanese copy').not.toMatch(/[ぁ-ゟ゠-ヿ一-鿿]/u);
    }

    // Validate every included image without constraining the number of cultural photos.
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.market-city-schedule img)').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      expect(await image.evaluate(async node => { await node.decode(); return node.naturalHeight > 0; })).toBe(true);
    }
    expect(await article.locator('figure > a > img').evaluateAll(images => images.every(image => {
      const box = image.getBoundingClientRect();
      return box.width > 0 && box.height > 0
        && Math.abs(box.width / box.height - image.naturalWidth / image.naturalHeight) < 0.02;
    })), 'Body photos, map and food illustrations retain their original proportions').toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await scrollToTop(page);
    await screenshot(page, testInfo, edition, 'header');
    await screenshot(numbered.first().locator('xpath=following-sibling::*[1]'), testInfo, edition, 'venue');
    await screenshot(mapFigure, testInfo, edition, 'map');
    await screenshot(foodTable, testInfo, edition, 'food');
    await scrollToTop(page);
    await screenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Dresden map, venue photograph and food illustration enlarge in the same page (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const originalUrl = page.url();
    const originalTabs = context.pages().length;
    const dialog = page.locator('#jc-article-image-dialog');
    const closeName = edition === 'ja' ? '画像を閉じる' : 'Close image';
    const assets = [mapAsset(edition), photoAsset(venues[0]), foods[0][1]];
    for (const [index, asset] of assets.entries()) {
      const trigger = page.locator(`a.article-inline-image-zoom[href="${asset}"]`).first();
      await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(trigger).not.toHaveAttribute('target', '_blank');
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      await expect(dialog).toBeVisible();
      const image = dialog.locator('img');
      await expect(image).toHaveAttribute('src', new URL(asset, originalUrl).href);
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      await expect(dialog.getByRole('button', { name: closeName })).toBeFocused();
      if (index === 0) {
        expect(await image.evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual(mapDimensions);
        await screenshot(page, testInfo, edition, 'map-lightbox');
        const actual = dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' });
        await actual.click();
        await expect(actual).toHaveAttribute('aria-pressed', 'true');
        await expect.poll(() => image.evaluate(node => Math.round(node.getBoundingClientRect().width))).toBe(1440);
        await dialog.getByRole('button', { name: edition === 'ja' ? '全体表示' : 'Fit to screen' }).click();
      }
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(trigger).toBeFocused();
      expect(page.url()).toBe(originalUrl);
      expect(context.pages().length).toBe(originalTabs);
    }
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(hero).toHaveAttribute('tabindex', '0');
    await hero.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('img')).toHaveAttribute('src', new URL(heroAsset, originalUrl).href);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hero).toBeFocused();
    expect(page.url()).toBe(originalUrl);
    expect(context.pages().length).toBe(originalTabs);
    await expect(page.locator('.article-heading-map img').first()).not.toHaveAttribute('aria-haspopup', 'dialog');
  });
}
