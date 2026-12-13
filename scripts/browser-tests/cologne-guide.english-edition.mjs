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
      await expect(title).toHaveText('ケルンのクリスマスマーケット2026');
      await expect(page).toHaveTitle('ケルンのクリスマスマーケット2026｜日程・会場マップ・回り方 | J-Connect Germany');
    } else {
      await expect(title).toHaveText('Cologne Christmas Markets 2026');
      await expect(page).toHaveTitle('Cologne Christmas Markets 2026: dates, map and walking routes | J-Connect Germany');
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
    const venues = ['dom', 'alter-markt', 'heumarkt', 'harbour', 'engel', 'nikolausdorf', 'stadtgarten', 'mediapark'];
    const venueNames = edition === 'ja'
      ? ['ケルン大聖堂前', 'アルター・マルクト', 'ホイマルクト', 'チョコレート博物館前', '天使の市場', 'ニコラウス村', 'シュタットガルテン', 'メディアパーク']
      : [/Cathedral/i, /Alter Markt/i, /Heumarkt/i, /Chocolate Museum/i, /Angels?[’']? Market/i, /Nicholas|Nikolausdorf/i, /Stadtgarten/i, /MediaPark/i];
    const numberedHeadings = article.locator('h3.venue-heading');
    const germanVenueNames = ['Kölner Dom', 'Alter Markt', 'Heumarkt', 'Schokoladenmuseum', 'Markt der Engel', 'Nikolausdorf', 'Stadtgarten', 'MediaPark'];
    const venueMapQueries = ['Roncalliplatz Köln', 'Alter Markt Köln', 'Heumarkt Köln', 'Schokoladenmuseum Köln', 'Neumarkt Köln', 'Rudolfplatz Köln', 'Stadtgarten Köln', 'MediaPark Köln'];
    await expect(numberedHeadings).toHaveCount(8);
    await expect(article.locator('h3').filter({ hasText: /^[①-⑧]/ })).toHaveCount(8);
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
      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveAttribute('src', `/assets/images/events/cologne-${venue}-real-20261205.webp`);
      // Credits belong to the photo they license and stay visible in both editions.
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
    }
    // Include HEAVENUE and all three activity headings, as well as venues ①–⑧.
    const mappedHeadings = article.locator('h2.article-heading-with-map, h3.article-heading-with-map');
    const germanHeadingNames = [...germanVenueNames, 'HEAVENUE', 'Heumarkt', 'Schokoladenmuseum', 'Schokoladenmuseum'];
    const headingMapQueries = [...venueMapQueries, 'Friesenplatz Köln', 'Heumarkt Köln', 'Schokoladenmuseum Köln', 'Schokoladenmuseum Köln'];
    await expect(mappedHeadings).toHaveCount(12);
    await expect(article.locator('a.article-heading-map')).toHaveCount(12);
    for (const [index, germanName] of germanHeadingNames.entries()) {
      const heading = mappedHeadings.nth(index);
      await expect(heading).toHaveJSProperty('tagName', index === 8 ? 'H2' : 'H3');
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
      expect(destination.searchParams.get('query')).toBe(headingMapQueries[index]);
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
    await expect(comparison.locator('.cologne-venue-score')).toHaveCount(27);
    await expect(comparison.locator('.cologne-venue-score[aria-label="3/3"]').first()).toHaveText('●●●');
    const directionLabels = comparison.locator('tbody tr td:first-child');
    for (let index = 0; index < venues.length; index += 1) {
      await expect(article.locator('table').first().locator('tbody tr td:first-child').nth(index)).toContainText(venueNames[index]);
      await expect(directionLabels.nth(index)).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(directionLabels.nth(index)).toContainText(venueNames[index]);
    }
    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
    const foodNote = foodTable.locator('caption.article-illustrated-table-note');
    await expect(foodNote).toHaveText(edition === 'ja' ? '料理イラスト：AI生成。' : 'Food illustrations: AI-generated.');
    await expect(foodNote).toHaveCSS('caption-side', 'bottom');
    await expect(foodTable.locator('thead th')).toHaveCount(4);
    if (edition === 'ja') await expect(foodTable.locator('thead th')).toHaveText(['イラスト', 'ドイツ語名', '日本語名', 'ひとこと']);
    const foods = ['gluehwein', 'kinderpunsch', 'bratwurst', 'reibekuchen', 'flammlachs-broetchen', 'gebrannte-mandeln'];
    const germanFoodNames = ['Glühwein', 'Kinderpunsch', 'Bratwurst', 'Reibekuchen', 'Flammlachs-Brötchen', 'Gebrannte Mandeln'];
    const foodRows = foodTable.locator('tbody tr');
    await expect(foodRows).toHaveCount(6);
    for (const [index, food] of foods.entries()) {
      const cells = foodRows.nth(index).locator('td');
      await expect(cells).toHaveCount(4);
      await expect(cells.nth(0).locator('img')).toHaveAttribute('src', `/assets/images/events/cologne-food-${food}-ai-20261205.webp`);
      await expect(cells.nth(1)).toHaveText(germanFoodNames[index]);
      await expect(cells.nth(2)).not.toBeEmpty();
      await expect(cells.nth(3)).not.toBeEmpty();
    }
    await expect(foodTable.locator('tbody')).not.toContainText(/€|\bEUR\b|ユーロ|価格|\bprice\b|\bAI\b/i);
    expect(await foodTable.evaluate(table => {
      const note = table.querySelector('caption').getBoundingClientRect();
      const rows = [...table.querySelectorAll('tbody tr')];
      return note.top >= rows.at(-1).getBoundingClientRect().bottom - 1;
    }), 'The food illustration disclosure should appear below all six food rows').toBe(true);
    const foodSectionText = await foodTable.evaluate(table => {
      let block = table;
      while (block.parentElement && !block.parentElement.classList.contains('article-body')) block = block.parentElement;
      let heading = block.previousElementSibling;
      while (heading && heading.tagName !== 'H2') heading = heading.previousElementSibling;
      let text = '';
      for (let node = heading?.nextElementSibling; node && node.tagName !== 'H2'; node = node.nextElementSibling) text += node.textContent + '\n';
      return text;
    });
    const localFirst = edition === 'ja' ? 'ケルンならではの3品' : 'Three Cologne market specialities';
    expect(foodSectionText).toContain(localFirst);
    expect(foodSectionText.indexOf(localFirst)).toBeLessThan(foodSectionText.indexOf('Glühwein'));
    expect((foodSectionText.match(/\bAI\b/g) || []).length, 'Disclose AI food illustrations once for the food section').toBe(1);
    const stallPhrases = ['Kann ich mit Karte zahlen?', 'Wie viel Pfand kostet der Becher?', 'Wo ist die Toilette?'];
    for (const phrase of stallPhrases) {
      expect(foodSectionText).toContain(phrase);
      await expect(article.locator('p').filter({ hasText: phrase })).toHaveCount(1);
    }
    const phraseParagraph = article.locator('p').filter({ hasText: stallPhrases[0] });
    const practiceParagraph = phraseParagraph.locator('xpath=following-sibling::*[1]');
    await expect(practiceParagraph).toHaveJSProperty('tagName', 'P');
    await expect(practiceParagraph.getByRole('link', {
      name: edition === 'ja' ? 'クリスマスマーケットで使えるドイツ語' : 'German for Christmas markets',
      exact: true
    })).toHaveAttribute('href', `/germany/${edition}/learn-german/christmas-market-phrases/`);
    await expect(practiceParagraph).toContainText(edition === 'ja' ? '音声付きの実践会話' : 'practice dialogues');
    await expect(practiceParagraph.locator('xpath=following-sibling::*[1]')).toHaveText(edition === 'ja'
      ? 'スケートリンク・観覧車・体験'
      : 'Ice skating, Ferris wheel and experiences');
    for (const activity of ['skating', 'ferris-wheel', 'chocolate-museum']) {
      const activityImage = article.locator(`img[src="/assets/images/events/cologne-${activity}-real-20261205.webp"]`);
      await expect(activityImage).toHaveCount(1);
      const figure = activityImage.locator('xpath=ancestor::figure[1]');
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
      await expect(figure.locator('xpath=preceding-sibling::*[1]')).toHaveJSProperty('tagName', 'H3');
      await expect(figure.locator('xpath=preceding-sibling::*[1]')).not.toHaveText(/^[①-⑧]/);
    }
    // Load and decode every article image, including map icons and lazy food/activity images,
    // so the full-page screenshots can be reviewed without unloaded placeholders.
    const images = page.locator('.article-hero-image, .article-body img');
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
    const relatedGuide = article.locator(`a[href="/germany/${edition}/events/columns/christmas-market-food-guide/"]`);
    await expect(relatedGuide).toBeVisible();
    expect((await page.request.get(`/germany/${edition}/events/columns/christmas-market-food-guide/`)).ok()).toBe(true);
    await scrollToTop(page);
    await page.screenshot({ path: testInfo.outputPath(`cologne-${edition}-${testInfo.project.name}.png`), fullPage: true });
  });
}

for (const edition of ['ja', 'en']) {
  test(`Cologne map toggles and video loads near the viewport (${edition})`, async ({ page }) => {
    await page.route(/www\.google\.com\/maps\/d\/embed|youtube-nocookie\.com/, route => route.fulfill({ contentType: 'text/html', body: '<title>External media fixture</title>' }));
    await page.goto(`/germany/${edition}/events/cologne-christmas-markets-2026-guide/`);
    await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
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
    await expect(video.getByRole('link')).toHaveCount(0);
    await video.scrollIntoViewIfNeeded();
    await expect(video.locator('figcaption')).toContainText('The Lovers Passport');
    await expect(videoFrame).toBeVisible();
    expect(new URL(await videoFrame.getAttribute('src')).searchParams.get('autoplay')).toBeNull();
    await expect(videoFrame).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\//);
  });
}
