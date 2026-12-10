import { expect, test } from '@playwright/test';

const dataRoute = '**/assets/data/medical/items.json';
const listing = {
  id: 'medical-retry-example',
  name: 'サンプル診療所',
  name_en: 'Example clinic',
  category: 'clinic',
  region: 'Berlin'
};

for (const [locale, retryLabel, errorTitle, listingName] of [
  ['ja', '再読み込み', '医療リソースを一時的に表示できません', listing.name],
  ['en', 'Try again', 'Healthcare listings are temporarily unavailable', listing.name_en]
]) {
  const medicalUrl = `/germany/${locale}/medical/`;

  test(`${locale} medical directory recovers after an HTTP error`, async ({ page }) => {
    let response = { status: 503 };
    await page.route(dataRoute, route => route.fulfill(response));
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    await page.goto(medicalUrl);

    const guide = page.locator('#main-content').getByRole('link', { name: '116117', exact: true });
    const listingStatus = page.locator('#statusBox');
    const retry = listingStatus.getByRole('button', { name: retryLabel, exact: true });
    await expect(guide).toBeVisible();
    await expect(listingStatus.getByText(errorTitle, { exact: true })).toBeVisible();
    await expect(retry).toBeVisible();
    await expect(listingStatus.locator('[data-reset-filters]')).toHaveCount(0);
    await expect(listingStatus.getByRole('link')).toHaveAttribute('href', `/germany/${locale}/contact/`);
    await expect(page.locator('#resultsSummary')).toBeHidden();
    await expect(page.locator('.view-toggle-wrap')).toBeHidden();
    await expect(page.locator('.filters')).toBeHidden();

    response = { json: { items: [listing] } };
    await retry.click();

    await expect(page.locator('#cards').getByRole('heading', { name: listingName, exact: true })).toBeVisible();
    await expect(page.locator('#resultsSummary')).toBeVisible();
    await expect(page.locator('.view-toggle-wrap')).toBeVisible();
    await expect(listingStatus).toBeHidden();
    await expect(guide).toBeVisible();
    await expect(page).toHaveURL(url => url.pathname === medicalUrl);
  });

  test(`${locale} medical directory keeps its official guide when listings are intentionally empty`, async ({ page }) => {
    await page.route(dataRoute, route => route.fulfill({ json: { items: [], validation: { intentionally_empty: true } } }));
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    await page.goto(medicalUrl);

    await expect(page.locator('#mainLayout')).toHaveClass(/medical-empty-mode/);
    await expect(page.locator('#medicalDirectory')).toBeHidden();
    await expect(page.locator('#statusBox [data-retry-load]')).toHaveCount(0);
    await expect(page.locator('#main-content').getByRole('link', { name: '116117', exact: true })).toBeVisible();
  });
}
