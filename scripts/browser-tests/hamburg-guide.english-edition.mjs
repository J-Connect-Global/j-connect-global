import { test, expect } from '@playwright/test';

const slug = 'hamburg-christmas-markets-2026-guide';
const mapIcon = '/assets/icons/google-maps-pin.png';
// These numbers and locations are the editorial map contract, not renderer output.
const venues = [
  { ja: '市庁舎前マーケット', de: 'Rathausmarkt', coordinates: '53.5508612,9.9930174' },
  { ja: '白いクリスマスマーケット', de: 'Jungfernstieg', coordinates: '53.55338,9.99349' },
  { ja: 'サンタ・パウリ', de: 'Spielbudenplatz', coordinates: '53.5495639,9.96475' },
  { ja: '聖ペトリ教会前', de: 'St. Petri', coordinates: '53.55034,9.99675' },
  { ja: 'フレートインゼル', de: 'Fleetinsel', coordinates: '53.5492266,9.985266' }
];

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
  const name = `hamburg-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

async function checkMapDestination(link, coordinates) {
  const destination = new URL(await link.getAttribute('href'));
  expect(destination.origin).toBe('https://www.google.com');
  expect(destination.pathname).toBe('/maps/search/');
  expect(destination.searchParams.get('api')).toBe('1');
  expect(destination.searchParams.get('query')).toBe(coordinates);
}

for (const edition of ['ja', 'en']) {
  test(`Hamburg guide presents five mapped venues, compact controls and illustrated food (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await openGuide(page, edition);
    const header = page.locator('header.article-header');
    const article = page.locator('.article-body');
    const title = header.locator('h1');
    await expect(header).toHaveClass(/article-header--compact/);
    await expect(header).toHaveClass(/article-header--standard/);
    await expect(header.locator('.article-header-actions .article-ai-link')).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(header.getByRole('button', { name: /チェックリストに追加|Add to checklist/ })).toHaveCount(0);
    await expect(title).toHaveText(edition === 'ja'
      ? 'ハンブルクのクリスマスマーケット完全ガイド'
      : 'The complete guide to Hamburg Christmas markets');
    await expect(header.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    await expect(header.locator('.article-summary, .article-freshness, .article-ai-notice, time')).toHaveCount(0);
    await expect(header.locator('a.article-ai-link')).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('a.article-ai-link')).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);
    await expect(page.locator('link[rel="stylesheet"][href^="/assets/css/cologne-guide.css?"]')).toHaveCount(1);
    expect(await header.evaluate(node => {
      const tools = node.querySelector('.article-header-tools').getBoundingClientRect();
      const title = node.querySelector('h1').getBoundingClientRect();
      const notice = node.querySelector('.article-ai-link').getBoundingClientRect();
      return title.bottom <= tools.top + 1 && notice.height <= 40;
    }), 'The title must precede metadata, with a compact AI policy link in the action row').toBe(true);

    const actions = header.locator('.article-header-actions[data-article-actions]');
    const controls = actions.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(controls).toHaveCount(3);
    for (const control of await controls.all()) await expect(control).toBeVisible();
    await expect(controls.nth(0)).toHaveAttribute('data-share-trigger', 'true');
    await expect(controls.nth(1)).toHaveAttribute('data-jcr-bookmark', `/germany/ja/events/${slug}/`);
    await expect(controls.nth(2)).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      expect(await controls.evaluateAll(items => {
        const boxes = items.map(item => item.getBoundingClientRect());
        return Math.min(...boxes.map(box => box.bottom)) > Math.max(...boxes.map(box => box.top));
      }), 'Share, save and My J-Connect should fit on one row').toBe(true);
    }

    const route = `/germany/${edition}/events/${slug}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${route}`);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.datePublished).toBe('2026-11-01');
    expect(schema.headline).toBe(await title.innerText());
    expect(schema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    expect(schema.description).toBeTruthy();
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', '/assets/img/events/hamburg-rathaus-hero-real-20261206.webp');
    const heroCaption = page.locator('.article-hero-image').locator('xpath=ancestor::figure[1]').locator('figcaption');
    await expect(heroCaption).toContainText('2024');
    await expect(heroCaption).toContainText('Frank Rietsch');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://j-connect-global.com/assets/img/events/hamburg-rathaus-hero-real-20261206-og.jpg');
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });

    const headings = article.locator('h3.venue-heading');
    await expect(headings).toHaveCount(5);
    await expect(article.locator('h2, h3').filter({ hasText: /^[①-⑳]\s/ })).toHaveCount(5);
    const timetableRows = article.locator('table.market-city-hours tbody tr');
    await expect(timetableRows).toHaveCount(5);
    const accessTable = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(accessTable).toHaveCount(1);
    await expect(accessTable.locator('tbody tr')).toHaveCount(5);

    for (const [index, venue] of venues.entries()) {
      const number = new RegExp(`^${String.fromCharCode(0x2460 + index)} `);
      const heading = headings.nth(index);
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveText(number);
      await expect(label).toContainText(venue.de);
      if (edition === 'ja') await expect(label).toContainText(venue.ja);
      expect(await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return Number.parseFloat(style.borderLeftWidth) >= 3 && style.borderLeftStyle !== 'none'
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }), 'Numbered venue headings need their shared accent and background').toBe(true);

      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveCount(1);
      await expect(figure.locator('img')).toHaveAttribute('alt', /\S/);
      await expect(figure.locator('figcaption')).not.toBeEmpty();
      if (index === 3) {
        await expect(figure.locator('img')).toHaveAttribute('src', '/assets/images/events/hamburg-st-petri-landmark-2015.webp');
        await expect(figure.locator('figcaption')).toContainText('2015');
      }
      const credit = figure.locator('.article-photo-credit');
      if (await credit.count()) {
        await expect(credit.locator('a')).toHaveCount(2);
        for (const link of await credit.locator('a').all()) await expect(link).toHaveAttribute('href', /^https:\/\//);
      } else if (await figure.locator('.article-editorial-photo-credit').count()) {
        await expect(figure.locator('.article-editorial-photo-credit')).not.toBeEmpty();
      } else {
        await expect(figure.locator('figcaption')).toContainText(edition === 'ja' ? /AI生成/ : /AI.generated/i);
      }

      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await checkMapDestination(mapLink, venue.coordinates);
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      await expect(mapLink).toHaveAttribute('target', '_blank');
      await expect(mapLink).toHaveAttribute('rel', /noopener/);
      const icon = mapLink.locator('img.article-map-icon');
      await expect(icon).toHaveAttribute('src', mapIcon);
      await expect(icon).toHaveAttribute('alt', '');
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      await expect(icon).not.toHaveAttribute('aria-haspopup', 'dialog');
      await expect(icon).not.toHaveAttribute('tabindex', '0');
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        return link.width >= 44 && link.height >= 44 && link.left >= text.right
          && Math.min(text.bottom, link.bottom) > Math.max(text.top, link.top);
      }), 'Map controls must stay beside their venue names with a 44px target').toBe(true);

      await expect(timetableRows.nth(index).locator('td').first()).toHaveText(number);
      const accessRow = accessTable.locator('tbody tr').nth(index);
      await expect(accessRow.locator('td').first()).toHaveText(number);
      if (edition === 'ja') {
        await expect(timetableRows.nth(index).locator('td').first()).toContainText(venue.ja);
        await expect(accessRow.locator('td').first()).toContainText(venue.ja);
      }
      await checkMapDestination(accessRow.locator('a[href*="google.com/maps/search/"]'), venue.coordinates);
    }
    expect(await headings.evaluateAll(items => new Set(items.map(item => item.nextElementSibling.querySelector('img')?.getAttribute('src'))).size),
      'Each venue needs its own location image').toBe(5);

    const map = article.locator(`img[src="/assets/images/events/hamburg-christmas-market-3d-winter-${edition}-20261206.webp"]`);
    await expect(map).toHaveCount(1);
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    await expect(article.locator(`img[src$="hamburg-christmas-market-3d-winter-${edition === 'ja' ? 'en' : 'ja'}-20261206.webp"]`)).toHaveCount(0);
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText(/AI/);
    await expect(mapFigure.locator('figcaption')).toContainText('OpenStreetMap');
    await expect(mapFigure.locator('figcaption')).toContainText('ODbL');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '会場の位置は概略' : 'Venue locations are approximate');
    // Keep the detailed timetable as the single visible date reference. The
    // retained SVG is maintained for existing direct links, not repeated here.
    await expect(article.locator('img[src*="hamburg-christmas-markets-2026-periods.svg"]')).toHaveCount(0);
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))),
      'Every contents link must resolve to a heading').toBe(true);
    await expect(page.locator('.article-mobile-toc')).not.toContainText(/Google マップ|Google Maps/);

    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    await expect(foodTable.locator('caption.article-illustrated-table-note')).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    await expect(foodTable.locator('caption')).toHaveCSS('caption-side', 'bottom');
    expect(await foodTable.locator('tbody tr').count()).toBeGreaterThanOrEqual(4);
    for (const row of await foodTable.locator('tbody tr').all()) {
      const cells = row.locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.nth(0).locator('img')).toHaveCount(1);
      await expect(cells.nth(1).locator('[lang="de"]')).not.toBeEmpty();
      await expect(cells.nth(2)).not.toBeEmpty();
      await expect(cells.nth(3)).not.toBeEmpty();
      if (page.viewportSize().width <= 640) {
        expect(await row.evaluate(node => {
          const cells = [...node.cells].map(cell => cell.getBoundingClientRect());
          return getComputedStyle(node).display === 'grid'
            && cells[0].width >= 100 && cells[0].right <= cells[1].left
            && cells.slice(1).every(cell => Math.abs(cell.left - cells[1].left) <= 1)
            && cells[2].top >= cells[1].bottom - 1 && cells[3].top >= cells[2].bottom - 1;
        }), 'On phones food images need one column beside stacked names and description').toBe(true);
      }
    }
    await expect(foodTable.locator('tbody')).not.toContainText(/€|\bEUR\b|ユーロ|\bAI\b/i);
    const phraseLink = article.locator(`.reader-inline-card a[data-reader-card][href="/germany/${edition}/learn-german/christmas-market-phrases/"]`);
    await expect(phraseLink).toHaveCount(1);
    if (edition === 'en') {
      expect(await article.innerText(), 'English prose and photo credits must be translated').not.toMatch(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u);
      await expect(article.locator('a[href^="/germany/ja/"]')).toHaveCount(0);
    }

    // Load every lazy image before collecting the six language/viewport records.
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.market-city-schedule img)').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      await expect(image).not.toHaveClass(/is-fallback-image/);
      expect(await image.evaluate(async node => { await node.decode(); return node.naturalWidth > 0 && node.naturalHeight > 0; })).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'The page must not overflow horizontally').toBe(true);
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(foodTable, testInfo, edition, 'food');
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Hamburg photos and the language-matched map enlarge on the same page (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const url = page.url();
    const tabCount = context.pages().length;
    const mapAsset = `/assets/images/events/hamburg-christmas-market-3d-winter-${edition}-20261206.webp`;
    const mapLink = page.locator(`a.article-inline-image-zoom[href="${mapAsset}"]`);
    const firstPhoto = page.locator('h3.venue-heading').first().locator('xpath=following-sibling::*[1]').locator('a.article-inline-image-zoom');
    const foodLink = page.locator('table.article-illustrated-table a.article-inline-image-zoom').first();
    const hero = page.locator('.article-hero-image');
    const dialog = page.locator('#jc-article-image-dialog');
    for (const [index, trigger] of [mapLink, firstPhoto, foodLink, hero].entries()) {
      await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(trigger).not.toHaveAttribute('target', '_blank');
      const source = await trigger.getAttribute(index === 3 ? 'src' : 'href');
      await trigger.scrollIntoViewIfNeeded();
      if (index === 3) await trigger.press('Enter');
      else await trigger.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('img')).toHaveAttribute('src', new URL(source, url).href);
      await expect.poll(() => dialog.locator('img').evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      await expect(dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' })).toBeFocused();
      if (index === 0) {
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
      expect(context.pages().length).toBe(tabCount);
    }
    await mapLink.press('Space');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(mapLink).toBeFocused();
    await expect(page.locator('a.article-heading-map img[aria-haspopup="dialog"]')).toHaveCount(0);
  });
}
