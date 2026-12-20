import { test, expect } from '@playwright/test';

async function scrollToTop(page) {
  // Cookie-dialog focus restoration can leave an in-flight smooth scroll.
  // Measure the initial viewport only after an instant reset has reached zero.
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY), {
    message: 'The page must be at the top before opening-layout checks or screenshots',
  }).toBe(0);
}

for (const edition of ['ja', 'en']) {
  test(`Cologne Christmas guide is readable and its venue assets load (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const url = `/germany/${edition}/events/cologne-christmas-markets-2026-guide/`;
    await page.goto(url);
    await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
    const article = page.locator('.article-body');
    const header = page.locator('header.article-header');
    await expect(header).toHaveClass(/article-header--compact/);
    await expect(header).toHaveClass(/article-header--standard/);
    await expect(header.locator('.article-header-actions .article-ai-link')).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(header.getByRole('button', { name: /チェックリストに追加|Add to checklist/ })).toHaveCount(0);
    await expect(header.locator('.article-summary, .article-freshness, .article-ai-notice, time')).toHaveCount(0);
    await expect(header.locator('.article-meta > span:not(.article-chip)')).toHaveCount(0);
    await expect(header).not.toContainText(edition === 'ja'
      ? /(?:公開|最終更新|日程|地域|会場)[:：]/
      : /(?:Published|Updated|Dates?|Area|Venue):/i);
    const title = header.locator('h1');
    if (edition === 'ja') {
      await expect(title).toHaveText('ケルンのクリスマスマーケット完全ガイド');
      await expect(page).toHaveTitle('ケルンのクリスマスマーケット完全ガイド｜2026年の日程・会場マップ・回り方 | J-Connect Germany');
    } else {
      await expect(title).toHaveText('Cologne Christmas Markets: Complete Guide');
      await expect(page).toHaveTitle('Cologne Christmas Markets: Complete Guide to 2026 Dates, Maps and Walking Routes | J-Connect Germany');
      await expect(article.locator('td[data-label="Dates"]')).toHaveText([
        '16 Nov–23 Dec', '23 Nov–23 Dec', '23 Nov 2026–10 Jan 2027',
        '13 Nov–23 Dec 2026; 26 Dec 2026–3 Jan 2027', '16 Nov–23 Dec',
        '16 Nov–23 Dec', '13 Nov–23 Dec', '19 Nov–23 Dec', '16 Nov–23 Dec',
      ]);
      for (const price of ['€9.50', '€11.50', '€24']) {
        await expect(article.getByRole('cell', { name: price, exact: true })).toHaveCount(1);
      }
    }
    const headerTools = header.locator('.article-header-tools');
    await expect(headerTools.locator('.article-kicker')).toBeVisible();
    await expect(headerTools.locator('.article-edition')).toHaveText(edition === 'ja' ? '2026年12月版' : 'December 2026 edition');
    const aiLink = header.locator('.article-header-actions a.article-ai-link');
    await expect(aiLink).toHaveText(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
    await expect(aiLink).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /11月/ : /November/i })).toHaveCount(0);
    await expect(header.locator('.article-chip').filter({ hasText: edition === 'ja' ? /^2026年12月$/ : /^December 2026$/ })).toHaveCount(1);
    const actionsRow = header.locator('.article-header-actions[data-article-actions]');
    await expect(actionsRow.locator('.jcr-article-actions')).toHaveCount(1);
    await expect(actionsRow.locator('.jcr-article-actions button')).toHaveCount(1);
    await expect(actionsRow.locator('[data-share-trigger]')).toBeVisible();
    await expect(header.locator('[data-share-trigger]')).toHaveCount(1);
    for (const button of await actionsRow.locator('.jcr-article-actions button').all()) await expect(button).toBeVisible();
    await expect(actionsRow.getByRole('link', { name: /My J-Connect/ })).toBeVisible();
    await expect(actionsRow.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    const actionControls = actionsRow.locator('[data-share-trigger], .jcr-article-actions button, .jcr-article-actions a');
    await expect(actionControls).toHaveCount(3);
    if (page.viewportSize().width >= 768) {
      const overlaps = await actionsRow.evaluate(node => {
        const first = node.querySelector('[data-share-trigger]').getBoundingClientRect();
        return [...node.querySelectorAll('.jcr-article-actions button, .jcr-article-actions a')].map(control => {
          const box = control.getBoundingClientRect();
          return Math.min(first.bottom, box.bottom) - Math.max(first.top, box.top);
        });
      });
      for (const overlap of overlaps) expect(overlap, 'Share, save and My J-Connect should share a row').toBeGreaterThan(0);
    }
    await expect(page.locator('.cologne-visit-start')).toHaveCount(0);
    await scrollToTop(page);
    const openingLayout = await page.evaluate(() => {
      const siteHeader = document.querySelector('.site-header').getBoundingClientRect();
      const articleHeader = document.querySelector('.article-header').getBoundingClientRect();
      const tools = document.querySelector('.article-header-tools').getBoundingClientRect();
      const heading = document.querySelector('.article-header h1').getBoundingClientRect();
      const hero = document.querySelector('.article-hero-image').getBoundingClientRect();
      return {
        scrollY: window.scrollY,
        leadingGap: articleHeader.top - siteHeader.bottom,
        heroGap: hero.top - articleHeader.bottom,
        titleBeforeTools: heading.bottom <= tools.top + 1,
        visibleHero: Math.min(hero.bottom, innerHeight) - Math.max(hero.top, siteHeader.bottom),
      };
    });
    expect(openingLayout.scrollY).toBe(0);
    expect(openingLayout.titleBeforeTools).toBe(true);
    expect(openingLayout.leadingGap).toBeGreaterThanOrEqual(-1);
    expect(openingLayout.leadingGap).toBeLessThanOrEqual(48);
    expect(openingLayout.heroGap).toBeGreaterThanOrEqual(-1);
    expect(openingLayout.heroGap).toBeLessThanOrEqual(48);
    expect(openingLayout.visibleHero, 'The compact opening should show a useful portion of the hero in the first viewport').toBeGreaterThanOrEqual(96);
    for (const asset of ['common.js', 'social-share.js']) {
      const script = page.locator(`script[src^="/assets/js/${asset}?"]`);
      await expect(script).toHaveCount(1);
      expect(new URL(await script.getAttribute('src'), page.url()).searchParams.get('v')).toBe(asset === 'common.js' ? '20261208-standard-header' : '20261206-compact');
    }
    const articleSchema = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes =>
      nodes.flatMap(node => {
        const value = JSON.parse(node.textContent);
        return Array.isArray(value) ? value : value['@graph'] || [value];
      }).find(value => value['@type'] === 'Article'));
    expect(articleSchema.headline).toBe(await title.innerText());
    expect(articleSchema.datePublished).toBe('2026-10-30');
    expect(articleSchema.dateModified).toBe(await page.locator('meta[property="article:modified_time"]').getAttribute('content'));
    expect(articleSchema.description).toBeTruthy();
    expect(articleSchema.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', '/assets/img/events/cologne-christmas-markets-real-20261205.webp');
    await expect(page.locator('.article-hero-media .article-photo-credit')).toContainText('Dieter Jacobi');
    const socialDimensions = await page.evaluate(async () => {
      const source = document.querySelector('meta[property="og:image"]').content;
      const image = new Image();
      image.src = new URL(source).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    });
    expect(socialDimensions).toEqual({ width: 1200, height: 630 });
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    await expect(article).toContainText('2027');
    await expect(article).toContainText('Heumarkt');
    const schedule = article.locator('table').first();
    await expect(schedule.locator('tbody tr')).toHaveCount(9);
    await expect(schedule.locator('tbody tr').nth(2)).toContainText('11:00–21:00');
    await expect(schedule.locator('tbody tr').nth(3)).toContainText(/12\/31|31 Dec/);
    await expect(article.locator('h2').filter({ hasText: /会場比較：雰囲気|12月24日以降・年末年始|Compare the markets: atmosphere|Markets open after Christmas and into the New Year/ })).toHaveCount(0);
    await expect(article.locator('[data-learn-de]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${url}`);
    const venues = ['dom', 'alter-markt', 'heumarkt', 'harbour', 'engel', 'nikolausdorf', 'stadtgarten', 'mediapark', 'heavenue'];
    const venueNames = edition === 'ja'
      ? ['ケルン大聖堂前', 'アルター・マルクト', 'ホイマルクト', 'チョコレート博物館前', '天使の市場', 'ニコラウス村', 'シュタットガルテン', 'メディアパーク', 'HEAVENUE']
      : [/Cathedral/i, /Alter Markt/i, /Heumarkt/i, /Chocolate Museum/i, /Angels?[’']? Market/i, /Nicholas|Nikolausdorf/i, /Stadtgarten/i, /MediaPark/i, /HEAVENUE/i];
    const numberedHeadings = article.locator('h3.venue-heading');
    const germanVenueNames = ['Kölner Dom', 'Alter Markt', 'Heumarkt', 'Schokoladenmuseum', 'Markt der Engel', 'Nikolausdorf', 'Stadtgarten', 'MediaPark', 'HEAVENUE'];
    const venueMapQueries = ['Roncalliplatz Köln', 'Alter Markt Köln', 'Heumarkt Köln', 'Schokoladenmuseum Köln', 'Neumarkt Köln', 'Rudolfplatz Köln', 'Stadtgarten Köln', 'MediaPark Köln', 'Friesenplatz Köln'];
    await expect(numberedHeadings).toHaveCount(9);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑨]/ })).toHaveCount(9);
    await numberedHeadings.first().scrollIntoViewIfNeeded();
    await expect(article.locator('[data-article-gallery]')).toHaveCount(9);
    for (const [index, venue] of venues.entries()) {
      const heading = numberedHeadings.nth(index);
      await expect(heading).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(heading).toContainText(venueNames[index]);
      expect(await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return Number.parseFloat(style.borderLeftWidth) >= 3
          && style.borderLeftStyle !== 'none'
          && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }), 'Venue headings should have a visible accent and background').toBe(true);
      const gallery = heading.locator('xpath=following-sibling::*[1]');
      await expect(gallery).toHaveAttribute('data-article-gallery', String(index));
      await gallery.scrollIntoViewIfNeeded();
      await expect(gallery).toHaveClass(/is-gallery-ready/);
      const figure = gallery.locator(':scope > figure');
      await expect(figure).toHaveClass(/article-inline-figure/);
      expect(await gallery.locator('.cologne-gallery-previews figure').count()).toBeGreaterThanOrEqual(2);
      await expect(figure.locator('img')).toHaveAttribute('src', `/assets/images/events/cologne-${venue}-real-20261205.webp`);
      // Credits belong to the photo they license and stay visible in both editions.
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
    }
    const mappedHeadings = article.locator('h3.article-heading-with-map');
    await expect(mappedHeadings).toHaveCount(germanVenueNames.length);
    await expect(mappedHeadings.locator('a.article-heading-map')).toHaveCount(venueMapQueries.length);
    for (const [index, germanName] of germanVenueNames.entries()) {
      const heading = mappedHeadings.nth(index);
      await expect(heading).toHaveJSProperty('tagName', 'H3');
      const label = heading.locator('.article-heading-label');
      await expect(label).toHaveCount(1);
      await expect(label).toContainText(germanName);
      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(mapLink).toBeVisible();
      await expect(mapLink).toHaveAttribute('aria-describedby', await label.getAttribute('id'));
      const mapIcon = mapLink.locator('img');
      await expect(mapIcon).toHaveCount(1);
      await expect(mapIcon).toBeVisible();
      await expect(mapIcon).toHaveAttribute('src', '/assets/icons/google-maps-pin.png');
      await expect(mapIcon).toHaveAttribute('alt', '');
      await expect(mapIcon).toHaveAttribute('aria-hidden', 'true');
      const destination = new URL(await mapLink.getAttribute('href'));
      expect(destination.origin).toBe('https://www.google.com');
      expect(destination.pathname).toBe('/maps/search/');
      expect(destination.searchParams.get('api')).toBe('1');
      expect(destination.searchParams.get('query')).toBe(venueMapQueries[index]);
      expect(await heading.evaluate(node => {
        const text = node.querySelector('.article-heading-label').getBoundingClientRect();
        const link = node.querySelector('.article-heading-map').getBoundingClientRect();
        const heading = node.getBoundingClientRect();
        const padding = Number.parseFloat(getComputedStyle(node).paddingRight);
        return link.width >= 44 && link.height >= 44
          && link.left >= text.right
          && Math.abs(heading.right - padding - link.right) <= 2
          && Math.min(text.bottom, link.bottom) > Math.max(text.top, link.top);
      }), 'Map control should remain on the right of the heading without overlap').toBe(true);
    }
    const timetableLabels = await article.locator('table').first().locator('tbody tr td:first-child').allTextContents();
    expect(timetableLabels.slice(0, 8).map(label => label.trim()[0])).toEqual(['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧']);
    expect(timetableLabels[8]).toContain('⑨ HEAVENUE');
    await expect(article.locator('[id="地図外の追加スポット-heavenue"]')).toHaveCount(1);
    const comparison = article.locator('table.cologne-venue-table');
    await expect(comparison.locator('tbody tr')).toHaveCount(9);
    await expect(comparison.locator('a[href*="google.com/maps/search/"]')).toHaveCount(9);
    await expect(comparison.locator('a[href*="google.com/maps/dir/"]')).toHaveCount(0);
    await expect(comparison.locator('.cologne-venue-score')).toHaveCount(45);
    for (const [level, symbol, color] of [
      [3, '◎', 'rgb(8, 115, 79)'], [2, '○', 'rgb(32, 90, 160)'], [1, '△', 'rgb(176, 43, 55)']
    ]) {
      const score = comparison.locator(`.cologne-venue-score[data-score="${level}"]`).first();
      await expect(score).toHaveText(symbol);
      await expect(score).toHaveCSS('color', color);
      await expect(score).toHaveCSS('font-weight', '900');
    }
    await expect(comparison.locator('thead th')).toHaveText(edition === 'ja'
      ? ['行き先', '見どころ', '写真', '遊び', '食事', 'お土産', '子連れ', '地図']
      : ['Destination', 'Highlights', 'Photos', 'Things to do', 'Food', 'Gifts', 'Families', 'Map']);
    await expect(comparison.locator('tbody tr > td:last-child.cologne-table-map-cell')).toHaveCount(9);
    await expect(comparison.locator('tbody tr').first().locator('td').nth(1)).toHaveText(
      edition === 'ja' ? '大聖堂と光の天幕の夜景' : 'Cathedral and canopy of lights');
    await expect(comparison.locator('.cologne-table-map-cell img')).toHaveCount(9);
    for (const [index, query] of venueMapQueries.entries()) {
      for (const mapLink of [comparison, schedule].map(table => table.locator('tbody .cologne-table-map-cell a').nth(index))) {
        expect(new URL(await mapLink.getAttribute('href')).searchParams.get('query')).toBe(query);
        expect(await mapLink.getAttribute('aria-describedby')).toBeTruthy();
      }
    }
    const directionLabels = comparison.locator('tbody tr td:first-child');
    for (let index = 0; index < venues.length; index += 1) {
      await expect(article.locator('table').first().locator('tbody tr td:first-child').nth(index)).toContainText(venueNames[index]);
      await expect(directionLabels.nth(index)).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(directionLabels.nth(index)).toContainText(venueNames[index]);
    }
    const foodGrid = article.locator('.cologne-food-grid:not(.cologne-local-food-grid)');
    await expect(foodGrid).toHaveCount(1);
    const foodNote = article.locator('#cologne-food-note');
    await expect(foodNote).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    const foods = [
      ['gluehwein', 'Glühwein', '20261205'],
      ['kinderpunsch', 'Kinderpunsch', '20261205'],
      ['bratwurst', 'Bratwurst', '20261205'],
      ['reibekuchen', 'Reibekuchen', '20261205'],
      ['flammlachs-broetchen', 'Flammlachs-Brötchen', '20261205'],
      ['gebrannte-mandeln', 'Gebrannte Mandeln', '20261205'],
      ['kartoffeltwister', 'Kartoffeltwister', '20261214'],
      ['raclette', 'Raclette', '20261214'],
      ['maronen', 'Heiße Maronen', '20261214'],
    ];
    const foodCards = foodGrid.locator('.cologne-food-card');
    await expect(foodCards).toHaveCount(foods.length);
    for (const [index, [slug, name, date]] of foods.entries()) {
      const card = foodCards.nth(index);
      const photo = card.locator('img');
      await expect(photo).toHaveAttribute('src', `/assets/images/events/cologne-food-${slug}-ai-${date}.webp`);
      await expect(card.locator('h3')).toHaveText(name);
      await expect(card.locator('p')).toHaveCount(2);
      if (date === '20261214') {
        await photo.scrollIntoViewIfNeeded();
        await expect.poll(() => photo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      }
    }
    await expect(foodGrid).not.toContainText(/€|\bEUR\b|ユーロ|価格|\bprice\b|\bAI\b/i);
    const localGrid = article.locator('.cologne-local-food-grid');
    const localCards = localGrid.locator('.cologne-food-card');
    const localFoods = ['cathedral-waffle', 'chocolate-bratwurst', 'market-mugs'];
    await expect(localCards).toHaveCount(localFoods.length);
    for (const [index, food] of localFoods.entries()) {
      const card = localCards.nth(index);
      const photo = card.locator('img');
      await expect(photo).toHaveAttribute('src', `/assets/images/events/cologne-local-${food}-ai-20261213.webp`);
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(card.locator('a[href^="https://"]')).toHaveAttribute('href', /^https:\/\//);
    }
    await expect(article.locator('#cologne-local-food-note')).toHaveText(edition === 'ja'
      ? '掲載画像はAI生成イメージです。' : 'The images are AI-generated illustrations.');
    await expect(article.locator('img[src*="cologne-guide-reibekuchen-photo"]')).toHaveCount(0);
    const foodSectionText = await foodGrid.evaluate(grid => {
      let heading = grid.previousElementSibling;
      while (heading && heading.tagName !== 'H2') heading = heading.previousElementSibling;
      let text = '';
      for (let node = heading?.nextElementSibling; node && node.tagName !== 'H2'; node = node.nextElementSibling) text += node.textContent + '\n';
      return text;
    });
    const localFirst = edition === 'ja' ? 'ケルンならではの3品' : 'Three Cologne market specialities';
    expect(foodSectionText).toContain(localFirst);
    expect(foodSectionText.indexOf(localFirst)).toBeLessThan(foodSectionText.indexOf('Glühwein'));
    expect((foodSectionText.match(/\bAI\b/g) || []).length).toBe(2);
    const faq = article.locator('.cologne-faq');
    await expect(faq.locator('h3')).toHaveCount(10);
    await expect(faq.locator('p')).toHaveCount(10);
    expect(await faq.locator('h3').first().evaluate(h3 => getComputedStyle(h3, '::before').color)).toBe('rgb(21, 78, 124)');
    expect(await faq.locator('p').first().evaluate(p => getComputedStyle(p, '::before').color)).toBe('rgb(33, 99, 70)');
    const afterRelated = page.locator('#reader-related-articles').locator('xpath=following-sibling::*[1]');
    await expect(afterRelated).toHaveClass(/cologne-sources/);
    const sources = afterRelated.locator('.cologne-source-grid');
    const notice = edition === 'ja'
      ? '開催日・会場・プログラムは年により異なるため、参加前に主催者や自治体、交通機関などの公式情報を確認してください。'
      : 'Dates, venues and programmes can change from year to year. Before you set out, check the latest information from the organiser, local authority or transport operator.';
    await expect(page.getByText(notice, { exact: true })).toHaveCount(1);
    await expect(page.locator('.cologne-sources .cologne-source-notice')).toHaveText(notice);
    await expect(sources.getByRole('heading', { level: 3 })).toHaveCount(3);
    const sourceLinks = await sources.locator('a').evaluateAll(nodes => nodes.map(link => link.href));
    expect(new Set(sourceLinks).size).toBe(sourceLinks.length);
    expect(sourceLinks.length).toBeGreaterThanOrEqual(17);
    const orderHeading = article.getByRole('heading', { name: edition === 'ja'
      ? '屋台での注文・支払い' : 'Ordering and paying at stalls', level: 3 });
    const budgetHeading = article.getByRole('heading', { name: edition === 'ja'
      ? '予算の目安' : 'Budget guide', level: 3 });
    const deposit = orderHeading.locator('xpath=following-sibling::*[1]');
    await expect(deposit).toContainText('Pfand');
    const phrases = orderHeading.locator('xpath=following-sibling::ul[1]/li');
    const stallPhrases = ['Einen Glühwein, bitte.', 'Kann ich mit Karte zahlen?', 'Wie hoch ist das Pfand pro Tasse?', 'Wo ist die Toilette?'];
    await expect(phrases.locator('code[lang="de"]')).toHaveText(stallPhrases);
    await expect(phrases.first().locator('xpath=..')).toHaveCSS('list-style-type', 'disc');
    const clips = phrases.getByRole('button', { name: edition === 'ja' ? '発音を聞く' : 'Play pronunciation' });
    await expect(clips).toHaveCount(stallPhrases.length);
    const expectedClips = [
      'c1c6167c49ee9550c110e209f96d41bb',
      '5939fe3a1a2429542062388319cbb618',
      '1be22b09dc2a496312c94a88bc25bebb',
      'baf64737e32d626643635bbbe24a9824'
    ];
    for (const [index, clip] of expectedClips.entries()) {
      await expect(clips.nth(index)).toBeVisible();
      await expect(clips.nth(index)).toHaveAccessibleDescription(stallPhrases[index]);
      await expect(clips.nth(index)).toHaveAttribute('data-cologne-audio', clip);
    }
    for (const phrase of stallPhrases) expect(foodSectionText).toContain(phrase);
    await expect(article).not.toContainText(edition === 'ja' ? '屋台が1時間長く営業します' : 'stalls normally stay open one hour longer');
    await expect(article).not.toContainText(edition === 'ja' ? '調理油を屋台で確認を' : 'ask about ingredients and cooking oil');
    expect(foodSectionText).toContain(edition === 'ja' ? '港マーケットではチュロス' : 'The Harbour Market also lists churros');
    const relatedGuide = article.locator(`figure.reader-inline-card > a[href="/germany/${edition}/events/columns/christmas-market-food-guide/"]`);
    const practiceGuide = article.locator(`figure.reader-inline-card > a[href="/germany/${edition}/learn-german/christmas-market-phrases/"]`);
    await expect(relatedGuide).toContainText(edition === 'ja' ? '屋台グルメ図鑑' : 'German Christmas market food guide');
    await expect(practiceGuide).toContainText(edition === 'ja' ? 'クリスマスマーケットで使えるドイツ語' : 'German for Christmas markets');
    for (const link of [relatedGuide, practiceGuide]) {
      await expect(link.locator('img')).toHaveCount(1);
      await expect(link.locator('xpath=..').locator('figcaption .article-photo-credit a')).toHaveCount(2);
      expect((await page.request.get(await link.getAttribute('href'))).ok()).toBe(true);
    }
    const cardOrder = await article.evaluate(node => [...node.children].filter(element =>
      element.matches('.reader-inline-card') || element.id === '屋台での注文-支払い' || element.id === '予算の目安')
      .map(element => element.querySelector('a')?.pathname || element.id));
    expect(cardOrder).toEqual([
      `/germany/${edition}/events/columns/christmas-market-food-guide/`,
      '屋台での注文-支払い',
      `/germany/${edition}/learn-german/christmas-market-phrases/`,
      '予算の目安'
    ]);
    const budgetTable = budgetHeading.locator('xpath=following-sibling::*[1]');
    await expect(budgetTable.locator('table tbody tr')).toHaveCount(3);
    await expect(budgetTable.locator('xpath=following-sibling::*[1]')).toHaveText(edition === 'ja'
      ? '電車・車・駐車場でのアクセス'
      : 'Getting there by train or car');
    const descriptions = article.locator('h3.venue-heading');
    const skating = article.locator('h4[id="屋外スケートの時間-料金"]');
    await expect(skating.locator('xpath=preceding-sibling::h3[1]')).toHaveAttribute('id', await descriptions.nth(2).getAttribute('id'));
    await expect(skating.locator('xpath=following-sibling::*[2]').locator('table tbody tr')).toHaveCount(5);
    for (const activity of ['ferris-wheel', 'chocolate-museum']) {
      const photo = article.locator(`img[src="/assets/images/events/cologne-${activity}-real-20261205.webp"]`);
      await expect(photo).toHaveCount(1);
      const figure = photo.locator('xpath=ancestor::figure[1]');
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
      await expect(figure.locator('xpath=preceding-sibling::*[1]')).toHaveJSProperty('tagName', 'H4');
      await expect(figure.locator('xpath=preceding-sibling::h3[1]')).toHaveAttribute('id', await descriptions.nth(3).getAttribute('id'));
    }
    await expect(article.locator('h2[id="スケートリンク-観覧車-体験"]')).toHaveCount(0);
    await expect(article.locator('span[id="スケートリンク-観覧車-体験"]')).toHaveCount(1);
    await expect(article.locator('img[src*="trankgasse-photo"]')).toHaveCount(0);
    const access = article.locator('.cologne-access');
    await expect(access.getByRole('heading', { level: 3 })).toHaveCount(3);
    await expect(access.locator('a[href="#中央駅から大聖堂前へ"]')).toBeVisible();
    await expect(article.locator('.cologne-route ol > li')).toHaveCount(6);
    await expect(article.locator('.cologne-route ol > li').last()).toContainText(edition === 'ja' ? 'ロンカリ広場' : 'Roncalliplatz');
    // Load and decode the illustrated map, map icons and lazy food/activity images.
    const images = page.locator('.article-hero-image, .article-body img:visible');
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      expect(await image.evaluate(async node => { await node.decode(); return node.naturalWidth > 0 && node.naturalHeight > 0; })).toBe(true);
    }
    const mapAsset = '/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp';
    const map = article.locator(`img[src="${mapAsset}"]`);
    await expect(map).toHaveCount(1);
    // With a width-descriptor srcset, naturalWidth is density-corrected to
    // the selected layout slot. Decode the actual original separately without srcset.
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    const originalDimensions = await map.evaluate(async node => {
      const original = new Image();
      original.src = node.src;
      await original.decode();
      return { width: original.naturalWidth, height: original.naturalHeight };
    });
    expect(originalDimensions).toEqual({ width: 1440, height: 960 });
    await expect(map.locator('xpath=ancestor::a[1]')).toHaveAttribute('href', mapAsset);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await scrollToTop(page);
    await page.screenshot({ path: testInfo.outputPath(`cologne-${edition}-${testInfo.project.name}.png`), scale: 'css' });
  });
}

