import { expect, test } from '@playwright/test';

for (const edition of ['ja', 'en']) {
  const asset = '/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp';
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

  test('Cologne venue thumbnails and overflow open the matching photos (' + edition + ')', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    await page.goto('/germany/' + edition + '/events/cologne-christmas-markets-2026-guide/');
    const venue = page.locator('[data-article-gallery]').nth(7);
    await venue.scrollIntoViewIfNeeded();
    await expect(venue).toHaveClass(/is-gallery-ready/);
    const previews = venue.locator('.cologne-gallery-previews');
    await expect(previews.locator('figure:visible')).toHaveCount(4);
    await expect(previews.locator('figure[data-gallery-overflow]:visible')).toHaveCount(0);
    const more = previews.getByRole('button', { name: edition === 'ja' ? '残り4枚の写真を見る' : 'View 4 more photos' });
    await expect(more).toHaveText('+4');
    const lead = venue.locator(':scope > figure');
    const layout = await venue.evaluate(node => {
      const photo = node.querySelector(':scope > figure img').getBoundingClientRect();
      const strip = node.querySelector('.cologne-gallery-previews').getBoundingClientRect();
      const caption = node.querySelector(':scope > figure figcaption').getBoundingClientRect();
      return photo.bottom <= strip.top && strip.bottom <= caption.top && strip.right <= innerWidth;
    });
    expect(layout).toBe(true);
    await expect(lead.locator('figcaption')).toBeVisible();

    const dialog = page.locator('#jc-article-image-dialog');
    const image = dialog.locator('img');
    const position = dialog.locator('.jc-article-gallery-position');
    const first = previews.getByRole('button').first();
    await first.click();
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', new URL(await first.getAttribute('href'), page.url()).href);
    await expect(position).toHaveText('2 / 8');
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();

    await more.click();
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', new URL(await more.getAttribute('href'), page.url()).href);
    await expect(position).toHaveText('5 / 8');
    await dialog.getByRole('button', { name: edition === 'ja' ? '次の写真' : 'Next photo' }).click();
    await expect(position).toHaveText('6 / 8');
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', new URL(await previews.locator('[data-gallery-overflow] a').first().getAttribute('href'), page.url()).href);
    await expect(dialog.locator('.jc-article-gallery-caption')).toContainText('KölnTourismus');
    await expect(dialog.getByRole('link', { name: 'CC BY-SA 4.0' })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(position).toHaveText('7 / 8');
    await page.keyboard.press('ArrowRight');
    await expect(position).toHaveText('8 / 8');
    await expect(image).toHaveAttribute('src', new URL('/assets/images/events/cologne-gallery-mediapark-4381846.webp', page.url()).href);
    await expect(dialog.getByRole('link', { name: 'CC BY-SA 4.0' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();
  });

  for (const [slug, leadImage] of [
    ['cologne-christmas-markets-2026-guide', 'cologne-mediapark-real-20261205'],
    ['christmas-markets-duesseldorf', 'duesseldorf-maerchen-real-20261206']
  ]) {
    test(`Venue enables photo navigation after delayed thumbnails (${slug}, ${edition})`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
      let releaseModule;
      let releaseThumbnails;
      const moduleAllowed = new Promise(resolve => { releaseModule = resolve; });
      const thumbnailsAllowed = new Promise(resolve => { releaseThumbnails = resolve; });
      const thumbnailPath = /\/assets\/data\/.*venue-galleries-(ja|en)\.json$/;
      await page.route('**/assets/js/cologne-venue-gallery.js', async route => {
        await moduleAllowed;
        await route.continue();
      });
      await page.route(thumbnailPath, async route => {
        await thumbnailsAllowed;
        await route.continue();
      });
      try {
        await page.goto(`/germany/${edition}/events/${slug}/`, { waitUntil: 'domcontentloaded' });
        const lead = page.locator(`a.article-inline-image-zoom[href$="/${leadImage}.webp"]`);
        await expect(lead).toHaveAttribute('aria-haspopup', 'dialog');
        await lead.click();
        const dialog = page.locator('#jc-article-image-dialog');
        const image = dialog.locator('img');
        const position = dialog.locator('.jc-article-gallery-position');
        const next = dialog.getByRole('button', { name: edition === 'ja' ? '次の写真' : 'Next photo' });
        const previous = dialog.getByRole('button', { name: edition === 'ja' ? '前の写真' : 'Previous photo' });
        const original = new URL(await lead.getAttribute('href'), page.url()).href;
        await expect(image).toHaveAttribute('src', original);
        await expect(next).toBeHidden();
        const thumbnailRequest = page.waitForRequest(thumbnailPath);
        releaseModule();
        await thumbnailRequest;
        releaseThumbnails();
        const venue = lead.locator('xpath=ancestor::*[@data-article-gallery][1]');
        await expect(venue).toHaveClass(/is-gallery-ready/);
        const photoCount = await venue.locator('a.article-inline-image-zoom').count();
        expect(photoCount).toBeGreaterThan(1);
        await expect(position).toHaveText(`1 / ${photoCount}`);
        await next.click();
        await expect(position).toHaveText(`2 / ${photoCount}`);
        await expect(image).not.toHaveAttribute('src', original);
        await expect(image).toBeVisible();
        await previous.click();
        await expect(position).toHaveText(`1 / ${photoCount}`);
        await expect(image).toHaveAttribute('src', original);
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(lead).toBeFocused();
      } finally {
        releaseModule();
        releaseThumbnails();
      }
    });
  }

  test('Inline guide enables photo navigation after a slow gallery load (' + edition + ')', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    let releaseGallery;
    const galleryAllowed = new Promise(resolve => { releaseGallery = resolve; });
    await page.route('**/assets/js/guide-gallery.js', async route => {
      await galleryAllowed;
      await route.continue();
    });

    try {
      const response = await page.goto('/germany/' + edition + '/living/nrw-winter-scenic-day-trips/', { waitUntil: 'domcontentloaded' });
      expect(response.ok()).toBe(true);
      const firstPhoto = page.locator('a.article-inline-image-zoom[href$="/duisburg-night-furnace.webp"]');
      await expect(firstPhoto).toHaveAttribute('aria-haspopup', 'dialog');
      await firstPhoto.click();
      const dialog = page.locator('#jc-article-image-dialog');
      const photo = dialog.locator('img');
      await expect(photo).toHaveAttribute('src', /duisburg-night-furnace\.webp$/);
      const next = dialog.getByRole('button', { name: edition === 'ja' ? '次の写真' : 'Next photo' });
      await expect(next).toBeHidden();

      releaseGallery();
      await next.click();
      await expect(photo).toHaveAttribute('src', /nrw-winter-duisburg-02\.webp$/);
      await expect(photo).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(firstPhoto).toBeFocused();
    } finally {
      releaseGallery();
    }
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
    // Locators are resolved on every action, so the original href no longer matches.
    const unavailableLink = page.locator('a.article-inline-image-zoom[href="/assets/images/living/nonexistent-lightbox-test.webp"]');
    await unavailableLink.click();
    await expect(dialog.getByRole('status')).toHaveText(edition === 'ja' ? '画像を読み込めませんでした。' : 'Could not load the image.');
    await expect(dialog.getByRole('button', { name: edition === 'ja' ? '原寸表示' : 'Actual size' })).toBeDisabled();
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(unavailableLink).toBeFocused();
    expect(page.url()).toBe(originalUrl);
    expect(context.pages().length).toBe(pages);
  });
}

for (const edition of ['ja','en']) {
  for (const article of ['living/anmeldung-guide','learn-german/appointment-phrase','events/cologne-christmas-markets-2026-guide']) {
    test('Article hero opens in place: '+edition+' '+article, async ({page,context}) => {
      await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
      const response=await page.goto('/germany/'+edition+'/'+article+'/');
      expect(response.ok()).toBe(true);
      const hero=page.locator('img.article-hero-image').first();
      await expect(hero).toHaveAttribute('aria-haspopup','dialog');
      await expect(hero).toHaveAttribute('tabindex','0');
      const src=await hero.getAttribute('src'), url=page.url(), tabs=context.pages().length;
      await hero.press('Enter');
      const modal=page.locator('#jc-article-image-dialog');
      await expect(modal).toBeVisible();
      await expect(modal.locator('img')).toHaveAttribute('src',new URL(src,url).href);
      await expect(modal.locator('img')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(modal).not.toBeVisible();
      await expect(hero).toBeFocused();
      expect(page.url()).toBe(url);
      expect(context.pages().length).toBe(tabs);
      await expect(page.locator('.brand-logo')).not.toHaveAttribute('aria-haspopup','dialog');
      const bare=page.locator('.article-body img.jc-article-image-trigger').first();
      if(await bare.count()) await expect(bare).toHaveAttribute('role','button');
    });
  }
}
test('Article viewer assets are not loaded by the events listing', async ({page})=>{
  const viewerRequests=[];
  page.on('request',req=>{if(/\/article-image-lightbox\.(?:js|css)(?:\?|$)/.test(req.url()))viewerRequests.push(req.url());});
  await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
  const response=await page.goto('/germany/ja/events/');
  expect(response.ok()).toBe(true);
  await expect(page.locator('#jc-article-image-dialog')).toHaveCount(0);
  expect(viewerRequests).toEqual([]);
});

// A verified mirror uses the same bytes but a different, explicitly approved origin.
for (const edition of ['ja', 'en']) {
  test('Mirrored image enlarges in place (' + edition + ')', async ({page}) => {
    const path = '/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp';
    const mirror = 'https://jconnect-media-germany.pages.dev' + path;
    const route = '/germany/' + edition + '/events/cologne-christmas-markets-2026-guide/';
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    await page.route(mirror, async request => {
      const file = await page.request.get(path);
      expect(file.ok()).toBe(true);
      await request.fulfill({response:file, contentType:'image/webp'});
    });
    await page.route('**' + route, async request => {
      const response = await request.fetch();
      const html = (await response.text()).replaceAll('"' + path + '"', '"' + mirror + '"');
      await request.fulfill({response,body:html});
    });
    await page.goto(route);
    const link = page.locator('a.article-inline-image-zoom[href="' + mirror + '"]');
    await expect(link).toHaveAttribute('aria-haspopup','dialog');
    await link.scrollIntoViewIfNeeded();
    await link.click();
    const modal = page.locator('#jc-article-image-dialog');
    const image = modal.locator('img');
    await expect(modal).toBeVisible();
    await expect(image).toHaveAttribute('src',mirror);
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBe(1440);
    await modal.locator('.jc-article-lightbox-close').click();
    await expect(modal).not.toBeVisible();
  });
}
