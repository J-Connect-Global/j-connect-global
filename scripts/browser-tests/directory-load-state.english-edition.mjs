import { expect, test } from '@playwright/test';

const listings = [
  { slug: 'mock-alpha', name: 'Mock alpha', category: 'Example', region: 'Berlin' },
  { slug: 'mock-beta', name: 'Mock beta', category: 'Example', region: 'Berlin' }
];

for (const directory of ['eat', 'shopping']) {
  for (const [locale, retryLabel] of [['ja', '再読み込み'], ['en', 'Try again']]) {
    test(`${locale} ${directory} preserves the load state while filtering and retrying`, async ({ page }) => {
      let finishRetry;
      const retryResponse = new Promise(resolve => { finishRetry = resolve; });
      let requests = 0;
      await page.route(`**/assets/data/${directory}/items.json`, async route => {
        requests += 1;
        if (requests === 1) return route.fulfill({ status: 503 });
        await retryResponse;
        return route.fulfill({ json: { items: listings } });
      });
      await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
      await page.goto(`/germany/${locale}/${directory}/`);

      const status = page.locator('#statusBox');
      const retry = status.getByRole('button', { name: retryLabel, exact: true });
      const keyword = page.locator('#keywordInput');
      await expect(retry).toBeVisible();
      await keyword.fill('beta');
      await expect(retry).toBeVisible();
      await expect(status.locator('[data-reset-filters]')).toHaveCount(0);

      try {
        await retry.click();
        await expect(status).toHaveClass(/jc-loading-state/);
        await keyword.fill('alpha');
        await expect(status).toHaveClass(/jc-loading-state/);
      } finally {
        finishRetry();
      }

      const cards = page.locator('#cards .jc-result-card');
      await expect(cards).toHaveCount(1);
      await expect(cards).toContainText('Mock alpha');
      await expect(status).toBeHidden();
      await keyword.clear();
      await expect(cards).toHaveCount(2);
      expect(requests).toBe(2);
    });
  }
}

test('English shopping shows the filtered count and listing scope once', async ({ page }) => {
  let secondRegion = 'Berlin';
  await page.route('**/assets/data/shopping/items.json', route => route.fulfill({
    json: { items: [listings[0], { ...listings[1], region: secondRegion }] }
  }));
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.goto('/germany/en/shopping/');

  const summary = page.locator('#resultsSummary');
  await expect(summary).toHaveText('Berlin — 2 of 2 listings');
  await page.locator('#keywordInput').fill('alpha');
  await expect(summary).toHaveText('Berlin — 1 of 2 listings');

  secondRegion = 'Hamburg';
  await page.reload();
  await expect(summary).toHaveText('All areas — 2 of 2 listings');
});
