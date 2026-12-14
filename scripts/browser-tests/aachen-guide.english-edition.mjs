import { test, expect } from '@playwright/test';
import { installRuntimeDiagnostics, assertNoRuntimeDiagnostics } from './support.mjs';

// The three projects run both editions: desktop, tablet and phone (six views).
const slug = 'aachen-christmas-market-2026-guide';
const venueNames = ['Markt', 'Katschhof', 'Münsterplatz'];
const japaneseNames = ['市庁舎前広場', 'カッチュホーフ', 'ミュンスター広場'];
const venueCoordinates = ['50.7763889,6.0836944', '50.77543,6.08386', '50.77448,6.08406'];
const mapAsset = edition => `/assets/images/events/aachen-christmas-market-3d-winter-${edition}-20261206.webp`;
const mapDimensions = { width: 1440, height: 960 };
const portraitAsset = '/assets/images/events/aachen-charlemagne-bust-real-20261206.webp';
const portraitDimensions = { width: 960, height: 1394 };
const richPhotos = [
  ['markt-night', '2025', 'ArthurMcGill'],
  ['katschhof-panorama', '2013', 'Thomas Hummel'],
  ['muensterplatz-christmas', '2013', 'Thomas Hummel'],
  ['printen-shop', '2008', 'Amel'],
  ['rathaus-coronation-hall', '2015', 'HOWI'],
  ['elisenbrunnen-blue-hour', '2019', 'Sascha Faber']
].map(([name, year, author]) => ({ path: `/assets/images/events/aachen-${name}-rich-20261206.webp`, year, author }));
const muensterAsset = richPhotos[2].path;
const muensterDimensions = { width: 1440, height: 2174 };

async function openGuide(page, edition) {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  const response = await page.goto(`/germany/${edition}/events/${slug}/`);
  expect(response.ok()).toBe(true);
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect(page.locator('#cookie-banner')).toHaveCount(0);
}

