import { expect, test } from '@playwright/test';

test('English cultural event guides retain dates, German venue names, image credits and the paired anchor', async ({page}) => {
  await page.goto('/germany/en/events/japan-day-duesseldorf/#main-content');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('main h1')).toContainText('Düsseldorf Japan Day');
  await expect(page.locator('main')).toContainText('Saturday, 22 May 2027');
  await expect(page.locator('main')).toContainText('Rheinterrasse and Rheinpark');
  await expect(page.locator('main')).toContainText('15,000 Japanese people');
  for (const credit of ['Anil Öztas', 'Sven Volkens', 'Kürschner', 'CC BY-SA 4.0', 'CC0 1.0']) {
    await expect(page.locator('main')).toContainText(credit);
  }
  await expect(page.locator('main')).toContainText('AI-generated editorial illustration');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/germany/en/events/tag-des-offenen-denkmals-2026-guide/#main-content');
  await expect(page.locator('main h1')).toContainText('Open Monument Day 2026');
  await expect(page.locator('main')).toContainText('Sunday, 13 September');
  await expect(page.locator('main')).toContainText('NetzWERKE: Denkmale & Infrastruktur');
  await expect(page.locator('main')).toContainText('self-guided exploration');
  await expect(page.locator('main')).toContainText('not a photograph or recreation');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', {name:'日本語', exact:true}).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/events/tag-des-offenen-denkmals-2026-guide/' && url.hash === '#main-content');
});

test('a shared English article opens in a fresh browser and switches back to the same section', async ({ browser, page }) => {
  const slug = 'events/aachen-christmas-market-2026-guide/';
  const original = '/germany/ja/' + slug;
  const edition = '/germany/en/' + slug;
  await page.goto(original + '?ref=family#main-content');
  await page.getByRole('button', { name: '拒否する' }).click();
  const link = page.getByRole('link', { name: 'English', exact: true });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(page).toHaveURL(url => url.pathname === edition && url.search === '?ref=family' && url.hash === '#main-content');
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(canonical).toBe('https://j-connect-global.com' + edition);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);

  const recipient = await browser.newContext({ locale: 'ja-JP', viewport: page.viewportSize() });
  try {
    const shared = await recipient.newPage();
    await shared.goto(new URL(new URL(canonical).pathname, page.url()).href);
    await expect(shared.locator('html')).toHaveAttribute('lang', 'en');
    await expect(shared.getByRole('heading', { level: 1 })).toHaveText(/Aachen Christmas Market 2026/);
    await expect(shared.getByRole('cell', {name: 'Extended hours, 11:00–22:00'})).toHaveCount(1);
    await shared.getByRole('button', { name: 'Decline' }).click();
    const back = shared.getByRole('link', { name: '日本語', exact: true });
    await expect(back).toBeInViewport();
    await back.click();
    await expect(shared).toHaveURL(url => url.pathname === original);
    await expect(shared.locator('html')).toHaveAttribute('lang', 'ja');
  } finally {
    await recipient.close();
  }
});

test('English Home keeps refreshed public cards in English and the mobile menu within the viewport', async ({ page }) => {
  await page.goto('/germany/en/');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('#homeJobsMini')).toContainText('Accounting assistant');
  await expect(page.locator('#homeCommunityMini')).toContainText('Partner wanted');
  const menu = page.locator('.site-header .header-category-trigger');
  await expect(menu).toBeInViewport({ratio: 1});
  await menu.click();
  await page.locator('.category-dropdown').getByRole('link', {name:'About J-Connect'}).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/en/about/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a generated vacancy switches to the English version of that employer’s listing', async ({ page }) => {
  await page.goto('/germany/ja/jobs/b/');
  await page.getByRole('button', { name: '拒否する' }).click();
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/en/jobs/b/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Logistics operations coordinator');
  await expect(page.locator('main')).toContainText('€48,000–60,000 (check the pay period in the listing)');
  await expect(page.getByRole('link', { name: '日本語', exact: true })).toHaveAttribute('href', /\/germany\/ja\/jobs\/b\/$/);
});

