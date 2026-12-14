import { test, expect } from '@playwright/test';
import { assertNoHorizontalOverflow, installRuntimeDiagnostics, assertNoRuntimeDiagnostics } from './support.mjs';

const slug = 'berlin-christmas-markets-2026-guide';
const mapIcon = '/assets/icons/google-maps-pin.png';
const heroAsset = '/assets/img/events/berlin-christmas-markets-real-20261206.webp';
const heroOgAsset = '/assets/img/events/berlin-christmas-markets-real-20261206-og.jpg';
const heroSource = 'https://commons.wikimedia.org/wiki/File:Christmas_market_Rotes_Rathaus_Berlin-Mitte_at_night_2025-12-12_04.jpg';
// Representative points agreed with the five numbered venues. The west-to-east
// travel order intentionally differs from this stable editorial numbering.
const venues = [
  ['Gendarmenmarkt', '52.51361,13.39229'],
  ['Schloss Charlottenburg', '52.52006,13.29526'],
  ['Rotes Rathaus', '52.5196,13.40684'],
  ['Breitscheidplatz', '52.50488,13.33524'],
  ['Kulturbrauerei', '52.53929,13.41371']
];
// Published Japanese heading IDs also serve saved links in the English edition.
const legacySectionTargets = [
  ['会場マップと番号一覧', '会場マップと公共交通アクセス'],
  ['2026年の開催情報', '2026年の開催日程-営業時間-入場料'],
  ['ジャンダルメンマルクト-白いテントと-劇場前の舞台', '1-ジャンダルメンマルクト-gendarmenmarkt-白いテントの工芸市'],
  ['シャルロッテンブルク宮殿-王妃の宮殿の前で', '2-シャルロッテンブルク宮殿前-schloss-charlottenburg-宮殿の光と小さな遊園地'],
  ['赤の市庁舎-観覧車と-空を飛ぶサンタクロース', '3-赤の市庁舎前-rotes-rathaus-neptunbrunnen-観覧車と空飛ぶサンタ'],
  ['記念教会の広場-にぎわいと-追悼の場', '4-記念教会前-breitscheidplatz-西の街歩きと-記憶を受け継ぐ広場'],
  ['ルチア市-北欧の光の聖人に寄せて', '5-ルチア-クリスマス市-kulturbrauerei-レンガの中庭で北欧の冬を']
];

