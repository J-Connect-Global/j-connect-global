import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const slug = 'frankfurt-christmas-market-2026-guide';
const mapIcon = '/assets/icons/google-maps-pin.png';
const mapDimensions = { width: 1440, height: 960 };
// The six editorial areas are fixed independently of the order of the walking route.
const venues = [
  { ja: 'レーマーベルク広場', de: 'Römerberg', query: '50.11028,8.6822' },
  { ja: 'パウルス広場', de: 'Paulsplatz', query: '50.111111,8.681389' },
  { ja: 'ハウプトヴァッヘ', de: 'Hauptwache', query: '50.11349,8.67873' },
  { ja: 'ロスマルクト広場', de: 'Roßmarkt', query: '50.11228,8.67669' },
  { ja: 'シュトルツェ広場', de: 'Rosa Weihnacht', query: '50.11274,8.67975' },
  { ja: 'マイン川沿い', de: 'Mainkai', query: '50.10934,8.68191' }
];
const foodNames = ['Bethmännchen', 'Bratwurst', 'Reibekuchen', 'Gebrannte Mandeln', 'Glühwein', 'Heißer Apfelwein'];

async function openGuide(page, edition) {
  // Cookie-dialog focus restoration must not move this layout check's viewport.
  // The consent interaction itself is covered by the shared browser tests.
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
  const name = `frankfurt-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

async function checkImage(image) {
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
  expect(await image.evaluate(async node => {
    await node.decode();
    return node.naturalWidth > 0 && node.naturalHeight > 0;
  })).toBe(true);
}

for (const edition of ['ja', 'en']) {
  const mapAsset = `/assets/images/events/frankfurt-christmas-market-3d-winter-${edition}-20261206.webp`;

  test(`Frankfurt guide keeps six mapped areas, compact controls and illustrated food (${edition})`, async ({ page }, testInfo) => {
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
    await expect(header).not.toContainText(edition === 'ja'
      ? /(?:公開|最終更新|日程|地域|会場)[:：]/
      : /(?:Published|Updated|Dates?|Area|Venue):/i);
    await expect(title).toHaveText(edition === 'ja'
      ? 'フランクフルトのクリスマスマーケット完全ガイド'
      : 'Frankfurt Christmas market: complete guide');
    const headerTools = header.locator('.article-header-tools');
    await expect(headerTools.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    const aiLink = header.locator('.article-header-actions a.article-ai-link');
    await expect(aiLink).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(aiLink).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);
    const actions = header.locator('.article-header-actions[data-article-actions]');
    const controls = actions.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(controls).toHaveCount(3);
    for (const control of await controls.all()) await expect(control).toBeVisible();
    await expect(actions.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    expect(await controls.first().getAttribute('data-share-trigger')).not.toBeNull();
    if (page.viewportSize().width >= 768) {
      expect(await controls.evaluateAll(nodes => {
        const boxes = nodes.map(node => node.getBoundingClientRect());
        return Math.min(...boxes.map(box => box.bottom)) > Math.max(...boxes.map(box => box.top));
      }), 'Share, save and My J-Connect should share a row').toBe(true);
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
    expect(opening.visibleHero, 'The opening should show a useful portion of the photograph').toBeGreaterThanOrEqual(96);
    await expect(page.locator('link[rel="stylesheet"][href^="/assets/css/cologne-guide.css?"]')).toHaveCount(1);
    const url = `/germany/${edition}/events/${slug}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${url}`);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.headline).toBe(await title.innerText());
    expect(schema.datePublished).toBe('2026-11-01');
    expect(schema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    expect(schema.description).toBeTruthy();
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });
    await expect(page.locator('.article-hero-media .article-photo-credit a')).toHaveCount(2);

    const headings = article.locator('h3.venue-heading');
    await expect(headings).toHaveCount(6);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑳]/ })).toHaveCount(6);
    for (const [index, venue] of venues.entries()) {
      const heading = headings.nth(index);
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(label).toContainText(venue.de);
      if (edition === 'ja') await expect(label).toContainText(venue.ja);
      if (index === 4) await expect(label).toContainText('Friedrich-Stoltze-Platz');
      if (index === 5) await expect(label).toContainText('Fahrtor');
      expect(await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return Number.parseFloat(style.borderLeftWidth) >= 3 && style.borderLeftStyle !== 'none'
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }), 'Every numbered area should have the shared accent and background').toBe(true);
      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveCount(1);
      await expect(figure.locator('img')).toHaveAttribute('src', /frankfurt.*\.webp$/);
      await expect(figure.locator('img')).not.toHaveAttribute('alt', '');
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
      const link = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(link).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
      const destination = new URL(await link.getAttribute('href'));
      expect(destination.origin).toBe('https://www.google.com');
      expect(destination.pathname).toBe('/maps/search/');
      expect(destination.searchParams.get('api')).toBe('1');
      expect(destination.searchParams.get('query')).toBe(venue.query);
      const icon = link.locator('img.article-map-icon');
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
      }), 'Map control should remain on the right, with a 44px target and no overlap').toBe(true);
    }
    const directions = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(directions).toHaveCount(1);
    const directionRows = directions.locator('tbody tr');
    await expect(directionRows).toHaveCount(6);
    for (const [index, venue] of venues.entries()) {
      const row = directionRows.nth(index);
      await expect(row.locator('td').first()).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(row).toContainText(edition === 'ja' ? venue.ja : venue.de);
      expect(new URL(await row.locator('a').getAttribute('href')).searchParams.get('query')).toBe(venue.query);
    }
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))),
      'Every contents link must resolve').toBe(true);
    for (const [oldId, currentId] of [
      ['会場マップと番号一覧', '会場マップと徒歩アクセス'],
      ['2026年の開催情報', '2026年の開催日程-営業時間早見表']
    ]) {
      const alias = article.locator(`[id="${oldId}"]`);
      await expect(alias).toHaveCount(1);
      await expect(alias).toHaveClass('article-anchor-alias');
      await expect(alias).toHaveAttribute('aria-hidden', 'true');
      await expect(alias).toBeEmpty();
      await expect(alias.locator('xpath=parent::h2')).toHaveAttribute('id', currentId);
    }
    await expect(page.locator('.article-mobile-toc')).not.toContainText(/Google マップ|Google Maps/);
    const map = article.locator(`img[src="${mapAsset}"]`);
    await expect(map).toHaveCount(1);
    await expect(map).toHaveAttribute('width', String(mapDimensions.width));
    await expect(map).toHaveAttribute('height', String(mapDimensions.height));
    await expect(article.locator(`img[src*="frankfurt-christmas-market-3d-winter-${edition === 'ja' ? 'en' : 'ja'}-20261206"]`)).toHaveCount(0);
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText('OpenStreetMap');
    await expect(mapFigure.locator('figcaption')).toContainText('ODbL');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '会場の位置は概略' : 'Venue locations are approximate');

    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    if (edition === 'ja') await expect(foodTable.locator('thead th')).toHaveText(['イラスト', 'ドイツ語名', '日本語名', 'ひとこと']);
    const note = foodTable.locator('caption.article-illustrated-table-note');
    await expect(note).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    await expect(note).toHaveCSS('caption-side', 'bottom');
    const foodRows = foodTable.locator('tbody tr');
    await expect(foodRows).toHaveCount(foodNames.length);
    const bethmaennchen = foodRows.filter({ hasText: 'Bethmännchen' });
    await expect(bethmaennchen).toHaveCount(1);
    await expect(bethmaennchen.locator('td').nth(3)).toContainText(edition === 'ja' ? /3|三/ : /three|3/);
    await expect(foodTable.locator('tbody')).not.toContainText(/Quetschemännchen|プラム.*人形|€|\bEUR\b|ユーロ|\bAI\b/i);
    for (const [foodIndex, row] of (await foodRows.all()).entries()) {
      const cells = row.locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.first().locator('img')).toHaveCount(1);
      await expect(cells.nth(1)).toHaveText(foodNames[foodIndex]);
      for (let index = 1; index < 4; index += 1) await expect(cells.nth(index)).not.toBeEmpty();
      if (page.viewportSize().width <= 640) {
        await expect(row).toHaveCSS('display', 'grid');
        expect(await row.evaluate(node => {
          const image = node.querySelector('img').getBoundingClientRect();
          const name = node.children[1].getBoundingClientRect();
          const description = node.children[3].getBoundingClientRect();
          return image.width > 0 && image.right <= name.left + 1
            && description.right <= innerWidth + 1 && description.width >= 100;
        }), 'On phones, each illustration sits beside readable names and description').toBe(true);
      }
    }
    expect(await foodTable.evaluate(table => table.querySelector('caption').getBoundingClientRect().top
      >= [...table.querySelectorAll('tbody tr')].at(-1).getBoundingClientRect().bottom - 1),
    'The single food AI disclosure belongs below the rows').toBe(true);
    await expect(article.locator(`.reader-inline-card a[data-reader-card][href="/germany/${edition}/learn-german/christmas-market-phrases/"]`)).toHaveCount(1);
    await expect(article.locator('[data-learn-de]')).toHaveCount(0);
    if (edition === 'en') expect(await article.innerText(), 'English article must not contain untranslated Japanese').not.toMatch(/[ぁ-んァ-ヶ一-龠]/);
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.market-city-schedule img), footer img').all()) await checkImage(image);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'No horizontal page overflow').toBe(true);
    // Keep section coordinates beside the full-page image so visual reviewers can
    // inspect readable crops without the sticky header covering element captures.
    const sections = await article.locator('h2, h3, figure, table').evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect();
      return { tag: node.tagName, label: node.id || node.querySelector('img')?.getAttribute('src') || node.innerText.slice(0, 100),
        x: box.x + scrollX, y: box.y + scrollY, width: box.width, height: box.height };
    }));
    const sectionPath = testInfo.outputPath(`frankfurt-${edition}-${testInfo.project.name}-sections.json`);
    await writeFile(sectionPath, JSON.stringify(sections, null, 2));
    await testInfo.attach(`frankfurt-${edition}-${testInfo.project.name}-sections`, {
      path: sectionPath, contentType: 'application/json'
    });
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(foodTable, testInfo, edition, 'food');
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Frankfurt map and photographs enlarge on the same page with accessible controls (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const url = page.url();
    const tabCount = context.pages().length;
    const mapLink = page.locator(`a.article-inline-image-zoom[href="${mapAsset}"]`);
    await expect(mapLink).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(mapLink).not.toHaveAttribute('target', '_blank');
    await mapLink.scrollIntoViewIfNeeded();
    await mapLink.click();
    const dialog = page.locator('#jc-article-image-dialog');
    const enlarged = dialog.locator('img');
    await expect(dialog).toBeVisible();
    await expect(enlarged).toHaveAttribute('src', new URL(mapAsset, url).href);
    await expect.poll(() => enlarged.evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual(mapDimensions);
    const fit = dialog.getByRole('button', { name: edition === 'ja' ? '全体表示' : 'Fit to screen' });
    const actual = dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' });
    const close = dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' });
    await expect(close).toBeFocused();
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    expect(await enlarged.evaluate(node => node.getBoundingClientRect().width)).toBeLessThanOrEqual(page.viewportSize().width);
    const closeGeometry = await close.evaluate(node => {
      const box = node.getBoundingClientRect();
      const viewport = window.visualViewport;
      return { x: box.x, y: box.y, width: box.width, height: box.height,
        right: box.right, bottom: box.bottom, viewportWidth: viewport?.width ?? innerWidth,
        viewportHeight: viewport?.height ?? innerHeight, viewportX: viewport?.offsetLeft ?? 0,
        viewportY: viewport?.offsetTop ?? 0 };
    });
    await testInfo.attach(`frankfurt-${edition}-lightbox-close-geometry`, {
      body: JSON.stringify(closeGeometry, null, 2), contentType: 'application/json'
    });
    expect(closeGeometry.width).toBeGreaterThanOrEqual(44);
    expect(closeGeometry.height).toBeGreaterThanOrEqual(44);
    expect(closeGeometry.x).toBeGreaterThanOrEqual(closeGeometry.viewportX - 1);
    expect(closeGeometry.y).toBeGreaterThanOrEqual(closeGeometry.viewportY - 1);
    expect(closeGeometry.right).toBeLessThanOrEqual(closeGeometry.viewportX + closeGeometry.viewportWidth + 1);
    expect(closeGeometry.bottom).toBeLessThanOrEqual(closeGeometry.viewportY + closeGeometry.viewportHeight + 1);
    await saveScreenshot(page, testInfo, edition, 'map-lightbox');
    await actual.click();
    await expect(actual).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => enlarged.evaluate(node => Math.round(node.getBoundingClientRect().width))).toBe(mapDimensions.width);
    await fit.click();
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(mapLink).toBeFocused();
    await mapLink.press('Space');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(mapLink).toBeFocused();

    const photoLink = page.locator('h3.venue-heading').first().locator('xpath=following-sibling::figure[1]').locator('a.article-inline-image-zoom');
    const photoSource = await photoLink.getAttribute('href');
    await photoLink.scrollIntoViewIfNeeded();
    await photoLink.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(enlarged).toHaveAttribute('src', new URL(photoSource, url).href);
    await expect.poll(() => enlarged.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    await saveScreenshot(page, testInfo, edition, 'photo-lightbox');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(photoLink).toBeFocused();
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(hero).toHaveAttribute('tabindex', '0');
    const heroSource = await hero.getAttribute('src');
    await hero.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(enlarged).toHaveAttribute('src', new URL(heroSource, url).href);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hero).toBeFocused();
    expect(page.url()).toBe(url);
    expect(context.pages().length).toBe(tabCount);
  });
}
