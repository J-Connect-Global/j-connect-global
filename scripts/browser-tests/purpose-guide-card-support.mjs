import { expect } from '@playwright/test';
import { assertNoHorizontalOverflow, assertWcagTextContrast, openRoute } from './support.mjs';

export async function verifyPurposeGuideCards(page, expectedColumns) {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await openRoute(page, '/germany/ja/living/#procedures');
  const section = page.locator('#procedures');
  const cards = section.locator('.living-route-card');
  await expect(cards).toHaveCount(8);
  const routes = await cards.locator('.living-route-main').evaluateAll(links => links.map(link => new URL(link.href).pathname));
  expect(routes).toEqual(['new-arrival', 'housing', 'family', 'work', 'health', 'money', 'residence', 'return'].map(slug => `/germany/ja/living/routes/${slug}/`));
  const images = cards.locator('.living-route-media img');
  await expect(images).toHaveCount(8);
  expect(new Set(await images.evaluateAll(nodes => nodes.map(node => node.getAttribute('src')))).size).toBe(8);
  for (const card of await cards.all()) {
    await expect(card.locator('.living-route-articles a')).toHaveCount(3);
    const photo = card.locator('img');
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    await expect(photo).toHaveAttribute('alt', /AI生成イメージ/);
  }
  const columnCount = await cards.evaluateAll(nodes => new Set(nodes.map(node => Math.round(node.getBoundingClientRect().left))).size);
  expect(columnCount).toBe(expectedColumns);
  const bounds = await cards.first().evaluate(card => {
    const image = card.querySelector('img');
    return { card: card.getBoundingClientRect().width, image: image.getBoundingClientRect().width, height: image.getBoundingClientRect().height };
  });
  if (expectedColumns === 1) {
    expect(bounds.image / bounds.card).toBeGreaterThan(.30);
    expect(bounds.image / bounds.card).toBeLessThan(.45);
    expect(bounds.height).toBeGreaterThanOrEqual(100);
  } else {
    expect(bounds.image / bounds.card).toBeGreaterThan(.95);
  }
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    await assertWcagTextContrast(page, '#procedures .living-route-copy h3', `${theme} guide category heading`);
    await assertWcagTextContrast(page, '#procedures .living-route-articles a', `${theme} guide article link`);
    await assertNoHorizontalOverflow(page);
  }
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  return { section, cards };
}
