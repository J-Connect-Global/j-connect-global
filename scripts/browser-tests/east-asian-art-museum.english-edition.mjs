import { test, expect } from '@playwright/test';

const slug = 'cologne-east-asian-art-museum-2026';
const photoKeys = ['exterior', 'pond', 'bodhisattva', 'scroll', 'celadon', 'lacquer'];

for (const language of ['ja', 'en']) {
  test(`Museum visit guide uses credited real photographs and readable visitor information (${language})`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    const route = `/germany/${language}/events/${slug}/`;
    const response = await page.goto(route);
    expect(response.ok()).toBe(true);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://j-connect-global.com' + route);
    const photos = page.locator('article img[src*="/cologne-mok-"][src$=".webp"]');
    await expect(photos).toHaveCount(photoKeys.length);
    for (const key of photoKeys) {
      const photo = photos.and(page.locator(`img[src$="/cologne-mok-${key}.webp"]`));
      await expect(photo).toHaveCount(1);
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate(img => img.complete && img.naturalWidth > 0 && Boolean(img.alt))).toBe(true);
      await expect(photo.locator('xpath=ancestor::figure[1]').locator('.article-photo-credit a[href*="commons.wikimedia.org"]')).toHaveCount(1);
    }
    const body = page.locator('.article-body');
    await expect(body).toContainText(language === 'ja' ? '9.50ユーロ' : '€9.50');
    await expect(body).toContainText('Universitätsstraße');
    await expect(body.locator('img[src*="cologne-museum-visit-plan"]')).toHaveCount(0);
    const diagram = body.locator('img[src$="/cologne-mok-comparison-20261231.svg"]');
    await expect(diagram).toHaveCount(1);
    await diagram.scrollIntoViewIfNeeded();
    await expect.poll(() => diagram.evaluate(img => img.complete && img.naturalWidth > 0 && Boolean(img.alt.trim()))).toBe(true);
    const diagramFigure = diagram.locator('xpath=ancestor::figure[1]');
    await expect(diagramFigure.locator('figcaption')).toBeVisible();
    const comparison = diagramFigure.locator('xpath=following-sibling::div[1]//table');
    await expect(comparison.locator('thead th')).toHaveCount(2);
    await expect(comparison.locator('tbody tr')).toHaveCount(3);
    const trigger = body.locator('a.article-inline-image-zoom[href$="/cologne-mok-scroll.webp"]');
    await trigger.scrollIntoViewIfNeeded();
    await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    await trigger.click();
    const dialog = page.locator('#jc-article-image-dialog');
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
  });
}