for (const edition of ['ja', 'en']) {
  test(`Cologne map toggles and video loads near the viewport (${edition})`, async ({ page }) => {
    await page.route(/www\.google\.com\/maps\/d\/embed|youtube-nocookie\.com/, route => route.fulfill({ contentType: 'text/html', body: '<title>External media fixture</title>' }));
    await page.goto(`/germany/${edition}/events/cologne-christmas-markets-2026-guide/`);
    await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
    const schedule = page.locator('[data-cologne-schedule]');
    const tableTab = schedule.getByRole('tab', { name: edition === 'ja' ? '表' : 'Table', exact: true });
    const timelineTab = schedule.getByRole('tab', { name: edition === 'ja' ? 'タイムライン' : 'Timeline', exact: true });
    const timeline = schedule.locator('.cologne-timeline');
    await expect(schedule.getByRole('tab').first()).toHaveAttribute('id', 'cologne-schedule-timeline-tab');
    await expect(timelineTab).toHaveAttribute('aria-selected', 'true');
    await expect(schedule.locator('#cologne-schedule-table')).toBeHidden();
    await expect(timeline).toBeVisible();
    await expect(timeline.locator('tbody tr')).toHaveCount(9);
    await expect(timeline.locator('tbody a.article-heading-map')).toHaveCount(9);
    await expect(timeline.locator('tbody tr').nth(2).locator('.cologne-timeline-bar time').first()).toHaveAttribute('datetime', '2026-11-23');
    await expect(timeline.locator('tbody tr').nth(3).locator('.cologne-timeline-bar time').first()).toHaveAttribute('datetime', '2026-11-13');
    await expect(timeline.locator('.cologne-timeline-bar--late time')).toHaveText(['12/26', '1/10', '12/26', '1/3']);
    await expect(timeline.locator('.cologne-timeline-november-label')).toHaveText(edition === 'ja' ? '11/22' : '22 Nov');
    await expect(timeline.locator('.cologne-timeline-holiday-label:not(.cologne-timeline-november-label)')).toBeVisible();
    const markerRows = async type => timeline.locator(`tbody tr:has(.cologne-timeline-marker--${type}) th`)
      .evaluateAll(rows => rows.map(row => row.textContent.trim()[0]));
    expect(await markerRows('closed')).toEqual(['①', '⑤', '⑥', '⑨']);
    expect(await markerRows('opening')).toEqual(['④', '⑦', '⑧']);
    await expect(schedule.locator('.cologne-timeline-exceptions')).toContainText('18:00');
    await expect(schedule.locator('#cologne-schedule-table tbody tr').nth(7)).toContainText('18:00–21:00');
    if (page.viewportSize().width < 640) {
      expect(await schedule.locator('.cologne-timeline-scroll').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
    }
    await timelineTab.press('End');
    await expect(timeline).toBeHidden();
    await expect(tableTab).toBeFocused();
    await tableTab.press('Home');
    await expect(timelineTab).toBeFocused();
    await expect(timeline).toBeVisible();

    const map = page.locator('[data-cologne-map]');
    const mapFrame = map.locator('iframe');
    const illustrated = map.locator('#cologne-map-illustration');
    const illustrationMode = map.getByRole('tab', { name: edition === 'ja' ? 'イラストマップ' : 'Illustrated map', exact: true });
    const googleMode = map.getByRole('tab', { name: edition === 'ja' ? 'Google マップ' : 'Google Maps', exact: true });
    const video = page.locator('[data-cologne-video]');
    const videoFrame = video.locator('iframe');
    await expect(mapFrame).toHaveCount(0);
    await expect(videoFrame).toHaveCount(0);
    await expect(illustrated).toBeVisible();
    await expect(illustrationMode).toHaveAttribute('aria-selected', 'true');
    await expect(googleMode).toHaveAttribute('tabindex', '-1');
    await expect(map.getByRole('combobox')).toHaveCount(0);
    const legend = map.locator('.cologne-map-legend');
    await expect(legend).toHaveCount(0);
    for (const tab of [illustrationMode, googleMode]) {
      await expect(tab).toHaveCSS('white-space', 'nowrap');
      const box = await tab.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(32);
      expect(box.height).toBeLessThanOrEqual(40);
    }

    const mapImage = illustrated.locator('a.article-inline-image-zoom');
    const label = edition === 'ja' ? 'ヘブニュー' : 'HEAVENUE';
    await expect(mapImage.locator('.cologne-pin-plaque strong')).toHaveText(label);
    await expect(mapImage.locator('.cologne-pin-original'))[edition === 'ja' ? 'toBeVisible' : 'toBeHidden']();
    await mapImage.click();
    const lightbox = page.locator('#jc-article-image-dialog');
    await expect(lightbox.locator('.cologne-lightbox-overlay .cologne-pin-plaque strong')).toHaveText(label);
    await page.keyboard.press('Escape');
    await expect(lightbox).toBeHidden();
    await illustrationMode.press('ArrowRight');
    await expect(googleMode).toBeFocused();
    await expect(googleMode).toHaveAttribute('aria-selected', 'true');
    await expect(illustrated).toBeHidden();
    const embeddedMap = new URL(await mapFrame.getAttribute('src'));
    expect(embeddedMap.origin + embeddedMap.pathname).toBe('https://www.google.com/maps/d/embed');
    expect(embeddedMap.searchParams.get('hl')).toBe(edition);
    const openMap = new URL(await map.locator('[data-map-external]').getAttribute('href'));
    expect(openMap.origin + openMap.pathname).toBe('https://www.google.com/maps/d/viewer');
    expect(openMap.searchParams.get('mid')).toBe(embeddedMap.searchParams.get('mid'));

    await googleMode.press('Home');
    await expect(illustrationMode).toHaveAttribute('aria-selected', 'true');
    await expect(illustrated).toBeVisible();
    await googleMode.click();
    await expect(mapFrame).toHaveCount(1);
    await expect(mapFrame).toHaveAttribute('src', embeddedMap.href);
    await expect(video.getByRole('button')).toHaveCount(0);
    await expect(video.getByRole('link')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=o-nFPWNyncc');
    await video.scrollIntoViewIfNeeded();
    await expect(video.locator('figcaption')).toContainText('The Lovers Passport');
    await expect(videoFrame).toBeVisible();
    expect(new URL(await videoFrame.getAttribute('src')).searchParams.get('autoplay')).toBeNull();
    await expect(videoFrame).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\//);
  });
}
