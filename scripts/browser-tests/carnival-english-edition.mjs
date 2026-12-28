import { test, expect } from '@playwright/test';

const cities = ['cologne','duesseldorf','bonn','aachen','muenster','dortmund','moenchengladbach'];
for (const lang of ['ja','en']) {
  for (const city of ['nrw', ...cities]) {
    test(`Illustrated carnival maps and photos / ${lang} / ${city}`, async ({ page }) => {
      const region = city === 'nrw';
      const slug = region ? 'nrw-carnival-2027' : city + '-carnival-2026-27-guide';
      await page.goto('/germany/' + lang + '/events/' + slug + '/', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.ks-panel.ks-festival .ks-map')).toHaveCount(['duesseldorf','bonn'].includes(city) ? 2 : 1);
      await expect(page.locator('.ks-modes')).toHaveCount(0);
      await expect(page.locator('.ks-plus').first()).toBeVisible();
      const photos = page.locator('.ks-places img.ks-preview, .ks-places img.ks-photo');
      await expect(photos).toHaveCount(region ? 7 : ['cologne','duesseldorf'].includes(city) ? 10 : 8);
      await page.locator('.ks-places img.ks-preview, .ks-places img.ks-photo, .article-inline-figure img').evaluateAll(images => Promise.all(images.map(img => {
        img.loading = 'eager';
        return img.decode();
      })));
      await page.evaluate(async () => {
        const urls = [...document.querySelectorAll('.ks-map svg image')].map(el => el.getAttribute('href'));
        const frame = getComputedStyle(document.querySelector('.ks-title')).backgroundImage.split('url("')[1]?.split('")')[0];
        if (!frame || !urls.length) throw Error('Missing map or frame');
        await Promise.all([...urls,frame].map(src => {
          const img = new Image();
          img.src = src;
          return img.decode();
        }));
      });
      for (const dark of [false,true]) {
        if (await page.evaluate(() => document.documentElement.dataset.theme === 'dark') !== dark)
          await page.locator('[data-theme-toggle]').first().evaluate(button => button.click());
        await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme === 'dark')).toBe(dark);
        await expect(page.locator('.ks-layout').first()).toHaveCSS('display','block');
        if (region) {
          const headings = page.locator('.article-body h3.venue-heading');
          await expect(headings).toHaveCount(7);
          await expect(headings.first()).toHaveCSS('border-left-width','3px');
        }
        const issues = await page.evaluate(() => {
          const nodes = document.querySelectorAll('.ks-chart, .ks-map, .ks-map svg image, .ks-places img.ks-preview, .ks-places img.ks-photo, .article-inline-figure img, .article-body h3.venue-heading');
          return [...nodes].filter(el => {
            const r = el.getBoundingClientRect();
            return !r.width || !r.height || r.left < -1 || r.right > innerWidth+1 ||
              (el instanceof HTMLImageElement && (!el.naturalWidth || el.classList.contains('is-fallback-image'))) ||
              getComputedStyle(el).visibility === 'hidden';
          }).map(el => el.outerHTML.slice(0,100));
        });
        expect(issues).toEqual([]);
      }
    });
  }
}
