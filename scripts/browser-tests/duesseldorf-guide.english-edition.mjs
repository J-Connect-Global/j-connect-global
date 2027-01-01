import { test, expect } from '@playwright/test';

const slug = 'christmas-markets-duesseldorf';
const mapAsset = '/assets/images/events/duesseldorf-christmas-market-3d-winter-numbered-20261206.webp';
const mapDimensions = { width: 1440, height: 960 };
const mapIcon = '/assets/icons/google-maps-pin.png';
const spotPhotoAssets = [
  '/assets/images/events/duesseldorf-wheel-real-20261206.webp',
  '/assets/images/events/duesseldorf-roncalli-real-20261206.webp',
  '/assets/images/events/duesseldorf-altstadt-wide-real-20261206.webp',
  '/assets/images/events/duesseldorf-maerchen-real-20261206.webp',
  '/assets/images/events/duesseldorf-koebogen-real-20261206.webp',
  '/assets/images/events/duesseldorf-schadow-wide-real-20261206.webp',
  '/assets/images/events/duesseldorf-winter-village-visitors.webp',
  '/assets/images/events/duesseldorf-ice-real-20261206.webp'
];
const germanStopNames = [
  'Wheel of Vision', /Roncalli.?s Weihnachtspromenade/, 'Altstadt-Markt', 'Märchen-Markt',
  'Kö-Bogen-Markt', 'Schadow-Markt', 'The Winter Village'
];
const germanActivityNames = ['Kö on Ice'];
const headingMapQueries = [
  '51.227027358533,6.7712849378586',
  '51.226923,6.771376', '51.225808,6.772028', '51.22633,6.78037',
  '51.2276,6.7834', '51.22664,6.7835', '51.22528,6.77929',
  '51.225811242451,6.7789077758789'
];
// Published IDs from the pre-renumbering article, kept independently of the renderer.
const legacyVenueIds = [
  '観覧車-ブルク広場-burgplatz-のwheel-of-vision',
  '1-ロンカリの川沿いマーケット-roncalli-s-weihnachtspromenade-川辺の灯りとサーカスの世界',
  '2-旧市街マーケット-altstadt-markt-市庁舎とフリンガー通りの冬景色',
  '3-メルヘンマーケット-märchen-markt-お話と甘い香りを楽しむ広場',
  '4-ケーボーゲンのマーケット-kö-bogen-markt-街の建築と手仕事-子どもの体験',
  '5-シャドー通りマーケット-schadow-markt-買い物の通りで見つける小さな贈り物',
  '6-ウィンター-ヴィレッジ-the-winter-village-ケーニヒスアレーの光と食をゆっくり'
];
const foods = [
  ['gluehwein', 'Glühwein'], ['kinderpunsch', 'Kinderpunsch'],
  ['bratwurst', 'Bratwurst'], ['reibekuchen', 'Reibekuchen'],
  ['flammlachs-broetchen', 'Flammlachs'], ['gebrannte-mandeln', 'Gebrannte Mandeln']
];
const stallPhrases = ['Kann ich mit Karte zahlen?', 'Wie viel Pfand kostet der Becher?', 'Wo ist die Toilette?'];

async function openGuide(page, edition) {
  // Use the consent implementation's saved-denial value. The cookie interaction
  // itself is covered elsewhere; here it must not shift focus or the viewport.
  await page.addInitScript(() =>  window === window.top && localStorage.setItem('jconnect_cookie_consent', 'denied'));
  const response = await page.goto(`/germany/${edition}/events/${slug}/`);
  expect(response.ok()).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('jconnect_cookie_consent'))).toBe('denied');
  await expect(page.locator('#cookie-banner')).toHaveCount(0);
  await page.evaluate(async () => { await document.fonts.ready; });
}

