import { expect, test } from '@playwright/test';

const editions = [
  { lang: 'ja', primary: ['ホーム', 'ニュース', '暮らし', '掲示板', 'ドイツ語', '求人'],
    transport: '交通', deck: '単語カード', travel: '観光・行事', family: '家族・医療' },
  { lang: 'en', primary: ['Home', 'News', 'Living', 'Community', 'German', 'Jobs'],
    transport: 'Transport', deck: 'Flashcards', travel: 'Trips & events', family: 'Family & health' }
];

for (const { lang, primary, transport, deck, travel, family } of editions) {
  const base = '/germany/' + lang + '/';

  test(`${lang} two-row navigation connects existing destinations`, async ({ page }) => {
    const ribbon = page.locator('.header-nav');
    const sections = page.locator('.header-subnav');
    await page.goto(base + 'events/news/db-2027-timetable-family-ticket/');
    await expect(ribbon.locator('[data-nav-label]')).toHaveText(primary);
    await expect(ribbon.locator('[aria-current]')).toHaveAccessibleName(primary[1]);
    await expect(sections.locator('[aria-current]')).toHaveText(transport);
    await ribbon.getByRole('link', { name: primary[1], exact: true }).click();
    await expect(page).toHaveURL(new RegExp(base + 'events/$'));
    await sections.getByRole('link', { name: transport, exact: true }).click();
    await expect(page.locator('#newsCategoryFilter')).toHaveValue('transport');
    await expect.poll(() => page.locator('#news').evaluate(section =>
      section.getBoundingClientRect().top >= document.querySelector('.site-header').getBoundingClientRect().bottom
    )).toBe(true);
    const matching = page.locator('[data-news-card]:visible');
    await expect(matching.first()).toBeVisible();
    expect((await matching.evaluateAll(cards => cards.every(card => card.dataset.newsCategory.split(' ').includes('transport'))))).toBe(true);
    await page.reload();
    await expect(sections.locator('[aria-current]')).toHaveText(transport);
    await ribbon.getByRole('link', { name: primary[2], exact: true }).click();
    await sections.getByRole('link', { name: family, exact: true }).click();
    await expect(sections.locator('[aria-current]')).toHaveText(family);
    const familyResults = page.locator('[data-living-results] article:visible');
    await expect(familyResults.first()).toBeVisible();
    expect(await familyResults.evaluateAll(cards => cards.every(card =>
      ['家族・子育て', '医療・健康'].includes(card.dataset.category)
    ))).toBe(true);
    await sections.getByRole('link', { name: travel, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(base + 'living/travel/$'));
    await expect(page.locator('main a[href$="/events/#events"]')).toBeVisible();
    await ribbon.getByRole('link', { name: primary[4], exact: true }).click();
    await sections.getByRole('link', { name: deck, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(base + 'learn-german/flashcards/$'));
    await expect(sections.locator('[aria-current]')).toHaveText(deck);
  });

  test(`${lang} two-row navigation fits desktop and narrow phones in both themes`, async ({ page }) => {
    test.setTimeout(60_000);
    const routes = ['living/', 'living/germany-bread-guide/', 'community/', 'learn-german/', 'events/'];
    for (const width of [1440, 320, 360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      for (const route of width === 320 ? routes : routes.slice(0, 2)) {
        await page.goto(base + route, { waitUntil: 'domcontentloaded' });
        for (const theme of ['light', 'dark']) {
          await page.evaluate(value => window.JCONNECT_THEME.applyTheme(value, true), theme);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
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

  test(`${lang} Home views preserve scroll and browser history`, async ({ page }) => {
    await page.goto(base);
    const view = page.locator('[data-home-view]');
    await expect(view).toHaveAttribute('data-home-view', 'featured');
    await page.evaluate(() => window.scrollTo({ top: 220, behavior: 'instant' }));
    const baseline = await page.evaluate(() => window.scrollY);
    expect(baseline).toBeGreaterThan(0);
    for (const name of ['guide', 'weekly', 'featured']) {
      const link = page.locator(`.header-subnav a[href$="?home=${name}"]`);
      await link.click();
      await expect(view).toHaveAttribute('data-home-view', name);
      await expect(link).toHaveAttribute('aria-current', 'location');
      await expect(view.locator(`[data-home-panel~="${name}"]`).first()).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(baseline);
    }
    await page.goBack();
    await expect(view).toHaveAttribute('data-home-view', 'weekly');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(baseline);
    await page.goBack();
    await expect(view).toHaveAttribute('data-home-view', 'guide');
    await page.goForward();
    await expect(view).toHaveAttribute('data-home-view', 'weekly');
    await page.reload();
    await expect(view).toHaveAttribute('data-home-view', 'weekly');
  });
}