async function openGuide(page, edition) {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  installRuntimeDiagnostics(page);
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
  const name = `berlin-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

test.afterEach(async ({ page }) => { await assertNoRuntimeDiagnostics(page); });

for (const edition of ['ja', 'en']) {
  test(`Berlin Christmas guide keeps five photographed venues and readable bilingual planning (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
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
      ? 'ベルリンのクリスマスマーケット完全ガイド'
      : 'Berlin Christmas markets: complete guide');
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
      expect(await controls.evaluateAll(nodes => {
        const boxes = nodes.map(node => node.getBoundingClientRect());
        return Math.min(...boxes.map(box => box.bottom)) > Math.max(...boxes.map(box => box.top));
      }), 'The four article actions should share a row on tablet and desktop').toBe(true);
    }
    await scrollToTop(page);
    expect(await page.locator('.article-hero-image').evaluate(node => {
      const box = node.getBoundingClientRect();
      return Math.min(box.bottom, innerHeight) - Math.max(box.top, document.querySelector('.site-header').getBoundingClientRect().bottom);
    }), 'The compact opening should show a useful part of the photograph').toBeGreaterThanOrEqual(96);
    const route = `/germany/${edition}/events/${slug}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${route}`);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.datePublished).toBe('2026-11-01');
    expect(schema.headline).toBe(await title.innerText());
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    expect(schema.image).toBe(`https://j-connect-global.com${heroAsset}`);
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', heroAsset);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `https://j-connect-global.com${heroOgAsset}`);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', `https://j-connect-global.com${heroOgAsset}`);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    expect(await page.evaluate(async () => {
      const image = new Image();
      image.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });
    await expect(page.locator('img[src*="berlin-christmas-markets-2026-guide-photo-20261202"], img[src*="berlin-christmas-markets-2026-guide-scene-20261202"]')).toHaveCount(0);
    await expect(page.locator('.article-hero-media .article-photo-credit a, .article-hero-figure .article-photo-credit a')).toHaveCount(2);
    const heroCredit = page.locator('.article-hero-media .article-photo-credit');
    await expect(heroCredit).toContainText('Leonhard Lenz');
    await expect(heroCredit).toContainText('CC0 1.0');
    await expect(heroCredit).not.toContainText('Sergey Galyonkin');
    await expect(heroCredit.locator('a').first()).toHaveAttribute('href', heroSource);
    await expect(heroCredit.locator('a').last()).toHaveAttribute('href', 'https://creativecommons.org/publicdomain/zero/1.0/');

    const headings = article.locator('h3.venue-heading');
    await expect(headings).toHaveCount(5);
    const photoSources = [];
    for (const [index, [name, query]] of venues.entries()) {
      const heading = headings.nth(index);
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(label).toContainText(name);
      expect(await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return Number.parseFloat(style.borderLeftWidth) >= 3 && style.borderLeftStyle !== 'none'
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }), 'Numbered venue headings should keep their accent and pale background').toBe(true);
      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveCount(1);
      await expect(figure.locator('img')).toHaveAttribute('alt', /\S/);
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
      photoSources.push(await figure.locator('img').getAttribute('src'));
      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      await expect(mapLink).toHaveAttribute('rel', /noopener/);
      const destination = new URL(await mapLink.getAttribute('href'));
      expect(destination.origin).toBe('https://www.google.com');
      expect(destination.pathname).toBe('/maps/search/');
      expect(destination.searchParams.get('api')).toBe('1');
      expect(destination.searchParams.get('query')).toBe(query);
      const icon = mapLink.locator('img.article-map-icon');
      await expect(icon).toHaveAttribute('src', mapIcon);
      await expect(icon).toHaveAttribute('alt', '');
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      await expect(icon).not.toHaveAttribute('aria-haspopup', 'dialog');
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        return link.width >= 44 && link.height >= 44 && link.left >= text.right
          && Math.min(text.bottom, link.bottom) > Math.max(text.top, link.top);
      }), 'Map controls must stay beside their venue names with a 44px target').toBe(true);
      await mapLink.focus();
      await expect(mapLink).toBeFocused();
    }
    expect(new Set(photoSources).size, 'Each venue needs its own photograph').toBe(5);
    const timetableRows = article.locator('table.market-city-hours tbody tr');
    await expect(timetableRows).toHaveCount(5);
    if (edition === 'en') {
      await expect(timetableRows.locator('td:nth-child(2) time')).toHaveText([
        '2026-11-23', '2026-12-31', '2026-11-23', '2026-12-27',
        '2026-11-23', '2027-01-03', '2026-11-13', '2027-01-01',
        '2026-11-23', '2026-12-22'
      ]);
      await expect(article.locator('td[data-label="Date of visit"]')).toHaveText([
        '23 Dec', '24 Dec', '25–27 Dec', '28–30 Dec', '31 Dec', '1 Jan 2027', '2–3 Jan',
      ]);
      await expect(article.locator('td[data-label="Estimated budget per person"]')).toHaveText([
        '€15–25', '€25–45', '€35–60 or more',
      ]);
    }
    for (let index = 0; index < venues.length; index += 1) {
      await expect(timetableRows.nth(index).locator('td').first()).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
    }
    const map = article.locator(`img[src="/assets/images/events/berlin-christmas-market-3d-winter-${edition}-20261206.webp"]`);
    await expect(map).toHaveCount(1);
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText(/OpenStreetMap/);
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? '縮尺・道路・建物は実際と異なります' : 'scale, roads and buildings differ from reality');
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))))).toBe(true);
    await expect(page.locator('.article-mobile-toc')).not.toContainText(/Google マップ|Google Maps/);
    for (const [oldId, currentId] of legacySectionTargets) {
      const alias = article.locator(`[id="${oldId}"]`);
      await expect(alias).toHaveCount(1);
      await expect(alias).toHaveClass('article-anchor-alias');
      await expect(alias).toHaveAttribute('aria-hidden', 'true');
      await expect(alias).toBeEmpty();
      await expect(alias.locator('xpath=ancestor::*[self::h2 or self::h3][1]')).toHaveAttribute('id', currentId);
    }

    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    if (edition === 'ja') await expect(foodTable.locator('thead th')).toHaveText(['イラスト', 'ドイツ語名', '日本語名', 'ひとこと']);
    const foodRows = foodTable.locator('tbody tr');
    await expect(foodRows).toHaveCount(5);
    for (const row of await foodRows.all()) {
      const cells = row.locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.nth(0).locator('img')).toHaveCount(1);
      await expect(cells.nth(0).locator('img')).toHaveAttribute('alt', /\S/);
      await expect(cells.nth(1).locator('[lang="de"]')).toHaveCount(1);
      await expect(cells.nth(2)).not.toBeEmpty();
      await expect(cells.nth(3)).not.toBeEmpty();
    }
    const note = foodTable.locator('caption.article-illustrated-table-note');
    await expect(note).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    await expect(note).toHaveCSS('caption-side', 'bottom');
    await expect(foodTable.locator('tbody')).not.toContainText(/€|\bEUR\b|ユーロ|\bAI\b/i);
    expect(await foodTable.evaluate(table => table.querySelector('caption').getBoundingClientRect().top
      >= [...table.querySelectorAll('tbody tr')].at(-1).getBoundingClientRect().bottom - 1)).toBe(true);
    if (page.viewportSize().width <= 640) {
      for (const row of await foodRows.all()) {
        expect(await row.evaluate(node => {
          const image = node.querySelector('td').getBoundingClientRect();
          const name = node.querySelectorAll('td')[1].getBoundingClientRect();
          const description = node.querySelectorAll('td')[3].getBoundingClientRect();
          return image.right <= name.left && name.top <= description.top && description.right <= innerWidth;
        }), 'Mobile food rows must put readable names and descriptions beside the image').toBe(true);
      }
    }
    const phrasesUrl = `/germany/${edition}/learn-german/christmas-market-phrases/`;
    await expect(article.locator(`a[href="${phrasesUrl}"]`)).not.toHaveCount(0);
    expect((await page.request.get(phrasesUrl)).ok()).toBe(true);
    if (edition === 'en') await expect(article).not.toContainText(/[ぁ-ゟ゠-ヿ一-鿿]/u);
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.market-city-schedule img)').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      await image.evaluate(async node => { await node.decode(); });
    }
    await assertNoHorizontalOverflow(page);
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(foodTable, testInfo, edition, 'food');
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Berlin photographs, map and food enlarge in place with keyboard focus (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const route = page.url();
    const tabCount = context.pages().length;
    const mapAsset = `/assets/images/events/berlin-christmas-market-3d-winter-${edition}-20261206.webp`;
    const targets = [
      page.locator(`a.article-inline-image-zoom[href="${mapAsset}"]`),
      page.locator('h3.venue-heading').first().locator('xpath=following-sibling::*[1]').locator('a.article-inline-image-zoom'),
      page.locator('table.article-illustrated-table a.article-inline-image-zoom').first()
    ];
    const dialog = page.locator('#jc-article-image-dialog');
    for (const [index, target] of targets.entries()) {
      await expect(target).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(target).not.toHaveAttribute('target', '_blank');
      const source = await target.getAttribute('href');
      await target.scrollIntoViewIfNeeded();
      await target.press('Enter');
      await expect(dialog).toBeVisible();
      const enlarged = dialog.locator('img');
      await expect(enlarged).toHaveAttribute('src', new URL(source, route).href);
      await expect.poll(() => enlarged.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      await expect(dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' })).toBeFocused();
      expect(await enlarged.evaluate(node => node.getBoundingClientRect().width)).toBeLessThanOrEqual(page.viewportSize().width);
      if (index === 0) await saveScreenshot(page, testInfo, edition, 'map-lightbox');
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(target).toBeFocused();
      expect(page.url()).toBe(route);
      expect(context.pages().length).toBe(tabCount);
    }
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
    await hero.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hero).toBeFocused();
    expect(page.url()).toBe(route);
    expect(context.pages().length).toBe(tabCount);
  });
}
