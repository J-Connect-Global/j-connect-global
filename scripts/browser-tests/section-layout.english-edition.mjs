import { expect, test } from '@playwright/test';

const sections = ['','events/','living/','community/','jobs/','learn-german/'];
const lists = {
  'events/': '[data-view-toggle="news"] [data-view-mode]',
  'living/': '[data-living-view]',
  'community/': '#viewSegment [data-view]',
  'jobs/': '#jobsViewToggle button',
  'learn-german/': '[data-view-target="learningArticleGrid"] [data-view-mode]',
  'living/travel/': '[data-jc-view-target="destination-results"] [data-view-mode]'
};

async function open(page, route) {
  const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
  expect(response?.ok()).toBe(true);
}

async function openFilters(page) {
  const toggle = page.locator('.jc-directory-sidebar .jc-filter-toggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
}

function selected(page, route, mode) {
  const index = (route === 'community/' || route === 'jobs/' ? ['list','grid','compact'] : ['grid','list','compact']).indexOf(mode);
  return page.locator(lists[route]).nth(index);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
});

function emptyStyles(panel) {
  return panel.evaluate(element => {
    const box = getComputedStyle(element);
    const button = getComputedStyle(element.querySelector('button'));
    return [box.backgroundColor, box.borderRadius, box.padding, box.boxShadow,
      button.backgroundColor, button.borderRadius, button.minHeight, button.fontWeight];
  });
}

for (const locale of ['ja', 'en']) {
  test(`Living uses the news empty state and clears search filters within the selected category (${locale})`, async ({ page }) => {
    const missing = 'jconnect-no-matching-living-article';
    const category = '住まい';
    const root = `/germany/${locale}/`;
    await open(page, root + 'events/');
    await page.locator('#newsSearch').fill(missing);
    const newsEmpty = page.locator('[data-news-empty]');
    await expect(newsEmpty).toBeVisible();
    const expectedStyles = await emptyStyles(newsEmpty);

    const params = new URLSearchParams({ category, q: missing, period: '7' });
    await open(page, `${root}living/?${params}`);
    const livingEmpty = page.locator('[data-living-empty]');
    const grid = page.locator('[data-living-results]');
    await expect(livingEmpty.getByRole('heading', {
      name: locale === 'ja' ? '条件に合う記事はありません' : 'No matching articles'
    })).toBeVisible();
    expect(await emptyStyles(livingEmpty)).toEqual(expectedStyles);
    await expect(grid).toBeHidden();
    await expect(page.locator('.life-destinations')).toHaveCount(0);
    await expect(page.locator('#procedures')).toBeVisible();

    await livingEmpty.getByRole('button', { name: locale === 'ja' ? '絞り込みを解除' : 'Clear filters' }).click();
    const search = page.locator('[data-living-search]');
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await expect(page.locator('#lifePeriodFilter')).toHaveValue('all');
    await expect(page).toHaveURL(url => url.searchParams.toString() === `category=${encodeURIComponent(category)}`);
    await expect(livingEmpty).toBeHidden();
    await expect(grid.locator('article:visible').first()).toBeVisible();
  });
}

