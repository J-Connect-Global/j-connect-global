import { test, expect } from '@playwright/test';

const slug = 'munich-christmas-markets-2026-guide';
const mapIcon = '/assets/icons/google-maps-pin.png';
const mapDimensions = { width: 1440, height: 960 };
const heroAsset = '/assets/img/events/munich-christmas-market-hero-20261206.webp';
const heroOgAsset = '/assets/img/events/munich-christmas-market-hero-20261206-og.jpg';
const heroAspectRatio = 1440 / 961;
// Keep the editorial stop contract independent of the renderer and registry.
// These numbers identify venues, not the order of every suggested walking route.
const venues = [
  { ja: 'マリエン広場', de: /Marienplatz/, coordinate: [48.13712, 11.57557], query: /Marienplatz/i },
  { ja: 'クリッペ市', de: /Petersplatz/, coordinate: [48.13617, 11.575908], query: /Petersplatz|Kripperlmarkt/i },
  { ja: 'レジデンツの村', de: /Residenz|Kaiserhof/, coordinate: [48.1415961, 11.5784129], query: /Kaiserhof|Residenz/i },
  { ja: '中世風マーケット', de: /Wittelsbacherplatz/, coordinate: [48.14342, 11.57612], query: /Wittelsbacherplatz/i },
  { ja: 'トールウッド冬祭り', de: /Theresienwiese/, coordinate: [48.13485, 11.55114], query: /Theresienwiese|Tollwood/i },
  { ja: 'ピンク・クリスマス', de: /Stephansplatz/, coordinate: [48.13098, 11.56665], query: /Stephansplatz|Pink Christmas/i },
  { ja: 'シュヴァービングの市', de: /Münchner Freiheit/, coordinate: [48.1628785, 11.5870169], query: /Münchner Freiheit|Schwabinger Weihnachtsmarkt/i }
];

function mapAsset(edition) {
  return `/assets/images/events/munich-christmas-market-3d-winter-${edition}-20261207.webp`;
}

function checkMapDestination(href, venue) {
  const destination = new URL(href);
  expect(destination.origin).toBe('https://www.google.com');
  expect(destination.pathname).toBe('/maps/search/');
  expect(destination.searchParams.get('api')).toBe('1');
  const query = destination.searchParams.get('query');
  expect(query).toBeTruthy();
  if (/^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/.test(query)) {
    const coordinate = query.split(',').map(Number);
    coordinate.forEach((value, index) => expect(value).toBeCloseTo(venue.coordinate[index], 5));
  } else {
    expect(query).toMatch(venue.query);
    expect(query).toMatch(/München|Munich|Muenchen/i);
  }
}

