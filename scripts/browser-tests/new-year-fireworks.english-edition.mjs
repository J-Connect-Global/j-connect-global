import { test, expect } from '@playwright/test';

const route = lang => '/germany/' + lang + '/events/germany-new-year-2026-27/';
const canvas = '.new-year-fireworks-canvas';
const replay = '.new-year-fireworks-button';
const january1 = new Date('2027-01-01T10:00:00+01:00');

for (const lang of ['ja', 'en']) {
  test('New Year: ' + lang + ' automatic fireworks, timeout and replay', async ({ page }) => {
    await page.clock.setFixedTime(january1);
    await page.goto(route(lang), { waitUntil: 'domcontentloaded' });
    await expect(page.locator(canvas)).toHaveCount(1);
    await expect(page.locator(canvas)).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator(canvas)).toHaveCSS('pointer-events', 'none');
    await expect(page.locator(replay)).toHaveText(lang === 'ja' ? '花火を停止' : 'Stop fireworks');
    await expect(page.locator(canvas)).toHaveCount(0, { timeout: 8000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator(replay)).toHaveText(lang === 'ja' ? '花火を楽しむ' : 'Celebrate with fireworks');
    await expect(page.locator(canvas)).toHaveCount(0);
    await page.locator(replay).click();
    await expect(page.locator(canvas)).toHaveCount(1);
    await page.locator(replay).click();
    await expect(page.locator(canvas)).toHaveCount(0);
  });
}

test('New Year: mobile viewport, non-seasonal replay and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2027-02-01T10:00:00+01:00'));
  await page.goto(route('ja'), { waitUntil: 'domcontentloaded' });
  await expect(page.locator(replay)).toBeVisible();
  await expect(page.locator(canvas)).toHaveCount(0);
  await page.locator(replay).click();
  await expect(page.locator(canvas)).toHaveCount(1);
  const bounds = await page.locator(canvas).boundingBox();
  expect(bounds.width).toBe(390);
  expect(bounds.height).toBe(844);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator(canvas)).toHaveCount(0);
  await expect(page.locator(replay)).toBeHidden();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator(canvas)).toHaveCount(0);
  await expect(page.locator(replay)).toBeHidden();
});

test('New Year: no fireworks are loaded on unrelated routes', async ({ page }) => {
  await page.clock.setFixedTime(january1);
  await page.goto('/germany/ja/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('script[src*="new-year-fireworks"]')).toHaveCount(0);
  await expect(page.locator(replay)).toHaveCount(0);
});
