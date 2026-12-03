import { expect, test } from '@playwright/test';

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
