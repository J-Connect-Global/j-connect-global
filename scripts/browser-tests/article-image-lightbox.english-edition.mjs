import { expect, test } from '@playwright/test';

const asset = '/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp';
for (const edition of ['ja', 'en']) {
  test('Article images enlarge without leaving the current page (' + edition + ')', async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    const route = '/germany/' + edition + '/events/cologne-christmas-markets-2026-guide/';
    const response = await page.goto(route);
    expect(response.ok()).toBe(true);
    const link = page.locator('a.article-inline-image-zoom[href="' + asset + '"]');
    await expect(link).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(link).not.toHaveAttribute('target', '_blank');
    await link.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    const originalUrl = page.url();
    const pages = context.pages().length;
    await link.click();
    const dialog = page.locator('#jc-article-image-dialog');
    const image = dialog.locator('img');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('open', '');
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(node => ({ width: node.naturalWidth, height: node.naturalHeight }))).toEqual({ width: 1440, height: 960 });
    await expect(image).toHaveAttribute('src', new URL(asset, originalUrl).href);
    expect(page.url()).toBe(originalUrl);
    expect(context.pages().length).toBe(pages);
    const fit = dialog.getByRole('button', { name: edition === 'ja' ? '全体表示' : 'Fit to screen' });
    const actual = dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' });
    const close = dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' });
    await expect(close).toBeFocused();
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    const fittedWidth = await image.evaluate(node => node.getBoundingClientRect().width);
    expect(fittedWidth).toBeLessThanOrEqual(page.viewportSize().width);
    await actual.click();
    await expect(actual).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => image.evaluate(node => Math.round(node.getBoundingClientRect().width))).toBe(1440);
    if (page.viewportSize().width < 1440) {
      expect(await dialog.locator('.jc-article-lightbox-viewport').evaluate(node => node.scrollWidth > node.clientWidth)).toBe(true);
    }
    await fit.click();
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(link).toBeFocused();
    await expect.poll(() => page.evaluate(y => Math.abs(window.scrollY - y), before)).toBeLessThanOrEqual(4);
    await link.press('Space');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(link).toBeFocused();
    await link.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(1, 1);
    await expect(dialog).not.toBeVisible();
    expect(page.url()).toBe(originalUrl);
    expect(context.pages().length).toBe(pages);
  });

  test('Shared lightbox uses original SVG and handles a missing image (' + edition + ')', async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    const response = await page.goto('/germany/' + edition + '/living/uae-travel-guide/');
    expect(response.ok()).toBe(true);
    const link = page.locator('a.article-inline-image-zoom[href$="uae-route-overview.svg"]').first();
    await expect(link).toHaveAttribute('aria-haspopup', 'dialog');
    const href = await link.getAttribute('href');
    const originalUrl = page.url();
    const pages = context.pages().length;
    await link.click();
    const dialog = page.locator('#jc-article-image-dialog');
    const image = dialog.locator('img');
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', new URL(href, originalUrl).href);
    await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    const close = dialog.getByRole('button', { name: edition === 'ja' ? '画像を閉じる' : 'Close image' });
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(link).toBeFocused();
    // Simulate an unavailable original without touching the actual asset or thumbnail.
    await link.evaluate(node => node.setAttribute('href', '/assets/images/living/nonexistent-lightbox-test.webp'));
    await page.route('**/nonexistent-lightbox-test.webp', route => route.fulfill({ status: 404, body: '' }));
    await link.click();
    await expect(dialog.getByRole('status')).toHaveText(edition === 'ja' ? '画像を読み込めませんでした。' : 'Could not load the image.');
    await expect(dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' })).toBeDisabled();
    await close.click();
    await expect(dialog).not.toBeVisible();
    expect(page.url()).toBe(originalUrl);
    expect(context.pages().length).toBe(pages);
  });
}