for (const locale of ['ja', 'en']) {
  for (const [tab, hash, gridId, searchId, emptyId] of [
    ['articles', '#phrase-library', 'learningArticleGrid', 'articleSearch', 'articleEmpty'],
    ['roadmap', '#learning-routes', 'learningRouteGrid', 'courseSearch', 'courseStatus']
  ]) {
    test(`German ${tab} uses the news empty state and clears its filters (${locale})`, async ({ page }) => {
      const root = `/germany/${locale}/`;
      const missing = 'jconnect-no-matching-german-guide';
      await open(page, root + 'events/');
      await page.locator('#newsSearch').fill(missing);
      const newsEmpty = page.locator('[data-news-empty]');
      await expect(newsEmpty).toBeVisible();
      const expectedStyles = await emptyStyles(newsEmpty);

      const isArticles = tab === 'articles';
      await open(page, root + 'learn-german/' + (isArticles ? '?level=A2&period=7' : '') + hash);
      const filter = page.locator(isArticles ? '#phrasePeriodFilter' : '[data-course-search] select[name="level"]');
      if (!isArticles) await filter.selectOption('A2');
      await expect(filter).toHaveValue(isArticles ? '7' : 'A2');
      const search = page.locator(`#${searchId}`);
      await search.fill(missing);
      const empty = page.locator(`#${emptyId}`);
      const grid = page.locator(`#${gridId}`);
      await expect(empty.getByRole('heading')).toBeVisible();
      expect(await emptyStyles(empty)).toEqual(expectedStyles);
      await expect(empty.getByRole('button')).toHaveCount(1);
      await expect(grid).toBeHidden();

      await empty.getByRole('button', { name: locale === 'ja' ? '絞り込みを解除' : 'Clear filters' }).click();
      await expect(search).toHaveValue('');
      await expect(search).toBeFocused();
      await expect(filter).toHaveValue(isArticles ? 'all' : '');
      if (isArticles) await expect(page.locator('#scene-level')).toHaveValue('all');
      await expect(page).toHaveURL(url => !url.search && url.hash === hash);
      await expect(empty).toBeHidden();
      await expect(grid.locator('article:visible').first()).toBeVisible();
    });
  }
}