test('English search keeps the query in the browser and opens the corresponding English article', async ({page}) => {
  const marker = 'private-test-8e534';
  const leaks = [];
  page.on('request', request => {
    const transmitted = [request.url().split('#')[0], request.postData(), ...Object.values(request.headers())];
    if (transmitted.some(value => value?.includes(marker))) leaks.push(request.method());
  });
  await page.goto('/germany/en/search/');
  await page.getByRole('button', {name:'Decline'}).click();
  const input = page.locator('#searchInput');
  await input.fill(marker);
  await input.press('Enter');
  await expect(page.locator('#searchMeta')).toContainText('No results');
  expect(new URL(page.url()).search).toBe('');
  await input.fill('Cologne Marathon');
  await input.press('Enter');
  const results = page.locator('#searchResults');
  await results.getByRole('button', {name: 'Compact list'}).click();
  await results.locator('a[href="/germany/en/events/cologne-marathon-2026-guide/"]').click();
  await expect(page.locator('h1')).toContainText('Cologne Marathon 2026');
  await expect(page.locator('main')).toContainText('3.061 million');
  expect(leaks).toEqual([]);
});

test('English vacancy lookup opens the matching generated English record', async ({page}) => {
  await page.goto('/germany/en/jobs/detail/?id=b');
  await expect(page).toHaveURL(url => url.pathname === '/germany/en/jobs/b/');
  await expect(page.locator('main h1')).toHaveText('Logistics operations coordinator');
  await page.goto('/germany/en/jobs/detail/?id=no-such-vacancy');
  await expect(page.locator('main h1')).toHaveText('Vacancy unavailable');
});

test('English seasonal and food columns preserve terminology and a sample vacancy remains non-indexable', async ({page}) => {
  await page.goto('/germany/en/events/columns/barbara-branches-germany/');
  await page.getByRole('button', {name: 'Decline'}).click();
  await expect(page.locator('main h1')).toContainText('St Barbara’s branches');
  await expect(page.locator('main')).toContainText('Forsythia');
  await expect(page.locator('main')).toContainText('Flowering quince');
  await expect(page.getByRole('cell', {name:'Forsythia', exact:true})).toHaveAttribute('data-label', await page.locator('th').first().innerText());
  await expect(page.locator('main')).toContainText('CC BY-SA 4.0');
  await page.getByRole('link', {name: '日本語', exact: true}).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/events/columns/barbara-branches-germany/');

  await page.goto('/germany/en/events/columns/german-bread-culture/');
  await expect(page.locator('main')).toContainText('Tecklenburg');
  await expect(page.locator('main')).toContainText('German Commission for UNESCO');
  await expect(page.locator('main')).toContainText('Leonhard Lenz');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.goto('/germany/en/jobs/sales-assistant-japanese-duesseldorf/');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('main')).toContainText('Example listing – unverified');
  await expect(page.locator('main')).toContainText('Japanese and English; German is an advantage');
  await expect(page.locator('main')).toContainText('No application contact is provided for this example');
});

test('English woodland article preserves image provenance, dates and the corresponding section', async ({ page }) => {
  await page.goto('/germany/en/events/columns/germany-autumn-forest-walk/#写真の出典');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('main h1')).toContainText('Walking the same German woodland path through autumn');
  await expect(page.locator('.article-meta')).toContainText('Published: 18 September 2026');
  await expect(page.locator('main')).toContainText('Düppeler Forst');
  await expect(page.locator('main')).toContainText('Baumberge');
  await expect(page.locator('main')).toContainText('Gehrden');
  await expect(page.locator('main')).toContainText('Alexander Grams');
  await expect(page.locator('main')).toContainText('ArtJanny');
  await expect(page.locator('main')).toContainText('Axel Hindemith');
  await expect(page.locator('main')).toContainText('CC BY-SA 4.0');
  await expect(page.locator('main')).toContainText('CC BY 3.0');
  await expect(page.locator('main')).toContainText('cannot tell you whether one is edible');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: '日本語', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/events/columns/germany-autumn-forest-walk/' && decodeURIComponent(url.hash) === '#写真の出典');
});

