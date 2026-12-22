import { test, expect } from '@playwright/test';

for (const lang of ['ja', 'en']) {
  test(`Living combines guides, events and columns in date order (${lang})`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    const root = '/germany/' + lang + '/';
    await page.goto(root + 'living/');
    const cards = page.locator('[data-living-results] article');
    const entries = await cards.evaluateAll(nodes => nodes.map(node => ({
      url: node.querySelector('a').pathname,
      date: node.querySelector('time').dateTime,
      kind: node.dataset.kind
    })));
    expect(new Set(entries.map(row => row.url)).size).toBe(entries.length);
    expect(entries.every(row => row.url.startsWith(root) && !row.url.includes('/events/news/'))).toBe(true);
    const dates = entries.map(row => row.date);
    expect(dates).toEqual([...dates].sort().reverse());
    const search = page.locator('[data-living-search]');
    const ribbon = page.locator('.header-subnav');
    for (const [kind, slug, query, tab] of [
      ['event', 'nrw-christmas-markets-after-christmas-2026', lang === 'ja' ? 'クリスマス後 ケルン' : 'Christmas Cologne', lang === 'ja' ? '観光・イベント' : 'Travel & events'],
      ['column', 'germany-flour-types-405-550', lang === 'ja' ? '小麦粉 ４０５' : 'flour 405', lang === 'ja' ? '文化・コラム' : 'Culture & columns']
    ]) {
      const row = cards.filter({ has: page.locator('a[href$="/' + slug + '/"]') });
      await search.fill(query);
      await expect(row).toBeVisible();
      await expect(row).toHaveAttribute('data-kind', kind);
      await search.clear();
      await ribbon.getByRole('link', {name:tab, exact:true}).click();
      await expect(row).toBeVisible();
      await expect(page.locator('[data-kind="guide"]:visible').first()).toBeVisible();
      await expect(page.locator('[data-kind="' + (kind === 'column' ? 'event' : 'column') + '"]:visible')).toHaveCount(0);
      await ribbon.getByRole('link', {name:lang === 'ja' ? 'すべて' : 'All', exact:true}).click();
    }
    await expect(page.locator('[data-living-results] a[href$="/german-berliner-krapfen-silvester/"]')).toBeVisible();
    await expect(page.locator('[data-living-save]')).toHaveCount(entries.length);
  });
}

test('NEW lasts seven Berlin calendar days from publication, independent of edits', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-28T22:59:00Z'));
  await page.goto('/germany/ja/living/');
  const badge = page.locator('[data-living-results] [data-new] h3').first();
  await expect(badge).toBeVisible();
  expect(await badge.evaluate(node => getComputedStyle(node, '::before').content)).toBe('"NEW"');
  const sample = await page.evaluate(() => {
    const grid = document.createElement('div');
    for (const date of ['2026-12-21', '2026-12-22', '2026-12-28', '2026-12-29', '']) {
      const card = document.createElement('article');
      card.dataset.published = date;
      card.dataset.updated = '2026-12-28';
      grid.append(card);
    }
    window.JConnectListViews.markNew(grid);
    return [...grid.children].map(card => card.hasAttribute('data-new'));
  });
  expect(sample).toEqual([false, true, true, false, false]);
  await page.clock.setFixedTime(new Date('2026-12-28T23:00:00Z'));
  await page.reload();
  await expect(page.locator('[data-published="2026-12-22"][data-new]')).toHaveCount(0);
});