async function scrollToTop(page) {
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

async function saveScreenshot(target, testInfo, edition, section, options = {}) {
  const name = `duesseldorf-${edition}-${testInfo.project.name}-${section}`;
  const path = testInfo.outputPath(`${name}.png`);
  await target.screenshot({ path, animations: 'disabled', ...options });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

for (const edition of ['ja', 'en']) {
  test(`Düsseldorf Christmas guide keeps its compact layout, mapped venues and food guide (${edition})`, async ({ page }, testInfo) => {
    // The full-page evidence includes the loaded venue galleries.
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
      ? 'デュッセルドルフのクリスマスマーケット完全ガイド'
      : 'Düsseldorf Christmas markets: complete guide');
    await expect(header.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    const aiLink = header.locator('a.article-ai-link');
    await expect(aiLink).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(aiLink).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);
    const actions = header.locator('.article-header-actions[data-article-actions]');
    const actionControls = actions.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(actionControls).toHaveCount(3);
    for (const control of await actionControls.all()) await expect(control).toBeVisible();
    await expect(actions.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      expect(await actionControls.evaluateAll(controls => {
        const boxes = controls.map(control => control.getBoundingClientRect());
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
    expect(opening.visibleHero, 'The first viewport should include the hero').toBeGreaterThanOrEqual(96);
    for (const asset of ['common.js', 'social-share.js']) {
      await expect(page.locator(`script[src^="/assets/js/${asset}?"]`)).toHaveCount(1);
    }
    await expect(page.locator('link[rel="stylesheet"][href^="/assets/css/cologne-guide.css?"]')).toHaveCount(1);
    const url = `/germany/${edition}/events/${slug}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${url}`);
    const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.flatMap(node => {
      const value = JSON.parse(node.textContent);
      return Array.isArray(value) ? value : value['@graph'] || [value];
    }).find(value => value['@type'] === 'Article'));
    expect(schema.headline).toBe(await title.innerText());
    expect(schema.datePublished).toBe('2026-06-12');
    expect(schema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    expect(schema.description).toBeTruthy();
    expect(schema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    expect(await page.evaluate(async () => {
      const source = document.querySelector('meta[property="og:image"]').content;
      const image = new Image();
      image.src = new URL(source).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).toEqual({ width: 1200, height: 630 });
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', '/assets/img/events/duesseldorf-christmas-markets-real-20261206.webp');
    await expect(page.locator('.article-hero-media .article-photo-credit a')).toHaveCount(2);

    const venues = article.locator('h3.venue-heading');
    await expect(venues).toHaveCount(7);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑧]/ })).toHaveCount(7);
    const mappedHeadings = article.locator('h2.article-heading-with-map, h3.article-heading-with-map');
    await expect(mappedHeadings).toHaveCount(8);
    await expect(mappedHeadings.locator('a.article-heading-map')).toHaveCount(8);
    for (const [index, germanName] of [...germanStopNames, ...germanActivityNames].entries()) {
      const heading = mappedHeadings.nth(index);
      await expect(heading).toHaveJSProperty('tagName', 'H3');
      const label = heading.locator('.article-heading-label');
      await expect(label).toContainText(germanName);
      if (index < 7) {
        await expect(heading).toHaveClass(/venue-heading/);
        await expect(label).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
        const legacyAlias = article.locator(`[id="${legacyVenueIds[index]}"]`);
        await expect(legacyAlias).toHaveCount(1);
        await expect(legacyAlias).toHaveClass('article-anchor-alias');
        await expect(legacyAlias).toHaveAttribute('aria-hidden', 'true');
        await expect(legacyAlias).toBeEmpty();
        await expect(legacyAlias.locator('xpath=ancestor::h3[1]')).toHaveAttribute('id', await heading.getAttribute('id'));
        expect(await heading.evaluate(node => {
          const style = getComputedStyle(node);
          return Number.parseFloat(style.borderLeftWidth) >= 3 && style.borderLeftStyle !== 'none'
            && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
        }), 'Numbered venues should have the shared accent and background').toBe(true);
      } else {
        await expect(heading).not.toHaveClass(/venue-heading/);
        await expect(label).not.toHaveText(/^[①-⑳]/);
      }
      const figure = heading.locator('xpath=following-sibling::*[1][self::figure] | following-sibling::*[1][@data-article-gallery]/figure');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveAttribute('src', spotPhotoAssets[index]);
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
      await expect(figure.locator('figcaption')).toContainText(index === 2 ? '2014'
        : edition === 'ja' ? /撮影年(?:不明|未確認)/ : /(?:year(?: of photograph| taken)? unknown|year of the photograph is unconfirmed)/i);

      const minimumPhotos = [8, 5, 6, 7, 1, 3, 0][index];
      const gallery = heading.locator('xpath=following-sibling::*[1][@data-article-gallery]');
      if (minimumPhotos) await expect(gallery).toHaveCount(1);
      if (await gallery.count()) {
        await gallery.scrollIntoViewIfNeeded();
        await expect(gallery).toHaveClass(/is-gallery-ready/);
        const thumbnails = gallery.locator('.cologne-gallery-previews figure');
        const additionalPhotos = await thumbnails.count();
        expect(additionalPhotos).toBeGreaterThanOrEqual(minimumPhotos);
        if (index === 2) {
          const photo = thumbnails.filter({ has: page.locator('img[src="/assets/images/events/duesseldorf-venue-3-marktplatz-tree-stall-lane-2022.webp"]') });
          await expect(photo).toHaveCount(1);
          await expect(photo.locator('img')).toHaveAttribute('width', '1024');
          await expect(photo.locator('img')).toHaveAttribute('height', '768');
          await expect(photo.locator('figcaption')).toContainText('Charles (usf1fan2)');
          await expect(photo.locator('figcaption')).toContainText('CC BY 2.0');
          await expect(photo.locator('figcaption a[href="https://www.flickr.com/photos/charles79/52576450416/"]')).toHaveCount(1);
        }
        await expect(thumbnails.filter({ visible: true })).toHaveCount(Math.min(4, additionalPhotos));
        if (additionalPhotos > 4) {
          await expect(thumbnails.nth(3).locator('[data-gallery-more]')).toHaveText(`+${additionalPhotos - 3}`);
        }
      }
      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      await expect(mapLink).toHaveAttribute('target', '_blank');
      await expect(mapLink).toHaveAttribute('rel', /noopener/);
      const destination = new URL(await mapLink.getAttribute('href'));
      expect(destination.origin).toBe('https://www.google.com');
      expect(destination.pathname).toBe('/maps/search/');
      expect(destination.searchParams.get('api')).toBe('1');
      expect(destination.searchParams.get('query')).toBe(headingMapQueries[index]);
      const icon = mapLink.locator('img.article-map-icon');
      await expect(icon).toHaveCount(1);
      await expect(icon).toHaveAttribute('src', mapIcon);
      await expect(icon).toHaveAttribute('alt', '');
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      await expect(icon).toHaveCSS('width', '32px');
      await expect(icon).toHaveCSS('height', '32px');
      await expect(icon).not.toHaveAttribute('aria-haspopup', 'dialog');
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        const heading = node.getBoundingClientRect();
        const padding = Number.parseFloat(getComputedStyle(node).paddingRight);
        return link.width >= 44 && link.height >= 44 && link.left >= text.right
          && Math.abs(heading.right - padding - link.right) <= 2
          && Math.min(text.bottom, link.bottom) > Math.max(text.top, link.top);
      }), 'Every map control should remain on the heading’s right without overlap').toBe(true);
    }
    const tocLinks = page.locator('.article-mobile-toc a, .article-sidebar-toc-list a');
    expect(await tocLinks.evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))), 'Every contents link should resolve to a heading').toBe(true);
    for (const [oldId, currentId] of [
      ['会場マップと番号一覧', '会場マップと徒歩アクセス'],
      ['2026年の日程-営業時間-アクセス', '2026年の開催日程-営業時間早見表']
    ]) {
      const alias = article.locator(`[id="${oldId}"]`);
      await expect(alias).toHaveCount(1);
      await expect(alias).toHaveClass('article-anchor-alias');
      await expect(alias).toHaveAttribute('aria-hidden', 'true');
      await expect(alias).toBeEmpty();
      await expect(alias.locator('xpath=parent::h2')).toHaveAttribute('id', currentId);
    }
    await expect(page.locator('.article-mobile-toc')).not.toContainText(/Google マップ|Google Maps/);
    await expect(article.locator('h2').filter({ hasText: /地図①〜⑥の会場を写真で紹介/ })).toHaveCount(0);
    const timetableRows = article.locator('table.market-city-hours tbody tr');
    await expect(timetableRows).toHaveCount(7);
    const directions = article.locator('table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(directions).toHaveCount(0);
    await expect(timetableRows).toHaveCount(7);
    expect(await article.locator('figure img:not(.cologne-gallery-previews img)').evaluateAll((images, approvedMap) => images
      .map(image => image.getAttribute('src'))
      .filter(source => source?.startsWith('/assets/images/events/duesseldorf-') && source !== approvedMap), mapAsset),
    'Photographs must follow the numbered route once each, then the unnumbered ice rink').toEqual(spotPhotoAssets);

    const map = article.locator(`img[src="${mapAsset}"]`);
    await expect(map).toHaveCount(1);
    await expect(map).toHaveAttribute('width', String(mapDimensions.width));
    await expect(map).toHaveAttribute('height', String(mapDimensions.height));
    await expect(article.locator('img[src*="christmas-maps-2026/duesseldorf-"]')).toHaveCount(0);
    const mapFigure = map.locator('xpath=ancestor::figure[1]');
    await expect(mapFigure.locator('figcaption')).toContainText(edition === 'ja' ? /AI生成.*概略/ : /AI.generated.*approximate/i);
    await expect(map.locator('xpath=ancestor::a[1]')).toHaveAttribute('href', mapAsset);

    const foodTable = article.locator('.cologne-food-grid:not(.cologne-local-food-grid)');
    await expect(foodTable).toHaveCount(1);
    await expect(foodTable.locator('.cologne-food-card')).toHaveCount(foods.length);
    for (const [index, [food, germanName]] of foods.entries()) {
      const row = foodTable.locator('.cologne-food-card').nth(index);
      await expect(row.locator('img')).toHaveAttribute('src', `/assets/images/events/cologne-food-${food}-ai-20261205.webp`);
      await expect(row.locator('h3[lang="de"]')).toHaveText(germanName);
    }
    await expect(article.locator('#cologne-food-note')).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : /Food illustrations:/);
    const foodSection = await foodTable.evaluate(table => {
      let block = table;
      while (block.parentElement && !block.parentElement.classList.contains('article-body')) block = block.parentElement;
      let heading = block.previousElementSibling;
      while (heading && heading.tagName !== 'H2') heading = heading.previousElementSibling;
      let text = '';
      for (let node = heading?.nextElementSibling; node && node.tagName !== 'H2'; node = node.nextElementSibling) text += node.textContent + '\n';
      return text;
    });
    for (const phrase of stallPhrases) {
      expect(foodSection).toContain(phrase);
      await expect(article.locator('p').filter({ hasText: phrase })).toHaveCount(1);
    }
    const phraseParagraph = article.locator('p').filter({ hasText: stallPhrases[0] });
    const phraseCard = phraseParagraph.locator('xpath=following-sibling::*[1]');
    await expect(phraseCard.locator('a')).toBeVisible();
    await expect(phraseCard.locator('a')).toHaveAttribute('href',
      `/germany/${edition}/learn-german/christmas-market-phrases/`);
    await expect(phraseCard.locator('xpath=following-sibling::h3[1]')).toHaveText(edition === 'ja' ? '1人分の予算' : 'Budget per person');

    // Load the lazy photographs and food illustrations before saving visual evidence.
    for (const image of await page.locator('.article-hero-image, .article-body img:not(.cologne-schedule img, [data-gallery-overflow] img)').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      expect(await image.evaluate(async node => { await node.decode(); return node.naturalWidth > 0 && node.naturalHeight > 0; })).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'header');
    await saveScreenshot(mapFigure, testInfo, edition, 'map');
    await saveScreenshot(foodTable, testInfo, edition, 'food');
    await scrollToTop(page);
    await saveScreenshot(page, testInfo, edition, 'full', { fullPage: true });
  });

  test(`Düsseldorf’s approved map enlarges in place with keyboard and focus restoration (${edition})`, async ({ page, context }, testInfo) => {
    test.setTimeout(60_000);
    await openGuide(page, edition);
    const mapLink = page.locator(`a.article-inline-image-zoom[href="${mapAsset}"]`);
    await expect(mapLink).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(mapLink).not.toHaveAttribute('target', '_blank');
    await mapLink.scrollIntoViewIfNeeded();
    const url = page.url();
    const tabs = context.pages().length;
    await mapLink.click();
    const dialog = page.locator('#jc-article-image-dialog');
    const enlarged = dialog.locator('img');
    await expect(dialog).toBeVisible();
    await expect(enlarged).toHaveAttribute('src', new URL(mapAsset, url).href);
    await expect.poll(() => enlarged.evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual(mapDimensions);
    await expect(enlarged).toBeVisible();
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
    expect(page.url()).toBe(url);
    expect(context.pages().length).toBe(tabs);
    const foodLink = page.locator('.cologne-food-grid:not(.cologne-local-food-grid) a.article-inline-image-zoom').first();
    const foodSrc = await foodLink.getAttribute('href');
    await foodLink.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('img')).toHaveAttribute('src', new URL(foodSrc, url).href);
    await expect(dialog.locator('img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(foodLink).toBeFocused();
    expect(page.url()).toBe(url);
    expect(context.pages().length).toBe(tabs);
    const hero = page.locator('.article-hero-image');
    await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(hero).toHaveAttribute('tabindex', '0');
    const heroSrc = await hero.getAttribute('src');
    await hero.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('img')).toHaveAttribute('src', new URL(heroSrc, url).href);
    await expect(dialog.locator('img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hero).toBeFocused();
    expect(page.url()).toBe(url);
    expect(context.pages().length).toBe(tabs);
  });
}
