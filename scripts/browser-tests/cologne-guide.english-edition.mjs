import { test, expect } from '@playwright/test';

for (const edition of ['ja', 'en']) {
  test(`Cologne Christmas guide is readable and its venue assets load (${edition})`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const url = `/germany/${edition}/events/cologne-christmas-markets-2026-guide/`;
    await page.goto(url);
    await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
    const article = page.locator('.article-body');
    const header = page.locator('header.article-header');
    await expect(header).toHaveClass(/article-header--compact/);
    await expect(header.locator('.article-summary, .article-freshness, time')).toHaveCount(0);
    await expect(header.locator('.article-meta > span:not(.article-chip)')).toHaveCount(0);
    await expect(header).not.toContainText(edition === 'ja'
      ? /(?:公開|最終更新|日程|地域|会場)[:：]/
      : /(?:Published|Updated|Dates?|Area|Venue):/i);
    const title = header.locator('h1');
    if (edition === 'ja') {
      await expect(title).toHaveText('ケルンのクリスマスマーケット2026完全ガイド');
    } else {
      await expect(title).toHaveText('Cologne Christmas markets 2026: complete guide');
    }
    const actionsRow = header.locator('.article-header-tools[data-article-actions]');
    await expect(actionsRow.locator('.article-kicker')).toBeVisible();
    await expect(actionsRow.locator('.jcr-article-actions')).toHaveCount(1);
    await expect(actionsRow.locator('.jcr-article-actions button')).toHaveCount(2);
    for (const button of await actionsRow.locator('.jcr-article-actions button').all()) await expect(button).toBeVisible();
    await expect(actionsRow.getByRole('link', { name: /My J-Connect/ })).toBeVisible();
    await expect(actionsRow.getByRole('link', { name: /My J-Connect/ })).toHaveAttribute('href', `/germany/${edition}/my/`);
    if (page.viewportSize().width >= 768) {
      const overlaps = await actionsRow.evaluate(node => {
        const label = node.querySelector('.article-kicker').getBoundingClientRect();
        return [...node.querySelectorAll('.jcr-article-actions button, .jcr-article-actions a')].map(control => {
          const box = control.getBoundingClientRect();
          return Math.min(label.bottom, box.bottom) - Math.max(label.top, box.top);
        });
      });
      for (const overlap of overlaps) expect(overlap, 'The category tag and reader actions should share a row').toBeGreaterThan(0);
    }
    const aiNotice = header.locator('.article-ai-notice');
    await expect(aiNotice.locator('a')).toHaveCount(1);
    await expect(aiNotice.locator('a')).toHaveAttribute('href', `/germany/${edition}/about/#ai-policy`);
    if (edition === 'ja') await expect(aiNotice).toContainText('AIを活用して制作しています。');
    expect((await aiNotice.innerText()).trim().length).toBeLessThan(160);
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
    await expect(article.locator('table').first().locator('tbody tr')).toHaveCount(9);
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
      await expect(heading).toContainText(germanVenueNames[index]);
      const mapLink = heading.getByRole('link', { name: edition === 'ja' ? 'Google マップで開く' : 'Open in Google Maps' });
      await expect(mapLink).toBeVisible();
      const destination = new URL(await mapLink.getAttribute('href'));
      expect(destination.origin).toBe('https://www.google.com');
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
    const timetableLabels = await article.locator('table').first().locator('tbody tr td:first-child').allTextContents();
    expect(timetableLabels.slice(0, 8).map(label => label.trim()[0])).toEqual(['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧']);
    expect(timetableLabels[8]).toContain('HEAVENUE');
    const directions = article.locator('table').filter({ has: page.locator('a[href*="google.com/maps/search/"]') });
    await expect(directions).toHaveCount(1);
    const directionLabels = directions.locator('tbody tr td:first-child');
    for (let index = 0; index < venues.length; index += 1) {
      await expect(article.locator('table').first().locator('tbody tr td:first-child').nth(index)).toContainText(venueNames[index]);
      await expect(directionLabels.nth(index)).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      await expect(directionLabels.nth(index)).toContainText(venueNames[index]);
    }
    const foodTable = article.locator('table.article-illustrated-table');
    await expect(foodTable).toHaveCount(1);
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
    await expect(foodTable).not.toContainText(/€|\bEUR\b|ユーロ|価格|\bprice\b|\bAI\b/i);
    const foodSectionText = await foodTable.evaluate(table => {
      let block = table;
      while (block.parentElement && !block.parentElement.classList.contains('article-body')) block = block.parentElement;
      let heading = block.previousElementSibling;
      while (heading && heading.tagName !== 'H2') heading = heading.previousElementSibling;
      let text = '';
      for (let node = heading?.nextElementSibling; node && node.tagName !== 'H2'; node = node.nextElementSibling) text += node.textContent + '\n';
      return text;
    });
    expect((foodSectionText.match(/\bAI\b/g) || []).length, 'Disclose AI food illustrations once for the food section').toBe(1);
    const stallPhrases = ['Kann ich mit Karte zahlen?', 'Wie viel Pfand kostet der Becher?', 'Wo ist die Toilette?'];
    for (const phrase of stallPhrases) {
      expect(foodSectionText).toContain(phrase);
      await expect(article.locator('p').filter({ hasText: phrase })).toHaveCount(1);
    }
    const phraseParagraph = article.locator('p').filter({ hasText: stallPhrases[0] });
    await expect(phraseParagraph.locator('xpath=following-sibling::*[1]')).toHaveText(edition === 'ja'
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
    // Load and decode every editorial image, including lazy food/activity images,
    // so the full-page screenshots can be reviewed without unloaded placeholders.
    const images = page.locator('.article-hero-image, .article-body img');
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      expect(await image.evaluate(async node => { await node.decode(); return node.naturalWidth > 0 && node.naturalHeight > 0; })).toBe(true);
    }
    const mapAsset = `/assets/images/events/christmas-maps-2026/cologne-christmas-map-2026-${edition}.webp`;
    const map = article.locator(`img[src="${mapAsset}"]`);
    await expect(map).toHaveCount(1);
    // With a width-descriptor srcset, naturalWidth is density-corrected to
    // the selected layout slot. Decode the actual original separately without srcset.
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '1100');
    const originalDimensions = await map.evaluate(async node => {
      const original = new Image();
      original.src = node.src;
      await original.decode();
      return { width: original.naturalWidth, height: original.naturalHeight };
    });
    expect(originalDimensions).toEqual({ width: 1440, height: 1100 });
    await expect(map.locator('xpath=ancestor::a[1]')).toHaveAttribute('href', mapAsset);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const relatedGuide = article.locator(`a[href="/germany/${edition}/events/columns/christmas-market-food-guide/"]`);
    await expect(relatedGuide).toBeVisible();
    expect((await page.request.get(`/germany/${edition}/events/columns/christmas-market-food-guide/`)).ok()).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`cologne-${edition}-${testInfo.project.name}.png`), fullPage: true });
  });
}
