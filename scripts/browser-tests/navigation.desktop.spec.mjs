import { expect, test } from '@playwright/test';

const editions = [
  { lang: 'ja', primary: ['ホーム', 'ニュース', '暮らし', '掲示板', '求人', 'ドイツ語'],
    transport: '交通', deck: '単語カード', travel: '観光・イベント', family: '子育て', all: 'すべて', saleLabel: '売ります',
    livingTabs: ['すべて', '手続き', '住まい・家計', '子育て', '観光・イベント', '文化・コラム'],
    communityTabs: ['すべて', '売ります', '買います', '譲ります', '質問', '交流・募集'],
    germanTabs: ['特集', '記事', '音声会話', 'AI会話', '単語カード', 'ロードマップ'] },
  { lang: 'en', primary: ['Home', 'News', 'Living', 'Community', 'Jobs', 'German'],
    transport: 'Transport', deck: 'Flashcards', travel: 'Travel & events', family: 'Parenting', all: 'All', saleLabel: 'For sale',
    livingTabs: ['All', 'Admin', 'Housing & money', 'Parenting', 'Travel & events', 'Culture & columns'],
    communityTabs: ['All', 'For sale', 'Buying', 'Giveaways', 'Questions', 'Meetups & requests'],
    germanTabs: ['Features', 'Articles', 'Audio', 'AI chat', 'Flashcards', 'Roadmap'] }
];

