import { test, expect } from '@playwright/test';

const route = lang => '/germany/' + lang + '/events/germany-new-year-2026-27/';
const canvas = '.new-year-fireworks-canvas';
const layer = '.new-year-fireworks-layer';
const replay = '.new-year-fireworks-button';
const dismiss = '.new-year-fireworks-dismiss';

for (const lang of ['ja', 'en']) {
  test('New Year: ' + lang + ' automatic ten-second fireworks on every load', async ({ page }, testInfo) => {
    await page.clock.install({ time: new Date('2027-01-01T10:00:00+01:00') });
    await page.clock.pauseAt(new Date('2027-01-01T10:00:01+01:00'));
    await page.goto(route(lang), { waitUntil: 'domcontentloaded' });
    await expect(page.locator(canvas)).toHaveCount(1);
    await expect(page.locator(canvas)).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator(canvas)).toHaveCSS('pointer-events', 'none');
    await expect(page.locator(layer)).toHaveCSS('pointer-events', 'none');
    await expect(page.locator(replay)).toHaveText(lang === 'ja' ? '花火を停止' : 'Stop fireworks');
    await expect(page.locator(dismiss)).toBeVisible();

    await page.clock.fastForward(3500);
    // Verify actual coloured trails and a dense, gold centre, not just an empty canvas.
    const pixels = await page.locator(canvas).evaluate(el => {
      const { width, height } = el;
      const data = el.getContext('2d').getImageData(0, 0, width, height).data;
      const step = Math.max(2, Math.floor(width / 400));
      let gold = 0, colour = 0;
      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          const index = (y * width + x) * 4;
          const [r, g, b, a] = data.subarray(index, index + 4);
          if (a < 75) continue;
          if (x > width * .20 && x < width * .80 && y > height * .25 && y < height * .55 &&
              r > 165 && g > 85 && b < r * .82) gold++;
          if (Math.max(r, g, b) - Math.min(r, g, b) > 40 && a > 110) colour++;
        }
      }
      return { gold, colour };
    });
    expect(pixels.gold).toBeGreaterThan(30);
    expect(pixels.colour).toBeGreaterThan(100);
    await page.screenshot({ path: testInfo.outputPath('fireworks-midpoint.png') });

    // Advance near the end, then past ten seconds. Browser time is virtual,
    // so the test is fast and independent of CI execution speed.
    await page.clock.fastForward(4800);
    await expect(page.locator(canvas)).toHaveCount(1);
    await page.clock.fastForward(2300);
    await expect(page.locator(layer)).toHaveCount(0);
    await expect(page.locator(replay)).toHaveText(lang === 'ja' ? '花火を楽しむ' : 'Celebrate with fireworks');

    // Same visitor, same date: the second load must still auto-start.
    await page.clock.resume();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator(canvas)).toHaveCount(1);
    await page.locator(dismiss).click();
    await expect(page.locator(layer)).toHaveCount(0);
    await page.locator(replay).click();
    await expect(page.locator(canvas)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator(layer)).toHaveCount(0);
  });
}

test('New Year: mobile viewport, year-round autoplay and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2027-02-01T10:00:00+01:00'));
  await page.goto(route('ja'), { waitUntil: 'domcontentloaded' });
  await expect(page.locator(replay)).toBeVisible();
  await expect(page.locator(canvas)).toHaveCount(1);
  const bounds = await page.locator(canvas).boundingBox();
  expect(bounds.width).toBe(390);
  expect(bounds.height).toBe(844);
  await expect(page.locator(dismiss)).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator(layer)).toHaveCount(0);
  await expect(page.locator(replay)).toBeHidden();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator(canvas)).toHaveCount(0);
  await expect(page.locator(replay)).toBeHidden();
});

test('New Year: no fireworks are loaded on unrelated routes', async ({ page }) => {
  await page.goto('/germany/ja/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('script[src*="new-year-fireworks"]')).toHaveCount(0);
  await expect(page.locator(replay)).toHaveCount(0);
});
