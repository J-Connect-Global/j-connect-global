import { expect, test } from '@playwright/test';
import { openRoute } from './support.mjs';

for (const language of ['ja', 'en']) {
  test(`News archive uses publication dates (${language})`, async ({ page }) => {
    await openRoute(page, `/germany/${language}/events/?news_category=community`);
    const grid = page.locator('#newsGrid');
    const cards = grid.locator('[data-news-card]');
    const rows = await cards.evaluateAll(elements => elements.map(card => ({
      published: card.dataset.published,
      date: card.dataset.newsDate,
      visibleDate: card.querySelector('time')?.textContent,
      datetime: card.querySelector('time')?.dateTime,
      url: card.querySelector('a.news-card-link')?.getAttribute('href'),
    })));
    expect(rows.length).toBeGreaterThan(2);
    for (const row of rows) {
      expect(row.published).toMatch(/^\\d{4}-\\d{2}-\\d{2}$/);
      expect(row.date).toBe(row.published);
      expect(row.visibleDate).toBe(row.published);
      expect(row.datetime).toBe(row.published);
    }
    expect(rows.map(row => row.date)).toEqual(rows.map(row => row.date).sort().reverse());
    for (const slug of ['europe-heatwave-basic-checks', 'world-cup-germany-basic-checks']) {
      const row = rows.find(row => row.url?.endsWith('/' + slug + '/'));
      expect(row?.date).toBe('2026-06-28');
    }
    await expect(page.locator('#newsPeriodFilter').locator('..')).toContainText(
      language === 'ja' ? '掲載日' : 'Publication date'
    );
  });
}
