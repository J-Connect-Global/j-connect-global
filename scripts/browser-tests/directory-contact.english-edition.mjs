import { expect, test } from '@playwright/test';

async function openDirectory(page, directory) {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.goto(`/germany/en/${directory}/`);
}

function contactLink(page) {
  return page.locator('#statusBox').getByRole('link', { name: 'Request a listing or correction' });
}

for (const directory of ['eat', 'shopping', 'medical']) {
  test(`English ${directory} no-match message opens English contact`, async ({ page }) => {
    if (directory === 'medical') {
      await page.route('**/assets/data/medical/items.json', route => route.fulfill({
        json: { items: [
          { id: 'medical-contact-berlin', name_en: 'Example clinic', category: 'clinic', region: 'Berlin' },
          { id: 'medical-contact-hamburg', name_en: 'Example practice', category: 'hausarzt', region: 'Hamburg' }
        ] }
      }));
    }
    await openDirectory(page, directory);
    await expect(page.locator('#cards .jc-result-card').first()).toBeVisible();
    const showFilters = page.locator('.jc-filter-toggle[aria-expanded="false"]');
    if (await showFilters.isVisible()) await showFilters.click();
    await page.locator('#keywordInput').fill('jconnect-no-directory-match-942');
    const contact = contactLink(page);
    await expect(contact).toBeVisible();
    await expect(contact).toHaveAttribute('href', '/germany/en/contact/');
    await contact.click();
    await expect(page).toHaveURL(url => url.pathname === '/germany/en/contact/');
  });
}

test('English shopping empty and load-error messages link to English contact', async ({ page }) => {
  let response = { json: { items: [], validation: { intentionally_empty: true } } };
  await page.route('**/assets/data/shopping/items.json', route => route.fulfill(response));
  await openDirectory(page, 'shopping');
  await expect(contactLink(page)).toHaveAttribute('href', '/germany/en/contact/');

  response = { status: 503, body: 'Unavailable' };
  await page.reload();
  await expect(page.locator('#statusBox [data-retry-load]')).toBeVisible();
  const contact = contactLink(page);
  await expect(contact).toHaveAttribute('href', '/germany/en/contact/');
  await contact.click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/en/contact/');
});