async function scrollToTop(page) {
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

async function saveScreenshot(target, testInfo, edition, section, options = {}) {
  const name = `aachen-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

test.beforeEach(async ({ page }) => installRuntimeDiagnostics(page));
test.afterEach(async ({ page }) => assertNoRuntimeDiagnostics(page));

for (const edition of ['ja', 'en']) {
  test(`Aachen Christmas guide has a compact opening, three aligned areas and readable food illustrations (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);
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
      ? 'アーヘンのクリスマスマーケット完全ガイド'
      : /^Aachen Christmas Market: complete guide$/i);
    await expect(header.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    const aiLink = header.locator('a.article-ai-link');
    await expect(aiLink).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(aiLink).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);
    const actions = header.locator('.article-header-actions[data-article-actions]');
    const controls = actions.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(controls).toHaveCount(3);
    for (const control of await controls.all()) await expect(control).toBeVisible();
    await expect(actions.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      expect(await controls.evaluateAll(items => {
        const boxes = items.map(item => item.getBoundingClientRect());
        return Math.min(...boxes.map(box => box.bottom)) > Math.max(...boxes.map(box => box.top));
      }), 'The four actions fit on one row on tablet and desktop').toBe(true);
    }
    await scrollToTop(page);
    const opening = await page.evaluate(() => {
      const site = document.querySelector('.site-header').getBoundingClientRect();
      const header = document.querySelector('.article-header').getBoundingClientRect();
      const tools = document.querySelector('.article-header-tools').getBoundingClientRect();
      const title = document.querySelector('.article-header h1').getBoundingClientRect();
      const hero = document.querySelector('.article-hero-image').getBoundingClientRect();
      return { topGap: header.top - site.bottom, heroGap: hero.top - header.bottom,
        titleBeforeTools: title.bottom <= tools.top + 1,
        visibleHero: Math.min(hero.bottom, innerHeight) - Math.max(hero.top, site.bottom) };
    });
    expect(opening.titleBeforeTools).toBe(true);
    for (const gap of [opening.topGap, opening.heroGap]) {
      expect(gap).toBeGreaterThanOrEqual(-1);
      expect(gap).toBeLessThanOrEqual(48);
    }
    expect(opening.visibleHero, 'The opening viewport includes a useful part of the hero').toBeGreaterThanOrEqual(96);
    await expect(page.locator('link[href^="/assets/css/cologne-guide.css?"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com/germany/${edition}/events/${slug}/`);
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', '/assets/img/events/aachen-christmas-market-real-20261206.webp');
    await expect(page.locator('.article-hero-media .article-photo-credit')).toContainText('Grunpfnul');
    await expect(page.locator('.article-hero-media .article-photo-credit a')).toHaveCount(2);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.datePublished).toBe('2026-10-30');
    expect(schema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    expect(schema.description).toBeTruthy();
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });

    const venues = article.locator('h3.venue-heading');
    await expect(venues).toHaveCount(3);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑧]/ })).toHaveCount(3);
    const venuePhotos = [];
    for (const [index, germanName] of venueNames.entries()) {
      const heading = venues.nth(index);
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(label).toContainText(germanName);
      if (edition === 'ja') await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} ${japaneseNames[index]}`));
      expect(await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return Number.parseFloat(style.borderLeftWidth) >= 3 && style.borderLeftStyle !== 'none'
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      })).toBe(true);
      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveCount(1);
      await expect(figure.locator('figcaption')).not.toBeEmpty();
      venuePhotos.push(await figure.locator('img').getAttribute('src'));
      const link = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(link).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      const destination = new URL(await link.getAttribute('href'));
      expect(destination.origin).toBe('https://www.google.com');
      expect(destination.pathname).toBe('/maps/search/');
      expect(destination.searchParams.get('api')).toBe('1');
      expect(destination.searchParams.get('query')).toBe(venueCoordinates[index]);
      const icon = link.locator('img.article-map-icon');
      await expect(icon).toHaveAttribute('src', '/assets/icons/google-maps-pin.png');
      await expect(icon).toHaveAttribute('alt', '');
      await expect(icon).not.toHaveAttribute('aria-haspopup', 'dialog');
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        const heading = node.getBoundingClientRect();
        return link.width >= 44 && link.height >= 44 && link.left >= text.right
          && link.right <= heading.right && Math.min(text.bottom, link.bottom) > Math.max(text.top, link.top);
      }), 'Map pins retain a touch target and do not overlap the heading').toBe(true);
      await link.focus();
      await expect(link).toBeFocused();
    }
    expect(new Set(venuePhotos).size, 'Each area has its own photograph or disclosed illustration').toBe(3);
    const directions = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    const areaTable = directions.filter({ hasText: 'Katschhof' }).first();
    await expect(areaTable).toBeVisible();
    for (const [index, coordinate] of venueCoordinates.entries()) {
      const row = areaTable.locator('tbody tr').nth(index);
      await expect(row).toContainText(String.fromCharCode(0x2460 + index));
      expect(new URL(await row.locator('a').getAttribute('href')).searchParams.get('query')).toBe(coordinate);
    }
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))))).toBe(true);
    for (const [oldId, currentId] of [['会場マップと番号一覧', '会場マップと徒歩アクセス'], ['2026年の開催情報', '2026年の開催日程-営業時間早見表']]) {
      const alias = article.locator(`[id="${oldId}"]`);
      await expect(alias).toHaveClass('article-anchor-alias');
      await expect(alias).toHaveAttribute('aria-hidden', 'true');
      await expect(alias).toBeEmpty();
      await expect(alias.locator('xpath=parent::h2')).toHaveAttribute('id', currentId);
    }
    const map = article.locator(`img[src="${mapAsset(edition)}"]`);
    await expect(map).toHaveCount(1);
    await expect(map).toHaveAttribute('width', String(mapDimensions.width));
    await expect(map).toHaveAttribute('height', String(mapDimensions.height));
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText(/OpenStreetMap/);
    await expect(mapFigure.locator('figcaption')).toContainText(/AI/);
    await expect(article.locator(`img[src="${mapAsset(edition === 'ja' ? 'en' : 'ja')}"]`)).toHaveCount(0);
    const mapPrompt = await map.evaluate(image => {
      const link = image.closest('a');
      const badge = getComputedStyle(link, '::after');
      const number = value => Number.parseFloat(value) || 0;
      return { position: badge.position,
        belowImage: link.getBoundingClientRect().bottom - image.getBoundingClientRect().bottom,
        height: number(badge.height) + (badge.boxSizing === 'border-box' ? 0
          : number(badge.paddingTop) + number(badge.paddingBottom)
            + number(badge.borderTopWidth) + number(badge.borderBottomWidth)) };
    });
    expect(mapPrompt.position, 'The zoom prompt stays in the flow below the map artwork').toBe('static');
    expect(mapPrompt.belowImage, 'Map labels remain unobscured by the zoom prompt').toBeGreaterThan(mapPrompt.height + 8);

    for (const photo of richPhotos) {
      const image = article.locator(`img[src="${photo.path}"]`);
      await expect(image).toHaveCount(1);
      await expect(image).toHaveAttribute('srcset', /-480w\.webp 480w/);
      await expect(image).toHaveAttribute('srcset', /-768w\.webp 768w/);
      const figure = image.locator('xpath=ancestor::figure[1]');
      await expect(figure.locator('figcaption')).toContainText(photo.year);
      await expect(figure.locator('.article-photo-credit')).toContainText(photo.author);
      await expect(figure.locator('.article-photo-credit')).toContainText('CC BY-SA');
      await expect(figure.locator('.article-photo-credit a')).toHaveCount(2);
    }
    const muenster = article.locator(`img[src="${muensterAsset}"]`);
    const muensterFigure = muenster.locator('xpath=ancestor::figure[1]');
    const muensterLayout = await muenster.evaluate(image => {
      const box = image.getBoundingClientRect();
      const style = getComputedStyle(image);
      return { ratio: box.width / box.height, fit: style.objectFit, position: style.objectPosition };
    });
    expect(muensterLayout.ratio, 'The article focuses on the Christmas stalls without an excessively tall image').toBeCloseTo(4 / 3, 2);
    expect(muensterLayout.fit).toBe('cover');
    expect(muensterLayout.position).toBe('50% 100%');

    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    if (edition === 'ja') await expect(foodTable.locator('thead th')).toHaveText(['イラスト', 'ドイツ語名', '日本語名', 'ひとこと']);
    await expect(foodTable).toContainText('Aachener Printen');
    const foods = foodTable.locator('tbody tr');
    expect(await foods.count()).toBeGreaterThanOrEqual(5);
    for (const row of await foods.all()) {
      const cells = row.locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.nth(0).locator('img')).toHaveCount(1);
      await expect(cells.nth(0).locator('img')).toBeVisible();
      await expect(cells.nth(1).locator('[lang="de"]')).toHaveCount(1);
      // toBeEmpty tests text content; the illustration cell intentionally has none.
      // Its image is asserted here and decoded with the other article images below.
      for (const cell of (await cells.all()).slice(1)) await expect(cell).not.toBeEmpty();
    }
    await expect(foodTable.locator('tbody')).not.toContainText(/€|\bEUR\b|ユーロ|\bAI\b/i);
    const note = foodTable.locator('caption.article-illustrated-table-note');
    await expect(note).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    await expect(note).toHaveCSS('caption-side', 'bottom');
    expect(await foodTable.evaluate(table => table.querySelector('caption').getBoundingClientRect().top
      >= [...table.querySelectorAll('tbody tr')].at(-1).getBoundingClientRect().bottom - 1)).toBe(true);
    await expect(article.locator('[data-learn-de], [data-learn-dialogue]')).toHaveCount(0);
    await expect(page.locator('script[src*="german-audio"], script[src*="assets/audio/de/catalog"]')).toHaveCount(0);
    if (edition === 'en') {
      expect(await article.innerText(), 'English body has no untranslated Japanese').not.toMatch(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u);
      for (const image of await article.locator('img').all()) expect(await image.getAttribute('alt')).not.toMatch(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u);
    }
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.market-city-schedule img)').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      expect(await image.evaluate(async node => { await node.decode(); return node.naturalWidth > 0 && node.naturalHeight > 0; })).toBe(true);
    }
    const portrait = article.locator(`img[src="${portraitAsset}"]`);
    await expect(portrait).toHaveCount(1);
    await expect(portrait).toHaveAttribute('width', String(portraitDimensions.width));
    await expect(portrait).toHaveAttribute('height', String(portraitDimensions.height));
    const portraitFigure = portrait.locator('xpath=ancestor::figure[1]');
    const portraitLayout = await portrait.evaluate(image => {
      const box = image.getBoundingClientRect();
      const link = image.closest('a').getBoundingClientRect();
      const figure = image.closest('figure').getBoundingClientRect();
      return { width: box.width, height: box.height,
        centring: Math.abs((link.left + link.right) - (figure.left + figure.right)) };
    });
    expect(portraitLayout.width, 'The portrait remains a compact illustration in the article').toBeLessThanOrEqual(390);
    expect(portraitLayout.height).toBeLessThanOrEqual(570);
    expect(portraitLayout.width / portraitLayout.height, 'Preserve the complete portrait without cropping').toBeCloseTo(portraitDimensions.width / portraitDimensions.height, 2);
    expect(portraitLayout.centring, 'Centre the portrait within the article').toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'No page-wide horizontal overflow').toBe(true);
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(foodTable, testInfo, edition, 'food');
    await saveScreenshot(portraitFigure, testInfo, edition, 'treasury');
    await saveScreenshot(muensterFigure, testInfo, edition, 'muensterplatz');
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Aachen map, venue image and food enlarge on the same page and return focus (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const url = page.url();
    const tabs = context.pages().length;
    const targets = [
      page.locator(`a.article-inline-image-zoom[href="${mapAsset(edition)}"]`),
      page.locator('h3.venue-heading').first().locator('xpath=following-sibling::*[1]').locator('a.article-inline-image-zoom'),
      page.locator(`a.article-inline-image-zoom[href="${portraitAsset}"]`),
      page.locator('table.article-illustrated-table a.article-inline-image-zoom').first(),
      page.locator(`a.article-inline-image-zoom[href="${muensterAsset}"]`)
    ];
    const dialog = page.locator('#jc-article-image-dialog');
    for (const [index, target] of targets.entries()) {
      await expect(target).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(target).not.toHaveAttribute('target', '_blank');
      const source = await target.getAttribute('href');
      await target.scrollIntoViewIfNeeded();
      await target.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('img')).toHaveAttribute('src', new URL(source, url).href);
      await expect(dialog.locator('img')).toBeVisible();
      await dialog.locator('img').evaluate(async image => {
        await image.decode();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const close = dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' });
      await expect(close).toBeFocused();
      const geometry = await dialog.evaluate(node => {
        const bounds = element => {
          const box = element.getBoundingClientRect();
          return { top: box.top, right: box.right, bottom: box.bottom, left: box.left, width: box.width, height: box.height };
        };
        return { dialog: bounds(node), close: bounds(node.querySelector('.jc-article-lightbox-close')),
          viewport: { width: innerWidth, height: innerHeight, offsetTop: visualViewport?.offsetTop || 0 }, scrollY };
      });
      await testInfo.attach(`lightbox-geometry-${edition}-${index}`, { body: JSON.stringify(geometry), contentType: 'application/json' });
      expect(geometry.close.top, 'The entire close button stays inside the viewport').toBeGreaterThanOrEqual(0);
      expect(geometry.close.bottom).toBeLessThanOrEqual(geometry.viewport.height);
      expect(geometry.close.left).toBeGreaterThanOrEqual(0);
      expect(geometry.close.right).toBeLessThanOrEqual(geometry.viewport.width);
      expect(geometry.close.height).toBeGreaterThanOrEqual(44);
      if (index === 0) {
        await expect.poll(() => dialog.locator('img').evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual(mapDimensions);
        await saveScreenshot(page, testInfo, edition, 'map-lightbox');
        await close.click();
      } else {
        if (index === 2) {
          await expect.poll(() => dialog.locator('img').evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual(portraitDimensions);
          await saveScreenshot(page, testInfo, edition, 'treasury-lightbox');
        }
        if (index === 4) {
          await expect.poll(() => dialog.locator('img').evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual(muensterDimensions);
          expect(await dialog.locator('img').evaluate(image => {
            const box = image.getBoundingClientRect();
            return box.width / box.height;
          }), 'Enlargement preserves the complete vertical composition').toBeCloseTo(muensterDimensions.width / muensterDimensions.height, 2);
          expect(await dialog.locator('img').evaluate(image => {
            const box = image.getBoundingClientRect();
            const viewport = image.closest('.jc-article-lightbox-viewport').getBoundingClientRect();
            return box.left >= viewport.left - 1 && box.top >= viewport.top - 1
              && box.right <= viewport.right + 1 && box.bottom <= viewport.bottom + 1;
          }), 'The full photograph fits inside the lightbox viewport').toBe(true);
          await saveScreenshot(page, testInfo, edition, 'muensterplatz-lightbox');
        }
        await page.keyboard.press('Escape');
      }
      await expect(dialog).not.toBeVisible();
      await expect(target).toBeFocused();
      expect(page.url()).toBe(url);
      expect(context.pages().length).toBe(tabs);
    }
    const mapLink = targets[0];
    await mapLink.press('Space');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(mapLink).toBeFocused();
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
    await hero.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hero).toBeFocused();
    expect(page.url()).toBe(url);
    expect(context.pages().length).toBe(tabs);
  });
}
