import { expect, test } from '@playwright/test';

async function openEvents(page, baseURL, { locale = 'en', eventDetails, query = '?section=events' } = {}) {
  const origin = new URL(baseURL).origin;
  await page.route('**/*', async route => {
    if (new URL(route.request().url()).origin !== origin) return route.abort();
    if (!eventDetails || route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch();
    let index = 0;
    const body = (await response.text()).replace(/<a\b[^>]*\bdata-events-card\b[^>]*>/g, card => {
      const details = eventDetails[index++] || {};
      return card.replace(/data-event-(format|language|price)="[^"]*"/g,
        (_, field) => `data-event-${field}="${details[field] || ''}"`);
    });
    return route.fulfill({ response, body });
  });
  await page.goto(`/germany/${locale}/events/${query}#events`);
  await page.getByRole('button', { name: locale === 'ja' ? '拒否する' : 'Decline' }).click();
  const events = page.locator('#events');
  const toggle = events.locator('.jc-filter-toggle');
  if (await toggle.isVisible()) await toggle.click();
  return events;
}

for (const locale of ['ja', 'en']) {
  test(`${locale} event filters explain unavailable details without hiding listings`, async ({ page, baseURL }) => {
    const events = await openEvents(page, baseURL, {
      locale, eventDetails: [], query: '?section=events&format=in-person&language=ja&price=free'
    });
    const notice = locale === 'ja'
      ? '現在の掲載情報に含まれていない項目は、絞り込みに使えません。'
      : 'The current listings don’t include the details needed for the unavailable filters.';
    await expect(events.locator('#eventMetadataNotice')).toHaveText(notice);
    await expect(events.locator('#eventMetadataNotice')).toBeVisible();
    const cards = events.locator('[data-events-card]');
    await expect(events.locator('[data-events-card]:visible')).toHaveCount(await cards.count());
    for (const field of ['format', 'language', 'price']) {
      const filter = events.locator(`[data-event-filter="${field}"]`);
      await expect(filter).toBeDisabled();
      await expect(filter).toHaveValue('all');
      await expect(filter).toHaveAccessibleDescription(notice);
    }
    await expect(events.locator('[data-event-filter="area"]')).toBeEnabled();
  });
}

test('English event detail filters use available metadata and clear empty results', async ({ page, baseURL }) => {
  const events = await openEvents(page, baseURL, {
    eventDetails: [{ format: 'in-person', language: 'ja', price: 'free' }]
  });
  await expect(events.locator('#eventMetadataNotice')).toBeHidden();
  const language = events.getByRole('combobox', { name: 'Event language' });
  await expect(language.locator('option')).toHaveText(['All', 'Japanese', 'German', 'English', 'Multilingual']);
  await language.selectOption({ label: 'Japanese' });
  await expect(language).toHaveValue('ja');
  await events.locator('[data-event-filter="format"]').selectOption('in-person');
  await events.locator('[data-event-filter="price"]').selectOption('free');
  await expect(events.locator('[data-events-card]:visible')).toHaveCount(1);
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
    const events = await openEvents(page, baseURL);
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