for (const { lang, primary, transport, deck, travel, family, all, saleLabel, livingTabs, communityTabs, germanTabs } of editions) {
  const base = '/germany/' + lang + '/';

  test(`${lang} two-row navigation connects existing destinations`, async ({ page }) => {
    const ribbon = page.locator('.header-nav');
    const sections = page.locator('.header-subnav');
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    await page.goto(base + 'events/news/db-2027-timetable-family-ticket/');
    await expect(ribbon.locator('[data-nav-label]')).toHaveText(primary);
    await expect(ribbon.locator('[aria-current]')).toHaveAccessibleName(primary[1]);
    await expect(sections.locator('[aria-current]')).toHaveText(transport);
    await ribbon.getByRole('link', { name: primary[1], exact: true }).click();
    await expect(page).toHaveURL(new RegExp(base + 'events/$'));
    const grid = page.locator('#newsGrid');
    await expect(grid).toHaveClass(/is-list-view/);
    await expect(grid).not.toHaveClass(/is-compact-view/);
    const dates = await grid.locator('time').evaluateAll(nodes => nodes.map(node => node.dateTime));
    expect(dates).toEqual([...dates].sort().reverse());
    await page.evaluate(() => {
      window.categoryNavigationMarker = true;
      window.scrollTo({ top: 220, behavior: 'instant' });
    });
    const newsScroll = await page.evaluate(() => scrollY);
    expect(newsScroll).toBeGreaterThan(0);
    await sections.getByRole('link', { name: transport, exact: true }).click();
    await expect(grid).toHaveClass(/is-list-view/);
    await expect(grid).not.toHaveClass(/is-compact-view/);
    await expect(page.locator('#newsTitle')).toHaveText(transport);
    expect(await page.evaluate(() => window.categoryNavigationMarker)).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(newsScroll);
    await page.locator('[data-view-toggle="news"] [data-view-mode="grid"]').click();
    await expect(grid).toHaveClass(/is-grid-view/);
    const card = grid.locator('[data-news-card]:visible').first();
    await expect(card.locator('h3')).toBeVisible();
    await expect(card.locator('.news-card__badges')).toBeHidden();
    await expect(card.locator('time')).toBeHidden();
    await expect(card.locator('p')).toBeHidden();
    await page.goBack();
    await expect(grid).toHaveClass(/is-grid-view/);
    expect(new URL(page.url()).searchParams.get('news_category')).toBeNull();
    await page.goForward();
    await expect(grid).toHaveClass(/is-grid-view/);
    expect(new URL(page.url()).searchParams.get('news_category')).toBe('transport');
    const matching = page.locator('[data-news-card]:visible');
    await expect(matching.first()).toBeVisible();
    expect((await matching.evaluateAll(cards => cards.every(card => card.dataset.newsCategory.split(' ').includes('transport'))))).toBe(true);
    await page.reload();
    await expect(sections.locator('[aria-current]')).toHaveText(transport);
    await ribbon.getByRole('link', { name: primary[2], exact: true }).click();
    await expect(sections.locator('a')).toHaveText(livingTabs);
    await expect(sections.locator('[aria-current]')).toHaveText(all);
    await sections.getByRole('link', { name: family, exact: true }).click();
    await expect(sections.locator('[aria-current]')).toHaveText(family);
    const familyResults = page.locator('[data-living-results] article:visible');
    await expect(familyResults.first()).toBeVisible();
    expect(await familyResults.evaluateAll(cards => cards.every(card =>
      card.dataset.category === '家族・子育て'
    ))).toBe(true);
    await sections.getByRole('link', { name: travel, exact: true }).click();
    await expect(page).toHaveURL(url => url.pathname === base + 'living/' && url.searchParams.get('category') === '観光');
    const archiveLink = page.locator('[data-life-archive="events"]');
    await expect(archiveLink).toBeVisible();
    await archiveLink.click();
    await expect(page.locator('[data-life-archive-panel] #eventArticleGrid')).toBeVisible();
    await page.goBack();
    await expect(page.locator('[data-living-results] article:visible').first()).toHaveAttribute('data-category', '観光');
    await expect(page.locator('[data-living-results] article:visible').first()).toHaveAttribute('data-category', '観光');
    await page.goBack();
    await expect(sections.locator('[aria-current]')).toHaveText(family);
    await page.goForward();
    await expect(sections.locator('[aria-current]')).toHaveText(travel);
    await ribbon.getByRole('link', { name: primary[3], exact: true }).click();
    await expect(sections.locator('a')).toHaveText(communityTabs);
    await expect(sections.locator('[aria-current]')).toHaveText(all);
    const sale = sections.getByRole('link', { name: saleLabel, exact: true });
    await page.evaluate(() => { window.categoryNavigationMarker = true; });
    await sale.click();
    await expect(page.locator('#communityTitle')).toHaveText(saleLabel);
    expect(await page.evaluate(() => window.categoryNavigationMarker)).toBe(true);
    await page.goBack();
    await expect(page.locator('#communityTitle')).not.toHaveText(saleLabel);
    await page.goForward();
    await expect(page.locator('#communityTitle')).toHaveText(saleLabel);
    await page.reload();
    await expect(page.locator('#communityTitle')).toHaveText(saleLabel);
    await ribbon.getByRole('link', { name: primary[5], exact: true }).click();
    await expect(sections.locator('a')).toHaveText(germanTabs);
    await expect(sections.locator('[aria-current]')).toHaveText(germanTabs[0]);
    await expect(page.locator('.learn-feature-grid a')).toHaveCount(3);
    await sections.getByRole('link', { name: deck, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(base + 'learn-german/flashcards/$'));
    await expect(sections.locator('[aria-current]')).toHaveText(deck);
  });

  test(`${lang} two-row navigation fits desktop and narrow phones in both themes`, async ({ page }) => {
    test.setTimeout(90_000);
    const routes = ['living/?category=住まい', 'living/germany-bread-guide/', 'community/', 'jobs/', 'learn-german/', 'events/', 'events/?news_category=transport'];
    for (const width of [1440, 320, 360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      for (const route of routes) {
        await page.goto(base + route, { waitUntil: 'domcontentloaded' });
        for (const theme of ['light', 'dark']) {
          await page.evaluate(value => window.JCONNECT_THEME.applyTheme(value, true), theme);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${lang} ${width}px ${theme} ${route}`).toBe(true);
          const selected = page.locator('.header-subnav [aria-current]');
          if (await selected.count()) {
            await expect(selected).toHaveCSS('text-decoration-line', 'underline');
            await expect(selected).toHaveCSS('text-decoration-thickness', '2px');
          }
          if (route === 'events/') {
            await page.locator('[data-view-toggle="news"] [data-view-mode="compact"]').click();
            const buttons = page.locator('[data-view-toggle="news"] button');
            expect(await buttons.evaluateAll(items => items.every(
              button => button.scrollWidth <= button.clientWidth + 1
            ))).toBe(true);
            const row = page.locator('#newsGrid [data-news-card]').first();
            const date = row.locator('time');
            const classification = row.locator('.news-card__badges span').first();
            const headline = row.locator('h3');
            await expect(date).toBeVisible();
            await expect(classification).toBeVisible();
            const [dateBox, classBox, titleBox] = await Promise.all(
              [date, classification, headline].map(element => element.boundingBox())
            );
            expect(dateBox.x + dateBox.width).toBeLessThan(classBox.x);
            if (width >= 760) expect(classBox.x + classBox.width).toBeLessThan(titleBox.x);
            else expect(titleBox.y).toBeGreaterThan(dateBox.y);
          }
          for (const row of await page.locator('.header-nav, .header-subnav').all()) {
            await expect(row).toBeVisible();
            const label = await row.getAttribute('aria-label');
            expect(await row.evaluate(nav => {
              const links = [...nav.children].map(link => link.getBoundingClientRect());
              const bounds = nav.getBoundingClientRect();
              return links.every(link => link.top === links[0].top && link.left >= bounds.left - 1 &&
                link.right <= bounds.right + 1) && nav.scrollWidth <= nav.clientWidth + 1;
            }), `${lang} ${width}px ${theme} ${route} ${label}`).toBe(true);
          }
        }
      }
    }
  });

  test(`${lang} My J-Connect and Appearance highlight their tabs`, async ({ page }) => {
    await page.goto(base);
    const tabs = page.locator('.header-subnav a');
    await expect(tabs.nth(1)).toHaveText('My J-Connect');
    const appearance = tabs.nth(2);
    const appearanceLabel = lang === 'ja' ? '見た目の設定' : 'Appearance';
    await expect(appearance).toHaveText(appearanceLabel);
    await expect(page.locator('.jcr-profile-trigger')).toBeVisible();
    await appearance.click();
    await expect(page).toHaveURL(new RegExp(base + '\\?home=appearance$'));
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(appearanceLabel);
    await expect(page.locator('main [data-settings-key="theme"]')).toBeVisible();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(appearance).toHaveAttribute('aria-current', 'location');
    await tabs.nth(1).click();
    await expect(page).toHaveURL(new RegExp(base + 'my/$'));
    await expect(tabs.nth(1)).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('.header-nav a').first()).toHaveClass(/active/);
    await page.locator('.jcr-profile-trigger').click();
    await page.locator('.jcr-profile-menu').getByRole('link', { name: appearanceLabel }).click();
    await expect(page).toHaveURL(new RegExp(base + '\\?home=appearance$'));
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(appearanceLabel);
    await page.goBack();
    await expect(tabs.nth(1)).toHaveAttribute('aria-current', 'location');
    await page.goto(base + '?home=weekly');
    await expect(page.locator('[data-home-view]')).toHaveAttribute('data-home-view', 'weekly');
    await page.goto(base + '?home=guide');
    await expect(page.locator('[data-home-view]')).toHaveAttribute('data-home-view', 'guide');
  });
}

test('living uses the news toolbar and preserves ribbon and archive navigation', async ({ page }) => {
  await page.goto('/germany/ja/living/?category=' + encodeURIComponent('仕事・お金'));
  await expect(page.locator('[data-category-heading]')).toHaveText('住まい・家計');
  const toolbar = page.locator('[data-living-hub] form');
  await expect(toolbar.locator('select')).toHaveCount(1);
  await expect(toolbar.locator('[name="period"]')).toHaveValue('all');
  await expect(page.locator('[data-living-count]')).toHaveText(/\d+件中\d+件を表示しています/);
  const card = page.locator('[data-living-card]:visible').first();
  await expect(card).toBeVisible();
  expect(await card.evaluate(node => node.querySelector('.life-media').getBoundingClientRect().right <=
    node.querySelector('h3').getBoundingClientRect().left)).toBe(true);
  await toolbar.locator('[data-living-view="compact"]').click();
  await expect(card.locator('time')).toBeVisible();
  await expect(card.locator('.life-list-category')).toBeVisible();
  await page.locator('.header-subnav').getByRole('link', { name: '文化・コラム' }).click();
  expect(new URL(page.url()).searchParams.has('topic')).toBe(false);
  await page.locator('[data-life-archive="columns"]').click();
  await expect(page.locator('[data-life-archive-panel] #columnGrid')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/germany/ja/living/');
  await page.reload();
  await expect(page.locator('[data-life-archive-panel] #columnGrid')).toBeVisible();
  await page.goto('/germany/ja/events/#columns');
  await expect(page.locator('#columnGrid')).toBeVisible();
});

test('jobs place the region and views in the same sections as the community listing', async ({ page }) => {
  await page.goto('/germany/ja/jobs/');
  await expect(page.locator('.directory-list-heading .directory-list-action')).toBeVisible();
  await expect(page.locator('.directory-results-toolbar #jobsViewToggle')).toBeVisible();
  const region = page.locator('.jc-directory-sidebar #jobsRegion');
  await expect(region.locator('option').nth(1)).toBeAttached();
  const value = await region.locator('option').nth(1).getAttribute('value');
  await region.selectOption(value);
  await expect(page.locator('#cards article').first().locator('.jobs-card-primary')).toContainText(value);
});


test('board and jobs align search and list controls at desktop width', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  const measurements = await Promise.all(['community/?post_type=買います','jobs/'].map(async route => {
    const directory = await page.context().newPage();
    try {
      await directory.goto(`/germany/ja/${route}`);
      await expect(directory.locator('.directory-view')).toBeVisible();
      const rectangles = await directory.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
        return {
          search: box('.directory-search-control input'), filters: box('.jc-directory-sidebar'),
          heading: box('.directory-results-heading h2'), count: box('#resultText, #resultsSummary'),
          quick: box('.directory-quick-chips button'), view: box('.directory-view'),
          toolbar: box('.directory-results-toolbar')
        };
      });
      expect(rectangles.count.right).toBeCloseTo(rectangles.toolbar.right, 0);
      expect(rectangles.view.right).toBeCloseTo(rectangles.toolbar.right, 0);
      expect(rectangles.count.y).toBeLessThan(rectangles.heading.bottom);
      expect(Math.abs((rectangles.quick.y + rectangles.quick.height / 2) - (rectangles.view.y + rectangles.view.height / 2))).toBeLessThanOrEqual(1);
      await expect(directory.locator('#activeFilters')).toHaveCount(0);
      return rectangles;
    } finally { await directory.close(); }
  }));
  const [board, jobs] = measurements;
  for (const key of ['search','filters','heading','quick','view']) {
    expect(board[key].y, key).toBeCloseTo(jobs[key].y, 0);
  }
});