async function openGuide(page, edition) {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  const response = await page.goto(`/germany/${edition}/events/${slug}/`);
  expect(response.ok()).toBe(true);
  await expect(page.locator('#cookie-banner')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', edition);
  await page.evaluate(async () => { await document.fonts.ready; });
}

async function scrollToTop(page) {
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

async function decodeImage(image) {
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
  expect(await image.evaluate(async node => {
    await node.decode();
    return node.naturalWidth > 0 && node.naturalHeight > 0;
  })).toBe(true);
}

async function saveScreenshot(target, testInfo, edition, section, options = {}) {
  const name = `munich-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  const detailCapture = section === 'map' || section === 'food';
  if (detailCapture) {
    await target.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
  }
  await target.screenshot({
    path,
    animations: 'disabled',
    ...options,
    // Element screenshots can intersect the sticky header after auto-scrolling.
    // Playwright restores this stylesheet after capture; full-page evidence keeps the UI.
    ...(detailCapture ? { style: '.site-header, .jc-skip-link { visibility: hidden !important; }' } : {})
  });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

for (const edition of ['ja', 'en']) {
  test(`Munich Christmas guide keeps seven mapped venues, readable food and a compact opening (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await openGuide(page, edition);
    const header = page.locator('header.article-header');
    const article = page.locator('.article-body');
    const title = header.locator('h1');
    await expect(title).toHaveText(edition === 'ja'
      ? 'ミュンヘンのクリスマスマーケット完全ガイド'
      : 'Munich Christmas markets: complete guide');
    await expect(header).toHaveClass(/article-header--compact/);
    await expect(header).toHaveClass(/article-header--standard/);
    await expect(header.locator('.article-header-actions .article-ai-link')).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(header.getByRole('button', { name: /チェックリストに追加|Add to checklist/ })).toHaveCount(0);
    await expect(header.locator('.article-summary, .article-freshness, .article-ai-notice, time')).toHaveCount(0);
    await expect(header.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);
    const aiLink = header.locator('a.article-ai-link');
    await expect(aiLink).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(aiLink).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    const actions = header.locator('.article-header-actions[data-article-actions]');
    const controls = actions.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(controls).toHaveCount(3);
    for (const control of await controls.all()) await expect(control).toBeVisible();
    await expect(actions.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      expect(await controls.evaluateAll(nodes => {
        const boxes = nodes.map(node => node.getBoundingClientRect());
        return Math.min(...boxes.map(box => box.bottom)) > Math.max(...boxes.map(box => box.top));
      }), 'The three article actions should share a row on tablet and desktop').toBe(true);
    }
    await scrollToTop(page);
    const opening = await page.evaluate(() => {
      const siteHeader = document.querySelector('.site-header').getBoundingClientRect();
      const header = document.querySelector('.article-header').getBoundingClientRect();
      const tools = document.querySelector('.article-header-tools').getBoundingClientRect();
      const title = document.querySelector('.article-header h1').getBoundingClientRect();
      const hero = document.querySelector('.article-hero-image').getBoundingClientRect();
      return {
        leadingGap: header.top - siteHeader.bottom,
        heroGap: hero.top - header.bottom,
        titleBeforeTools: title.bottom <= tools.top + 1,
        visibleHero: Math.min(hero.bottom, innerHeight) - Math.max(hero.top, siteHeader.bottom)
      };
    });
    expect(opening.titleBeforeTools).toBe(true);
    for (const gap of [opening.leadingGap, opening.heroGap]) {
      expect(gap).toBeGreaterThanOrEqual(-1);
      expect(gap).toBeLessThanOrEqual(48);
    }
    expect(opening.visibleHero, 'The opening viewport should contain a useful portion of the hero').toBeGreaterThanOrEqual(96);
    const route = `/germany/${edition}/events/${slug}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${route}`);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.headline).toBe(await title.innerText());
    expect(schema.datePublished).toBe('2026-11-01');
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    expect(schema.description).toBeTruthy();
    expect(schema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    // An untracked new asset once caused the builder to silently select the old
    // 2013 cover while keeping the new caption. Bind all cover representations.
    const hero = page.locator('img.article-hero-image');
    await expect(hero).toHaveAttribute('src', heroAsset);
    expect(schema.image).toBe(`https://j-connect-global.com${heroAsset}`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `https://j-connect-global.com${heroOgAsset}`);
    const heroCaption = hero.locator('xpath=ancestor::figure[1]').locator('figcaption');
    await expect(heroCaption).toContainText('2024');
    const heroCredit = heroCaption.locator('.article-photo-credit');
    await expect(heroCredit).toBeVisible();
    await expect(heroCredit).toContainText('Tanja Wolff');
    await expect(heroCredit.getByRole('link', { name: 'CC BY-SA 4.0', exact: true }))
      .toHaveAttribute('href', /^https:\/\/creativecommons\.org\/licenses\/by-sa\/4\.0\/?$/);
    const displayedHeroRatios = await hero.evaluate(async node => {
      await node.decode();
      const image = node.getBoundingClientRect();
      const frame = node.closest('.article-hero-frame');
      const box = frame.getBoundingClientRect();
      const style = getComputedStyle(frame);
      const contentWidth = box.width - Number.parseFloat(style.borderLeftWidth) - Number.parseFloat(style.borderRightWidth);
      const contentHeight = box.height - Number.parseFloat(style.borderTopWidth) - Number.parseFloat(style.borderBottomWidth);
      return { image: image.width / image.height, frame: contentWidth / contentHeight };
    });
    // Responsive files can differ by one rounded pixel; a 2:1 or 16:9 crop cannot pass.
    expect(displayedHeroRatios.image, 'The hero image must retain its original 1440:961 proportions').toBeCloseTo(heroAspectRatio, 2);
    expect(displayedHeroRatios.frame, 'The hero frame must show the full image without clipping the stalls').toBeCloseTo(heroAspectRatio, 2);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });

    const headings = article.locator('h3.venue-heading');
    await expect(headings).toHaveCount(7);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑳]\s/ })).toHaveCount(7);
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
      }), `Venue ${index + 1} needs its visible heading accent`).toBe(true);
      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      await expect(mapLink).toHaveAttribute('target', '_blank');
      await expect(mapLink).toHaveAttribute('rel', /noopener/);
      checkMapDestination(await mapLink.getAttribute('href'), venue);
      const icon = mapLink.locator('img.article-map-icon');
      await expect(icon).toHaveAttribute('src', mapIcon);
      await expect(icon).toHaveAttribute('alt', '');
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      await expect(icon).not.toHaveAttribute('aria-haspopup', 'dialog');
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        const heading = node.getBoundingClientRect();
        const padding = Number.parseFloat(getComputedStyle(node).paddingRight);
        return link.width >= 44 && link.height >= 44 && link.left >= text.right
          && Math.abs(heading.right - padding - link.right) <= 2
          && Math.min(text.bottom, link.bottom) > Math.max(text.top, link.top);
      }), 'Map controls must stay on the right, with a 44px target and no text overlap').toBe(true);
      await mapLink.focus();
      await expect(mapLink).toBeFocused();
      expect(await mapLink.evaluate(node => Number.parseFloat(getComputedStyle(node).outlineWidth))).toBeGreaterThanOrEqual(3);

      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      const photo = figure.locator('img');
      await expect(photo).toHaveCount(1);
      await expect(photo).toHaveAttribute('src', /^\/assets\/(?:img|images)\/events\/[^?]*\.webp$/);
      await expect(photo).toHaveAttribute('alt', /\S/);
      photoSources.push(await photo.getAttribute('src'));
      await decodeImage(photo);
      expect(await photo.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return Math.abs((rect.width / rect.height) / (node.naturalWidth / node.naturalHeight) - 1);
      }), 'Venue photos should retain their source proportions instead of being cropped').toBeLessThan(0.02);
      const caption = figure.locator('figcaption');
      await expect(caption).not.toBeEmpty();
      const credit = caption.locator('.article-photo-credit');
      if (await credit.count()) {
        await expect(credit).toBeVisible();
        await expect(credit.locator('a')).toHaveCount(2);
      } else {
        await expect(caption).toContainText(/AI生成|AI.generated|J-Connect編集部撮影|Photo by the J-Connect editorial team/i);
      }
    }
    expect(new Set(photoSources).size, 'Each numbered venue needs its own photograph or clearly identified illustration').toBe(7);
    expect(photoSources[0], 'The 2024 hero and the photo at venue ① must remain different images')
      .not.toBe(await hero.getAttribute('src'));

    const timetableRows = article.locator('table.market-city-hours tbody tr');
    await expect(timetableRows).toHaveCount(7);
    const directions = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(directions).toHaveCount(1);
    const directionRows = directions.locator('tbody tr');
    await expect(directionRows).toHaveCount(7);
    for (const [index, venue] of venues.entries()) {
      const number = new RegExp(`^${String.fromCharCode(0x2460 + index)} `);
      for (const row of [timetableRows.nth(index), directionRows.nth(index)]) {
        await expect(row.locator('td').first()).toHaveText(number);
        if (edition === 'ja') await expect(row).toContainText(venue.ja);
      }
      checkMapDestination(await directionRows.nth(index).locator('a[href*="google.com/maps/search/"]').getAttribute('href'), venue);
    }
    const map = article.locator(`img[src="${mapAsset(edition)}"]`);
    await expect(map).toHaveCount(1);
    await expect(article.locator(`img[src="${mapAsset(edition === 'ja' ? 'en' : 'ja')}"]`)).toHaveCount(0);
    await expect(map).toHaveAttribute('width', String(mapDimensions.width));
    await expect(map).toHaveAttribute('height', String(mapDimensions.height));
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText('OpenStreetMap');
    await expect(mapFigure.locator('figcaption')).toContainText('ODbL');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '会場の位置は概略' : 'Venue locations are approximate');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '距離を圧縮' : 'Distances to outlying venues');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? 'AI生成' : /AI.generated/i);
    await expect(map.locator('xpath=ancestor::a[1]')).toHaveAttribute('href', mapAsset(edition));
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))))).toBe(true);

    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    if (edition === 'ja') await expect(foodTable.locator('thead th')).toHaveText(['イラスト', 'ドイツ語名', '日本語名', 'ひとこと']);
    const foodNote = foodTable.locator('caption.article-illustrated-table-note');
    await expect(foodNote).toHaveCount(1);
    await expect(foodNote).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: generated with AI.');
    await expect(foodNote).toHaveCSS('caption-side', 'bottom');
    const foodRows = foodTable.locator('tbody tr');
    await expect(foodRows).toHaveCount(6);
    const foodNames = [];
    for (const row of await foodRows.all()) {
      const cells = row.locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.nth(0).locator('img')).toHaveCount(1);
      await expect(cells.nth(0).locator('img')).toHaveAttribute('alt', /\S/);
      await expect(cells.nth(1).locator('[lang="de"]')).toHaveCount(1);
      await expect(cells.nth(1)).toContainText(/[A-Za-zÄÖÜäöüß]/);
      foodNames.push((await cells.nth(1).innerText()).trim());
      await expect(cells.nth(2)).not.toBeEmpty();
      await expect(cells.nth(3)).not.toBeEmpty();
      if (page.viewportSize().width <= 640) {
        await expect(row).toHaveCSS('display', 'grid');
        expect(await row.evaluate(node => {
          const cells = [...node.querySelectorAll('td')].map(cell => cell.getBoundingClientRect());
          return cells.slice(1).every(box => box.left > cells[0].right && box.width > 70)
            && cells[2].top >= cells[1].bottom - 1 && cells[3].top >= cells[2].bottom - 1;
        }), 'On phones food images belong beside the stacked names and description').toBe(true);
      }
    }
    expect(new Set(foodNames).size).toBe(6);
    await expect(foodTable.locator('tbody')).not.toContainText(/€|\bEUR\b|ユーロ|\bAI\b/i);
    expect(await foodTable.evaluate(table => table.querySelector('caption').getBoundingClientRect().top
      >= [...table.querySelectorAll('tbody tr')].at(-1).getBoundingClientRect().bottom - 1)).toBe(true);
    const foodSection = await foodTable.evaluate(table => {
      let block = table;
      while (block.parentElement && !block.parentElement.classList.contains('article-body')) block = block.parentElement;
      let heading = block.previousElementSibling;
      while (heading && heading.tagName !== 'H2') heading = heading.previousElementSibling;
      let text = '';
      for (let node = heading?.nextElementSibling; node && node.tagName !== 'H2'; node = node.nextElementSibling) text += node.textContent + '\n';
      return text;
    });
    expect((foodSection.match(/料理イラスト：AI生成。|Food illustrations: generated with AI\./g) || []).length,
      'The food illustration disclosure should appear once, below the table').toBe(1);
    expect(await foodTable.locator('xpath=parent::*').evaluate(node => node.scrollWidth <= node.clientWidth + 1),
      'The food table must fit its container without horizontal scrolling').toBe(true);
    await expect(article.locator(`a[href="/germany/${edition}/learn-german/christmas-market-phrases/"]`)).not.toHaveCount(0);
    await expect(article.locator('[data-learn-de]')).toHaveCount(0);

    for (const image of await page.locator('.article-hero-image, .article-body img:not(.market-city-schedule img)').all()) await decodeImage(image);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'The page must not overflow horizontally').toBe(true);
    if (edition === 'en') {
      const japanese = /[\u3040-\u30ff\u3400-\u9fff]/u;
      expect(await header.innerText(), 'English header translation').not.toMatch(japanese);
      expect(await article.innerText(), 'English article translation').not.toMatch(japanese);
      expect(schema.description, 'English search description').not.toMatch(japanese);
      const untranslatedAttributes = await page.locator('.article-header, .article-body').evaluateAll(sections => sections.flatMap(section =>
        [...section.querySelectorAll('[alt], [title], [aria-label], [data-label]')].flatMap(node =>
          ['alt', 'title', 'aria-label', 'data-label'].flatMap(name => {
            const value = node.getAttribute(name) || '';
            return /[\u3040-\u30ff\u3400-\u9fff]/u.test(value) ? [{ tag: node.tagName, name, value }] : [];
          }))));
      expect(untranslatedAttributes, 'Image alt text and accessible labels must also be translated').toEqual([]);
      expect(await map.locator('xpath=ancestor::a[1]').evaluate(node => getComputedStyle(node, '::after').content)).toContain('Enlarge image');
    }
    expect(pageErrors, 'No uncaught errors while loading the guide').toEqual([]);
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(foodTable, testInfo, edition, 'food');
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Munich map, venue photograph, food and hero enlarge in place with keyboard controls (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const originalUrl = page.url();
    const tabs = context.pages().length;
    const mapLink = page.locator(`a.article-inline-image-zoom[href="${mapAsset(edition)}"]`);
    await expect(mapLink).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(mapLink).not.toHaveAttribute('target', '_blank');
    await mapLink.click();
    const dialog = page.locator('#jc-article-image-dialog');
    const enlarged = dialog.locator('img');
    await expect(dialog).toBeVisible();
    await expect(enlarged).toHaveAttribute('src', new URL(mapAsset(edition), originalUrl).href);
    await expect.poll(() => enlarged.evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual(mapDimensions);
    const fit = dialog.getByRole('button', { name: edition === 'ja' ? '全体表示' : 'Fit to screen' });
    const actual = dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' });
    const close = dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' });
    await expect(close).toBeFocused();
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    expect(await enlarged.evaluate(node => node.getBoundingClientRect().width)).toBeLessThanOrEqual(page.viewportSize().width);
    await saveScreenshot(page, testInfo, edition, 'map-lightbox');
    await actual.click();
    await expect(actual).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => enlarged.evaluate(node => Math.round(node.getBoundingClientRect().width))).toBe(mapDimensions.width);
    if (page.viewportSize().width < mapDimensions.width) {
      expect(await dialog.locator('.jc-article-lightbox-viewport').evaluate(node => node.scrollWidth > node.clientWidth)).toBe(true);
    }
    await fit.click();
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(mapLink).toBeFocused();
    await mapLink.press('Space');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(mapLink).toBeFocused();
    expect(page.url()).toBe(originalUrl);
    expect(context.pages().length).toBe(tabs);

    const firstVenuePhoto = page.locator('h3.venue-heading').first().locator('xpath=following-sibling::*[1]').locator('a.article-inline-image-zoom');
    const foodPhoto = page.locator('table.article-illustrated-table a.article-inline-image-zoom').first();
    for (const link of [firstVenuePhoto, foodPhoto]) {
      const src = await link.getAttribute('href');
      await expect(link).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(link).not.toHaveAttribute('target', '_blank');
      await link.click();
      await expect(dialog).toBeVisible();
      await expect(enlarged).toHaveAttribute('src', new URL(src, originalUrl).href);
      await expect.poll(() => enlarged.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(link).toBeFocused();
      expect(page.url()).toBe(originalUrl);
      expect(context.pages().length).toBe(tabs);
    }
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(hero).toHaveAttribute('tabindex', '0');
    const heroSrc = await hero.getAttribute('src');
    await hero.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(enlarged).toHaveAttribute('src', new URL(heroSrc, originalUrl).href);
    await expect(enlarged).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hero).toBeFocused();
    await expect(page.locator('.article-map-icon').first()).not.toHaveAttribute('aria-haspopup', 'dialog');
    expect(page.url()).toBe(originalUrl);
    expect(context.pages().length).toBe(tabs);
  });
}