test('English family and healthcare routes preserve medical boundaries, attribution and paired navigation', async ({ page }) => {
  await page.goto('/germany/en/living/routes/health/#main-content');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('main h1')).toHaveText('Illness, injuries and healthcare procedures');
  await expect(page.locator('main')).toContainText('call 112');
  await expect(page.locator('main')).toContainText('116117 (available in German)');
  await expect(page.locator('main figcaption')).toHaveText('AI-generated illustration');
  await expect(page.getByRole('link', { name: '日本語', exact: true })).toHaveAttribute('href', /\/germany\/ja\/living\/routes\/health\/#main-content$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/germany/en/living/routes/family/#main-content');
  await expect(page.locator('main h1')).toHaveText('Family and childcare procedures');
  await expect(page.locator('main')).toContainText('Follow the individual advice from your hospital or midwife');
  await expect(page.locator('main figcaption')).toHaveText('AI-generated illustration');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: '日本語', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/living/routes/family/' && url.hash === '#main-content');
});

test('English travel filters retain English counts, location names, image credits and the paired query', async ({ page }) => {
  await page.goto('/germany/en/living/travel/family/?theme=nature#main-content');
  await page.getByRole('button', { name: 'Decline' }).click();
  const count = page.locator('[data-destination-count]');
  await expect(count).toHaveText('1 result');
  await expect(page.locator('[data-destination]:visible')).toHaveCount(1);
  await page.locator('select[name="region"]').selectOption('europe');
  await expect(count).toHaveText('0 results');
  await expect(page.getByText('No destinations match your filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear all filters' }).click();
  await expect(count).toHaveText('3 results');
  await expect(page.locator('[data-destination]:visible')).toHaveCount(3);
  await page.getByText('Image credits and usage terms').click();
  await expect(page.locator('#edition-credits')).toContainText('Aquazoo Löbbecke Museum');
  await expect(page.locator('#edition-credits')).toContainText('Not a photograph of the actual location');
  await page.locator('select[name="theme"]').selectOption('nature');
  await page.getByRole('link', { name: '日本語', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/living/travel/family/' && url.searchParams.get('theme') === 'nature');
  await expect(page.locator('[data-destination-count]')).toHaveText('1件');
});

test('German news practice keeps the source in German and all feed states in English', async ({page}) => {
  const url = '/germany/en/learn-german/german-news-reading-guide/';
  const feed = '**/assets/data/news.json';
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  await page.route(feed, async route => {
    await waiting;
    await route.fulfill({json: [{language: 'de', url: 'https://www.dw.com/de/', title: 'Nachrichten auf Deutsch', source_name: 'Deutsche Welle'}]});
  });
  await page.goto(url, {waitUntil: 'domcontentloaded'});
  const panel = page.locator('[data-german-news-list]');
  try {
    await expect(panel).toContainText('Loading German news articles');
  } finally {
    release();
  }
  await expect(panel.getByRole('link')).toContainText('Nachrichten auf Deutsch');
  await expect(panel).toContainText('Read on the publisher’s website');
  await expect(panel).toContainText('Use this article to practise reading German.');
  await expect(page.locator('main')).toContainText('Die Stadt teilte mit, dass die Straße bis Freitag gesperrt bleibt.');
  await page.unroute(feed);
  await page.route(feed, route => route.fulfill({json: []}));
  await page.reload();
  await expect(panel).toContainText('No German news articles are available');
  await page.unroute(feed);
  await page.route(feed, route => route.fulfill({status: 503, body: ''}));
  await page.reload();
  await expect(panel).toContainText('German news articles could not be loaded');
});
