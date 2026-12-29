import { expect, test } from '@playwright/test';

// The photo-list frame is consistent, but the whole source image is visible.
// This is deliberately separate from article hero, grid and compact styling.
const sections = [
  ['living/', '[data-living-results]', '[data-living-view]', 'data-living-view', '.life-media', 'img'],
  ['living/travel/', '#destination-results', '[data-jc-view-target="destination-results"] [data-view-mode]', 'data-view-mode', '.edition-thumb', 'img'],
  ['living/travel/area/', '#destination-results', '[data-jc-view-target="destination-results"] [data-view-mode]', 'data-view-mode', '.edition-thumb', 'img'],
  ['living/travel/weekend/', '#destination-results', '[data-jc-view-target="destination-results"] [data-view-mode]', 'data-view-mode', '.edition-thumb', 'img'],
  ['living/travel/family/', '#destination-results', '[data-jc-view-target="destination-results"] [data-view-mode]', 'data-view-mode', '.edition-thumb', 'img'],
  ['living/travel/relax/', '#destination-results', '[data-jc-view-target="destination-results"] [data-view-mode]', 'data-view-mode', '.edition-thumb', 'img'],
  ...[['newsGrid','news'], ['eventArticleGrid','events'], ['columnGrid','columns']].map(([id,name]) =>
    ['events/' + (name === 'news' ? '' : '#' + name), '#' + id, '[data-view-toggle="' + name + '"] [data-view-mode]', 'data-view-mode', '.card-media', 'img']),
  ...['learningArticleGrid','learningRouteGrid','resourceArticleGrid'].map(id =>
    ['learn-german/', '#' + id, '[data-view-target="' + id + '"] [data-view-mode]', 'data-view-mode', '.card-media', 'img']),
  ['search/?q=Germany', '.search-result-list', '[data-search-view-toggle] [data-view-mode]', 'data-view-mode', '.search-result-image', 'self']
];

async function setMode(page, selector, attr, mode) {
  const button = page.locator(selector + '[' + attr + '="' + mode + '"]');
  await expect(button).toHaveCount(1);
  // Some sections are below a long collection of articles.
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}
async function inspect(collection, frameSelector, imageSelector, fit, checkRatio) {
  const frames = collection.locator(frameSelector + ':visible');
  await expect(frames.first()).toBeVisible();
  const all = await frames.evaluateAll((elements, {imageSelector,checkRatio}) => elements.map(frame => {
    const img = imageSelector === 'self' ? frame : frame.querySelector(imageSelector);
    if (!img) return {missing:true};
    const box = frame.getBoundingClientRect();
    const computed = getComputedStyle(img);
    const frameStyle = getComputedStyle(frame);
    return { fit:computed.objectFit, ratio:box.width / box.height, declaredRatio:frameStyle.aspectRatio, checkRatio };
  }), {imageSelector,checkRatio});
  expect(all.length).toBeGreaterThan(0);
  for (const item of all) {
    expect(item.missing).not.toBe(true);
    expect(item.fit).toBe(fit);
    if (item.checkRatio) expect(Math.abs(item.ratio - 16 / 9)).toBeLessThan(0.06);
  }
  const first = imageSelector === 'self' ? frames.first() : frames.first().locator(imageSelector);
  await first.scrollIntoViewIfNeeded();
  await expect.poll(() => first.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
}

for (const edition of ['ja','en']) {
  for (const [route, container, toggle, attr, frame, image] of sections) {
    test(edition + ' photo list: ' + route + ' ' + container, async ({page}) => {
      await page.addInitScript(() => {
        localStorage.setItem('jconnect-theme','light');
        localStorage.setItem('jconnect_cookie_consent','denied');
      });
      const localized = edition === 'ja' && route.startsWith('search/') ? 'search/?q=%E4%BD%8F%E6%B0%91%E7%99%BB%E9%8C%B2' : route;
      const response = await page.goto('/germany/' + edition + '/' + localized, {waitUntil:'load'});
      expect(response?.ok()).toBe(true);
      const collection = page.locator(container);
      await setMode(page,toggle,attr,'list');
      await expect(collection).toHaveClass(/is-list-view/);
      await expect(collection).not.toHaveClass(/is-compact-view/);
      for (const theme of ['light','dark']) {
        await page.evaluate(theme => {
          document.documentElement.dataset.theme = theme;
          document.documentElement.style.colorScheme = theme;
        },theme);
        await inspect(collection,frame,image,'contain',true);
      }
      await setMode(page,toggle,attr,'grid');
      await expect(collection).toHaveClass(/is-grid-view/);
      await inspect(collection,frame,image,'cover',false);
      await setMode(page,toggle,attr,'compact');
      await expect(collection).toHaveClass(/is-compact-view/);
      await expect(collection.locator(frame + ':visible')).toHaveCount(0);
    });
  }
}
