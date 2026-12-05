import { test, expect } from '@playwright/test';

for (const edition of ['ja', 'en']) {
  test(`Cologne Christmas guide is readable and its venue assets load (${edition})`, async ({ page }, testInfo) => {
    const url = `/germany/${edition}/events/cologne-christmas-markets-2026-guide/`;
    await page.goto(url);
    await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
    const article = page.locator('.article-body');
    await expect(page.locator('.article-hero-image')).toHaveAttribute('src', '/assets/img/events/cologne-christmas-markets-real-20261205.webp');
    await expect(page.locator('.article-hero-media .article-photo-credit')).toContainText('Dieter Jacobi');
    const socialDimensions = await page.evaluate(async () => {
      const source = document.querySelector('meta[property="og:image"]').content;
      const image = new Image();
      image.src = new URL(source).pathname;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    });
    expect(socialDimensions).toEqual({ width: 1200, height: 630 });
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    await expect(article).toContainText('2027');
    await expect(article).toContainText('Heumarkt');
    await expect(article.locator('table').first().locator('tbody tr')).toHaveCount(9);
    await expect(article.locator('[data-learn-de]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://j-connect-global.com${url}`);
    const venues = ['dom', 'alter-markt', 'heumarkt', 'harbour', 'engel', 'nikolausdorf', 'stadtgarten', 'mediapark'];
    const numberedHeadings = article.locator('h3').filter({ hasText: /^[①-⑧]/ });
    await expect(numberedHeadings).toHaveCount(8);
    for (const [index, venue] of venues.entries()) {
      const heading = numberedHeadings.nth(index);
      await expect(heading).toHaveText(new RegExp(`^${String.fromCharCode(0x2460 + index)} `));
      const figure = heading.locator('xpath=following-sibling::*[1]');
      await expect(figure).toHaveClass(/article-inline-figure/);
      await expect(figure.locator('img')).toHaveAttribute('src', `/assets/images/events/cologne-${venue}-real-20261205.webp`);
      // Credits belong to the photo they license and stay visible in both editions.
      await expect(figure.locator('figcaption .article-photo-credit a')).toHaveCount(2);
    }
    const timetableLabels = await article.locator('table').first().locator('tbody tr td:first-child').allTextContents();
    expect(timetableLabels.slice(0, 8).map(label => label.trim()[0])).toEqual(['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧']);
    expect(timetableLabels[8]).toContain('HEAVENUE');
    for (const asset of [...venues.map(venue => `cologne-${venue}-real-20261205`), 'cologne-heavenue-real-20261205', 'cologne-christmas-market-3d-winter-20261205']) {
      const image = article.locator(`img[src*="${asset}"]`);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    }
    const map = article.locator('img[src="/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp"]');
    await expect(map).toHaveCount(1);
    // With a width-descriptor srcset, naturalWidth is density-corrected to
    // the selected layout slot. Decode the actual original separately without srcset.
    await expect(map).toHaveAttribute('width', '1440');
    await expect(map).toHaveAttribute('height', '960');
    const originalDimensions = await map.evaluate(async node => {
      const original = new Image();
      original.src = node.src;
      await original.decode();
      return { width: original.naturalWidth, height: original.naturalHeight };
    });
    expect(originalDimensions).toEqual({ width: 1440, height: 960 });
    await expect(map.locator('xpath=ancestor::a[1]')).toHaveAttribute('href', '/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const relatedGuide = article.locator(`a[href="/germany/${edition}/events/columns/christmas-market-food-guide/"]`);
    await expect(relatedGuide).toBeVisible();
    expect((await page.request.get(`/germany/${edition}/events/columns/christmas-market-food-guide/`)).ok()).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`cologne-${edition}-${testInfo.project.name}.png`), fullPage: true });
  });
}
