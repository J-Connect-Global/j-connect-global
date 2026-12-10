import { expect, test } from '@playwright/test';

async function openEnglishEvents(page, baseURL) {
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.goto('/germany/en/events/?section=events#events');
  await page.getByRole('button', { name: 'Decline' }).click();
  const events = page.locator('#events');
  const toggle = events.locator('.jc-filter-toggle');
  if (await toggle.isVisible()) await toggle.click();
  return events;
}

test('English event language filters name the language and clear empty results', async ({ page, baseURL }) => {
  const events = await openEnglishEvents(page, baseURL);
  const language = events.getByRole('combobox', { name: 'Event language' });
  await expect(language.locator('option')).toHaveText(['All', 'Japanese', 'German', 'English', 'Multilingual']);
  await language.selectOption({ label: 'Japanese' });
  await expect(language).toHaveValue('ja');
  await events.getByRole('searchbox', { name: 'Keyword' }).fill('jconnect-no-event-matches');
  const count = events.locator('[data-event-count]');
  await expect(count).toHaveText(/^Showing 0 of \d+$/);
  const empty = events.locator('[data-events-empty]');
  await expect(empty.getByRole('heading', { name: 'No matching events' })).toBeVisible();
  await empty.getByRole('button', { name: 'Clear filters' }).click();
  await expect(language).toHaveValue('all');
  await expect(empty).toBeHidden();
});

test.describe('English event dates use Germany’s calendar', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('city filters keep ongoing markets and separate future dates from past ones', async ({ page, baseURL }) => {
    await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'));
    const events = await openEnglishEvents(page, baseURL);
    const filter = name => events.getByRole('combobox', { name });
    const card = slug => events.locator(`[data-events-card][href="/germany/en/events/${slug}/"]`);
    const cologne = card('cologne-christmas-markets-2026-guide');
    const duesseldorf = card('christmas-markets-duesseldorf');
    const carnival = card('cologne-carnival-2026-27-guide');
    await filter('City or region').selectOption('koln');
    await expect(cologne).toBeVisible();
    await expect(duesseldorf).toBeHidden();
    for (const period of ['upcoming', 'week', 'month']) {
      await filter('When').selectOption(period);
      await expect(cologne).toBeVisible();
    }
    await expect(carnival).toBeHidden();
    await filter('When').selectOption('upcoming');
    await expect(carnival).toBeVisible();
    await filter('When').selectOption('past');
    await expect(cologne).toBeHidden();
    await expect(carnival).toBeHidden();
    await filter('City or region').selectOption('duesseldorf');
    await filter('When').selectOption('upcoming');
    await expect(duesseldorf).toBeVisible();
    await expect(cologne).toBeHidden();

    await page.clock.setFixedTime(new Date('2027-01-10T23:10:00Z'));
    await filter('City or region').selectOption('koln');
    await expect(cologne).toBeHidden();
    await filter('When').selectOption('past');
    await expect(cologne).toBeVisible();
  });
});