test('Section titles and shared photo-list preferences agree across editions', async ({ page }) => {
  test.setTimeout(60_000);
  const first = {};
  for (const locale of ['ja','en']) {
    for (const route of sections) {
      await open(page, `/germany/${locale}/${route}`);
      if (route === '') {
        // Home keeps a semantic heading but intentionally uses a compact action row.
        const heading = page.getByRole('heading', { name: 'J-Connect Germany', level: 1, exact: true });
        await expect(heading).toHaveCount(1);
        await expect(heading).toHaveCSS('position', 'absolute');
        const size = await heading.boundingBox();
        expect(size.width).toBeLessThanOrEqual(1);
        expect(size.height).toBeLessThanOrEqual(1);
        await expect(page.locator('.home-intro-copy, .home-intro .jc-pillar-title, .jc-pwa-install')).toHaveCount(0);
        await expect(page.locator('.home-intro .jc-pwa-home summary')).toHaveCount(2);
        await expect(page.locator('.home-intro .home-brand-film')).toBeVisible();
      } else {
        const heading = page.locator('h1.jc-pillar-title');
        await expect(heading).toBeVisible();
        const typography = await heading.evaluate(node => {
          const style = getComputedStyle(node);
          return [style.fontFamily, style.fontWeight, style.fontSize, style.borderInlineStartWidth];
        });
        first[locale] ??= typography;
        expect(typography).toEqual(first[locale]);
        expect(typography.at(-1)).toBe('5px');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${locale} ${route}`).toBe(true);
      if (lists[route]) await expect(selected(page, route, 'list')).toHaveAttribute('aria-pressed', 'true');
    }
  }
  await selected(page, 'learn-german/', 'compact').click();
  await expect(selected(page, 'learn-german/', 'compact')).toHaveAttribute('aria-pressed', 'true');
  for (const route of Object.keys(lists)) {
    await open(page, `/germany/ja/${route}`);
    await expect(selected(page, route, 'compact')).toHaveAttribute('aria-pressed', 'true');
  }
  await selected(page, 'living/travel/', 'grid').click();
  await open(page, '/germany/en/events/?news_category=admin');
  await expect(selected(page, 'events/', 'grid')).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(selected(page, 'living/travel/', 'grid')).toHaveAttribute('aria-pressed', 'true');
});

test('Directory location lives in the sidebar and only public replies are counted', async ({ page }) => {
  // Feed both refresh paths the same one-public, one-deleted reply fixture.
  await page.route(url => url.searchParams.get('action') === 'getPosts', async route => {
    const resp = await page.request.get('/assets/data/community/posts.json');
    const data = await resp.json();
    for (const post of data.items) post.public_replies = [{ deleted:false }, { deleted:true }];
    await route.fulfill({ json:{...data,ok:true}, headers:{'access-control-allow-origin':'*'} });
  });
  await page.route('**/assets/data/community/posts.json*', async route => {
    const response = await route.fetch();
    const data = await response.json();
    for (const post of data.items) post.public_replies = [{ deleted:false }, { deleted:true }];
    await route.fulfill({ json:data });
  });
  for (const locale of ['ja','en']) {
    await open(page, `/germany/${locale}/community/`);
    await expect(page.locator('.directory-search-toolbar select')).toHaveCount(0);
    const country = page.locator('.jc-directory-sidebar #countryFilter');
    const region = page.locator('.jc-directory-sidebar #regionFilter');
    await openFilters(page);
    await expect(region).toBeDisabled();
    await country.selectOption({ value:'ドイツ' });
    await expect(region).toBeEnabled();
    await expect(country).toHaveValue('ドイツ');
    await expect(page.locator('.directory-results-controls #activeFilters')).toHaveCount(0);
    const reply = page.locator('#cards article:visible .community-reply-count').first();
    await expect(reply).toHaveText(locale === 'ja' ? '公開返信 1件' : '1 public reply');
    await selected(page,'community/','compact').click();
    await expect(reply).toBeVisible();
    await selected(page,'community/','list').click();
    await open(page, `/germany/${locale}/jobs/`);
    await expect(page.locator('.directory-search-toolbar select')).toHaveCount(0);
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => window.JCONNECT_THEME.applyTheme(value, true), theme);
      for (const selector of ['.directory-list-heading', '.jc-opening-title-row']) {
        const header = page.locator(selector);
        await expect(header).toHaveCSS('background-image', 'none');
        await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(header).toHaveCSS('box-shadow', 'none');
      }
    }
    await page.evaluate(() => window.JCONNECT_THEME.applyTheme('light', true));
    await expect(page.locator('#cards article.active')).toHaveCount(0);
    const jobsRegion = page.locator('.jc-directory-sidebar #jobsRegion');
    await openFilters(page);
    await expect(jobsRegion.locator('option').nth(1)).toBeAttached();
    await jobsRegion.selectOption({ index:1 });
    await expect(page.locator('#cards .jobs-card-primary').first()).toBeVisible();
    const keyword = page.locator('#keywordInput');
    await keyword.fill('Unavailable example');
    await page.locator('#clearJobSearch').click();
    await expect(keyword).toBeEmpty();
    await expect(jobsRegion).not.toHaveValue('');
  }
});

test('Course cards and dependent community types use the shared list and existing routes', async ({ page }) => {
  await open(page, '/germany/en/learn-german/#learning-routes');
  const courses = page.locator('#learningRouteGrid');
  const course = courses.locator('[data-learn-route-card]:visible').first();
  await expect(course.locator('.life-card-link')).toHaveAttribute('href', /\/germany\/en\/learn-german\/[^/]+\/$/);
  await expect(course.locator('.jc-read-more')).toHaveCount(0);
  await page.locator('#courseSearch').fill('Nothing matches this fixture');
  await expect(page.locator('#courseStatus')).toBeVisible();
  await page.locator('#courseSearch').clear();
  await expect(course).toBeVisible();

  await open(page, '/germany/ja/community/?post_type=探しています&community_type=アルバイト');
  await openFilters(page);
  await expect(page.locator('.jc-directory-sidebar #postTypeRail')).toHaveCount(0);
  await expect(page.locator('#subcategoryRail [data-subcategory="アルバイト"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#subcategoryRail [data-subcategory="レッスン"]')).toBeVisible();
  await expect(page.locator('#subcategoryRail [data-subcategory="部屋・住まい"]')).toContainText('賃貸');
  await page.locator('.header-subnav').getByRole('link',{ name:'交流・募集', exact:true }).click();
  await expect(page.locator('#subcategoryRail [data-subcategory="イベント"]')).toBeVisible();
  expect(new URL(page.url()).searchParams.has('community_type')).toBe(false);
  await page.goBack();
  await expect(page.locator('#subcategoryRail [data-subcategory="アルバイト"]')).toHaveAttribute('aria-pressed', 'true');

  await open(page, '/germany/en/community/post/');
  const category = page.locator('#category1');
  const type = page.locator('#category2');
  await expect(type).toBeDisabled();
  await category.selectOption({ value:'探しています' });
  await expect(type.locator('option[value="レッスン"]')).toBeAttached();
  await type.selectOption({ value:'アルバイト' });
  await expect(page.locator('#categoryDetail')).toBeVisible();
  await expect(page.locator('#price')).toHaveAttribute('required', '');
  await category.selectOption({ value:'友達募集,イベント' });
  await expect(type).toHaveValue('');
  await type.selectOption({ value:'イベント' });
  await expect(page.locator('#categoryDetail option[value="交流会"]')).toBeAttached();
});

test('Primary headings share a rail and opening offset', async ({ page }) => {
  test.setTimeout(60_000);
  async function measure() {
    return page.locator('h1.jc-pillar-title').evaluate(heading => {
      const title = heading.getBoundingClientRect();
      const header = document.querySelector('.site-header').getBoundingClientRect();
      return { x: title.left, y: title.top - header.bottom };
    });
  }

  for (const locale of ['ja', 'en']) {
    const root = `/germany/${locale}/`;
    await open(page, root + 'events/');
    const news = await measure();
    for (const route of ['living/', 'community/', 'jobs/', 'learn-german/']) {
      await open(page, root + route);
      const heading = await measure();
      expect(Math.abs(heading.x - news.x), route).toBeLessThan(1);
      expect(Math.abs(heading.y - news.y), route).toBeLessThan(1);
    }
    await open(page, root);
    // Compare the visible Home action row's rail, not its visually hidden h1.
    const opening = page.locator('.home-intro.jc-opening');
    await expect(opening).toBeVisible();
    const box = await opening.boundingBox();
    expect(Math.abs(box.x - news.x)).toBeLessThan(1);
    expect(box.height).toBeLessThan(page.viewportSize().width >= 900 ? 80 : 155);
  }
});

test('German navigation opens each catalogue at the top and keeps roadmap photos on the left', async ({ page }) => {
  for (const locale of ['ja', 'en']) {
    const path = `/germany/${locale}/learn-german/`;
    const heading = page.locator('h1.jc-pillar-title');
    const features = page.locator('.learn-features');
    const articles = page.locator('#learningArticleGrid');
    const roadmap = page.locator('#learningRouteGrid');
    await open(page, path);
    await expect(features).toBeVisible();

    const ribbon = page.locator('.header-subnav');
    for (const [hash, title, shown, hidden] of [
      ['#phrase-library', locale === 'ja' ? 'ドイツ語の記事' : 'German learning articles', articles, roadmap],
      ['#learning-routes', locale === 'ja' ? 'ドイツ語学習ロードマップ' : 'German learning roadmap', roadmap, articles]
    ]) {
      const tab = ribbon.locator(`[href$="${hash}"]`);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-current', 'location');
      await expect(heading.getByText(title, { exact: true })).toBeVisible();
      await expect(features).toBeHidden();
      await expect(hidden).toBeHidden();
      await expect(shown).toBeVisible();
      await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(2);
    }

    const card = roadmap.locator('[data-learn-route-card]:visible').first();
    const photo = await card.locator('.life-media').boundingBox();
    const copy = await card.locator('.life-card-copy').boundingBox();
    expect(photo.x + photo.width).toBeLessThanOrEqual(copy.x);
    await page.goBack();
    await expect(articles).toBeVisible();
    await expect(roadmap).toBeHidden();
    await page.goBack();
    await expect(features).toBeVisible();
    await page.goForward();
    await expect(articles).toBeVisible();
  }
});
