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

test('Section titles and shared photo-list preferences agree across editions', async ({ page }) => {
  test.setTimeout(60_000);
  const first = {};
  for (const locale of ['ja','en']) {
    for (const route of sections) {
      await open(page, `/germany/${locale}/${route}`);
      const heading = page.locator('h1.jc-pillar-title');
      await expect(heading).toBeVisible();
      const typography = await heading.evaluate(node => {
        const style = getComputedStyle(node);
        return [style.fontFamily, style.fontWeight, style.fontSize, style.borderInlineStartWidth];
      });
      first[locale] ??= typography;
      expect(typography).toEqual(first[locale]);
      expect(typography.at(-1)).toBe('5px');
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
      for (const selector of ['.directory-list-heading', '.jobs-hero-box']) {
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
