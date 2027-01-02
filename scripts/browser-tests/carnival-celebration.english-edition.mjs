import { test, expect } from '@playwright/test';

const route = lang => '/germany/' + lang + '/events/nrw-carnival-2027/';
const layer = '.carnival-celebration-layer';
const canvas = '.carnival-celebration-canvas';
const greeting = '.carnival-celebration-greeting';
const veil = '.carnival-celebration-veil';
const replay = '.carnival-celebration-button';
const dismiss = '.carnival-celebration-dismiss';

async function pixels(page) {
  return page.locator(canvas).evaluate(el => {
    const { width, height } = el;
    const data = el.getContext('2d').getImageData(0, 0, width, height).data;
    const step = Math.max(2, Math.floor(width / 380));
    let colored = 0, center = 0, wings = 0;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const i = (y * width + x) * 4;
        const [r, g, b, a] = data.subarray(i, i + 4);
        if (a < 65 || Math.max(r,g,b) - Math.min(r,g,b) < 30) continue;
        colored++;
        if (x > width * .37 && x < width * .63) center++;
        if (x < width * .26 || x > width * .74) wings++;
      }
    }
    return { colored, center, wings };
  });
}
for (const lang of ['ja', 'en']) {
  test('Carnival ' + lang + ': automatic 10-second foil and ribbon celebration', async ({ page }, testInfo) => {
    const start = new Date('2027-01-02T10:00:00+01:00');
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1000));
    await page.goto(route(lang), { waitUntil: 'domcontentloaded' });
    await expect(page.locator(canvas)).toHaveCount(1);
    await expect(page.locator(canvas)).toHaveCSS('pointer-events', 'none');
    await expect(page.locator(layer)).toHaveCSS('pointer-events', 'none');
    await expect(page.locator(canvas)).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator(dismiss)).toBeVisible();
    await expect(page.locator(replay)).toHaveText(lang === 'ja' ? '演出を停止' : 'Stop celebration');

    await page.clock.fastForward(1900);
    await expect(page.locator(greeting)).toBeHidden();
    const earlyOpacity = await page.locator(veil).evaluate(el => Number(getComputedStyle(el).opacity));
    expect(earlyOpacity).toBeGreaterThan(0);
    expect((await pixels(page)).colored).toBeGreaterThan(10);

    await page.clock.fastForward(1600);
    await expect(page.locator(greeting)).toBeVisible();
    await expect(page.locator(greeting)).toContainText('ALAAF!');
    await expect(page.locator(greeting)).toContainText('HELAU!');
    await expect(page.locator(greeting)).toContainText('KARNEVAL 2027');
    const midOpacity = await page.locator(veil).evaluate(el => Number(getComputedStyle(el).opacity));
    expect(midOpacity).toBeLessThan(earlyOpacity);
    expect((await pixels(page)).colored).toBeGreaterThan(15);
    const headingFits = await page.locator('.carnival-celebration-title span').evaluateAll(nodes =>
      nodes.every(el => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }));
    expect(headingFits).toBeTruthy();
    await page.screenshot({path:testInfo.outputPath('carnival-greeting.png')});

    await page.clock.fastForward(1600);
    await expect(page.locator(greeting)).toBeHidden();
    await expect(page.locator(veil)).toHaveCSS('opacity', '0');
    await expect(page.locator(canvas)).toHaveCount(1);
    expect((await pixels(page)).wings).toBeGreaterThan(5);
    await page.screenshot({path:testInfo.outputPath('carnival-readable-5s.png')});
    await page.clock.fastForward(3200);
    await expect(page.locator(veil)).toHaveCSS('opacity', '0');
    await expect(page.locator(greeting)).toBeHidden();
    expect((await pixels(page)).wings).toBeGreaterThan(5);
    await page.clock.fastForward(2300);
    await expect(page.locator(layer)).toHaveCount(0);
    await expect(page.locator(replay)).toHaveText(lang === 'ja' ? 'カーニバルを楽しむ' : 'Celebrate Carnival');
    await page.clock.resume();
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(page.locator(canvas)).toHaveCount(1);
    await page.locator(dismiss).click();
    await expect(page.locator(layer)).toHaveCount(0);
    await page.locator(replay).click();
    await expect(page.locator(canvas)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator(layer)).toHaveCount(0);
  });
}

test('Carnival: reduced motion preference and article-only scope', async ({ page }) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(route('ja'), {waitUntil:'domcontentloaded'});
  await expect(page.locator(canvas)).toHaveCount(0);
  await expect(page.locator(replay)).toBeHidden();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator(canvas)).toHaveCount(1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator(layer)).toHaveCount(0);
  await page.goto('/germany/ja/events/cologne-carnival-2026-27-guide/', {waitUntil:'domcontentloaded'});
  await expect(page.locator('script[src*="carnival-celebration"]')).toHaveCount(0);
  await expect(page.locator(replay)).toHaveCount(0);
  await page.goto('/germany/en/events/germany-new-year-2026-27/', {waitUntil:'domcontentloaded'});
  await expect(page.locator('script[src*="carnival-celebration"]')).toHaveCount(0);
});
