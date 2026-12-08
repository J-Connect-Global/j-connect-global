import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'parse5';
import { expect, test } from '@playwright/test';

const ratios = {'16:9': 16 / 9, '3:2': 3 / 2, '4:3': 4 / 3};
const fullSource = /(?:\.svg$|-infographic\.|-diagram\.|-route-overview\.|-map\.|-map-|-3d-winter-|\/uae-editorial-024\.webp$|\/frankfurt-book-fair-2026-guide\.webp$|\/germany-warning-day-2026-results\.webp$|\/munich-christmas-market-hero-20261206\.webp$|\/dresden-christmas-markets-real-20261206\.webp$|\/german-regional-cuisine-guide\/regional-table\.webp$)/i;
const fourThree = /\/(?:armenia-editorial-038|jordan-editorial-054|kenya-editorial-006|zambia-editorial-004|zimbabwe-editorial-023|georgia-travel-guide|germany-wild-birds-hero|germany-autumn-forest-walk)\.webp$/;
const sixteenNine = /\/(?:lesotho-editorial-001|aachen-christmas-market-real-20261206|cologne-flea-market|duesseldorf-oktoberfest-2026-guide|cologne-east-asian-art-museum-2026|art-cologne-2026-guide|cologne-museumsnacht-2026-guide|essen-motor-show-2026-guide|boot-duesseldorf-2027-guide|duesseldorf-carnival-2026-27-guide)\.webp$/;
const threeTwo = /\/(?:germany-new-year-family-trips|europe-christmas-cities-from-nrw|nrw-winter-scenic-day-trips|german-bread-culture|souvenirs-japan-cover|japanese-resident-paperwork-editorial-v1|football-viewing-culture-editorial-v1)\.webp$/;
const attribute = (node, name) => node.attrs?.find(attr => attr.name === name)?.value;
const hasClass = (node, name) => (attribute(node, 'class') || '').split(/\s+/).includes(name);
const walk = node => [node, ...(node.childNodes || []).flatMap(walk)];

// Inventory every published article in the actual bilingual Pages artifact.
// This is a geometric risk report, not a claim that subjects were visually reviewed.
test('Inventory published bilingual heroes and flag crop risk', async ({}, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'One artifact inventory is sufficient');
  const root = process.cwd();
  const report = [];
  for (const section of ['living', 'events', 'learn-german']) {
    const rows = JSON.parse(fs.readFileSync(path.join(root, 'content/registry', section + '.json'), 'utf8'));
    for (const row of rows.filter(item => item.published === true || item.published === 'true' || item.status === 'published')) {
      for (const edition of ['ja', 'en']) {
        const route = row.url.replace('/germany/ja/', '/germany/' + edition + '/');
        const html = fs.readFileSync(path.join(root, '_site', route.replace(/^\//, ''), 'index.html'), 'utf8');
        const nodes = walk(parse(html));
        const frame = nodes.find(node => hasClass(node, 'article-hero-frame'));
        expect(frame, route + ': missing hero frame').toBeTruthy();
        const img = walk(frame).find(node => node.tagName === 'img' && hasClass(node, 'article-hero-image'));
        expect(img, route + ': missing hero image').toBeTruthy();
        const src = attribute(img, 'src');
        expect(src, route + ': missing hero source').toBeTruthy();
        const width = Number(attribute(img, 'width') || 0);
        const height = Number(attribute(img, 'height') || 0);
        if (src.endsWith('.webp')) {
          expect(width, route + ': width reserves space').toBeGreaterThan(0);
          expect(height, route + ': height reserves space').toBeGreaterThan(0);
        }
        const custom = attribute(frame, 'data-hero-aspect');
        if (custom) expect([...Object.keys(ratios), 'original']).toContain(custom);
        const canonical = nodes.find(node => node.tagName === 'link' && attribute(node, 'rel') === 'canonical');
        const canonicalUrl = attribute(canonical || {}, 'href') || '';
        const event = canonicalUrl.includes('/events/') && !/\/events\/(?:news|columns)\//.test(canonicalUrl);
        const travelLink = nodes.some(node => node.tagName === 'a' && hasClass(node, 'article-back-link') && (attribute(node, 'href') || '').endsWith('/living/travel/'))
          || nodes.filter(node => hasClass(node, 'reader-crumb')).some(crumb => walk(crumb).some(node => node.tagName === 'a' && (attribute(node, 'href') || '').endsWith('/living/travel/')));
        const expectedTravel = section === 'living' && row.category === '観光';
        if (!custom) expect(travelLink, route + ': travel classification must match the registry').toBe(expectedTravel);
        const mode = custom || (fullSource.test(src) ? 'original' : fourThree.test(src) ? '4:3' : sixteenNine.test(src) ? '16:9' : threeTwo.test(src) || event || travelLink ? '3:2' : '16:9');
        const intrinsic = width && height ? width / height : null;
        const target = mode === 'original' ? intrinsic : ratios[mode];
        const cropFraction = intrinsic && target ? 1 - Math.min(intrinsic / target, target / intrinsic) : null;
        report.push({ route, src, width, height, mode, focal: attribute(frame, 'style') || '', cropFraction });
      }
    }
  }
  expect(report.length).toBeGreaterThan(0);
  const review = report.filter(item => item.cropFraction === null || item.cropFraction > 0.15)
    .sort((a, b) => (b.cropFraction ?? 1) - (a.cropFraction ?? 1));
  console.log('Hero inventory: ' + report.length + ' bilingual routes; ' + review.length + ' geometric review candidates.');
  console.log(JSON.stringify(review.filter(item => item.route.includes('/germany/ja/')), null, 2));
  await info.attach('hero-inventory.json', { body: JSON.stringify({ report, review }, null, 2), contentType: 'application/json' });
});

const examples = [
  ['living/cologne-city-guide', '3:2'],
  ['events/cologne-christmas-markets-2026-guide', '3:2'],
  ['events/news/germany-inflation-july-2026', '16:9'],
  ['living/anmeldung-guide', '16:9'],
  ['learn-german/appointment-phrase', '16:9'],
  ['living/uae-travel-guide', 'original'],
  ['events/frankfurt-book-fair-2026-guide', 'original'],
  ['events/news/germany-warning-day-2026-results', 'original'],
  ['living/germany-wild-birds-guide', '4:3'],
  ['living/germany-new-year-family-trips', '3:2'],
  ['events/essen-motor-show-2026-guide', '16:9'],
  ['events/duesseldorf-oktoberfest-2026-guide', '16:9'],
  ['living/jordan-travel-guide', '4:3'],
  ['living/morocco-travel-guide', '3:2', '50% 100%'],
  ['living/lesotho-travel-guide', '16:9'],
  ['living/turkey-travel-guide', '3:2', '50% 0%'],
  ['events/munich-christmas-markets-2026-guide', 'original'],
  ['events/dresden-striezelmarkt-2026-guide', 'original'],
  ['living/german-regional-cuisine-guide', 'original']
];

async function layout(page, mode, focal) {
  const img = page.locator('img.article-hero-image');
  const frame = page.locator('.article-hero-frame');
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
  const actual = await frame.evaluate(node => {
    const image = node.querySelector('img');
    const box = image.getBoundingClientRect();
    const computed = getComputedStyle(image);
    return {
      ratio: node.clientWidth / node.clientHeight,
      imageRatio: box.width / box.height,
      intrinsic: image.naturalWidth / image.naturalHeight,
      fit: computed.objectFit,
      position: computed.objectPosition,
      imageWidth: box.width,
      frameWidth: node.clientWidth,
      imageHeight: box.height,
      frameHeight: node.clientHeight,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      overflowElements: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2 ? [...document.querySelectorAll('body *')].filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width && (rect.right > document.documentElement.clientWidth + 2 || el.scrollWidth > el.clientWidth + 2);
      }).map(el => ({tag:el.tagName, class:typeof el.className === 'string' ? el.className : '', right:el.getBoundingClientRect().right, width:el.getBoundingClientRect().width, scrollWidth:el.scrollWidth, clientWidth:el.clientWidth, overflow:getComputedStyle(el).overflowX, parent:el.parentElement?.className})).slice(0,40) : []
    };
  });
  const expected = mode === 'original' ? actual.intrinsic : ratios[mode];
  expect(Math.abs(actual.ratio - expected)).toBeLessThan(0.035);
  expect(actual.fit).toBe(mode === 'original' ? 'contain' : 'cover');
  expect(Math.abs(actual.imageWidth - actual.frameWidth)).toBeLessThanOrEqual(2);
  expect(Math.abs(actual.imageHeight - actual.frameHeight)).toBeLessThanOrEqual(2);
  if (mode === 'original') expect(Math.abs(actual.imageRatio - actual.intrinsic)).toBeLessThan(0.015);
  if (focal) expect(actual.position).toBe(focal);
  expect(actual.overflow, JSON.stringify(actual.overflowElements)).toBeLessThanOrEqual(2);
}

for (const edition of ['ja', 'en']) {
  for (const [slug, mode, focal] of examples) {
    test(edition + ' ' + slug + ' hero in light and dark', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('jconnect-theme', 'light');
        localStorage.setItem('jconnect_cookie_consent', 'denied');
      });
      const response = await page.goto('/germany/' + edition + '/' + slug + '/', { waitUntil: 'domcontentloaded' });
      expect(response?.ok()).toBe(true);
      await page.waitForLoadState('load');
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => {
          document.documentElement.dataset.theme = theme;
          document.documentElement.style.colorScheme = theme;
        }, theme);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await layout(page, mode, focal);
      }

      if (slug === 'living/anmeldung-guide') {
        // The shared letter-explainer CTA must not create page-wide overflow.
        // English has a longer button label than Japanese.
        const cta = page.locator('.letter-tool-cta__button');
        await expect(cta).toBeVisible();
        if ((page.viewportSize()?.width ?? 1440) <= 640) {
          const geometry = await cta.evaluate(button => ({
            width: button.clientWidth,
            scrollWidth: button.scrollWidth,
            whiteSpace: getComputedStyle(button).whiteSpace,
            right: button.getBoundingClientRect().right,
            viewport: document.documentElement.clientWidth
          }));
          expect(geometry.whiteSpace).toBe('normal');
          expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 1);
          expect(geometry.right).toBeLessThanOrEqual(geometry.viewport + 1);
        }
        // Explicit editor overrides take precedence over the category default.
        for (const ratio of ['3:2', '4:3', '16:9', 'original']) {
          await page.locator('.article-hero-frame').evaluate((node, ratio) => {
            node.dataset.heroAspect = ratio;
            node.style.setProperty('--article-hero-position', '25% 75%');
          }, ratio);
          await layout(page, ratio, '25% 75%');
        }
      }

      if (slug === 'living/uae-travel-guide' || slug === 'events/cologne-christmas-markets-2026-guide') {
        const hero = page.locator('img.article-hero-image');
        const source = await hero.getAttribute('src');
        await expect(hero).toHaveAttribute('aria-haspopup', 'dialog');
        await hero.click();
        const dialog = page.locator('#jc-article-image-dialog');
        const enlarged = dialog.locator('img');
        await expect(enlarged).toBeVisible();
        await expect(enlarged).toHaveAttribute('src', new URL(source, page.url()).href);
        const metrics = await enlarged.evaluate(image => ({
          natural: image.naturalWidth / image.naturalHeight,
          displayed: image.getBoundingClientRect().width / image.getBoundingClientRect().height,
          fit: getComputedStyle(image).objectFit
        }));
        expect(metrics.fit).toBe('contain');
        expect(Math.abs(metrics.natural - metrics.displayed)).toBeLessThan(0.02);
        await page.keyboard.press('Escape');
        await expect(dialog).not.toBeVisible();
      }
    });
  }
}

for (const [slug, asset] of [['cologne-city-guide', 'cologne-city-guide'], ['uae-travel-guide', 'uae-editorial-024']]) {
  test(slug + ': hero box is reserved before the image decodes', async ({ page }) => {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/' + asset + '*.webp', async route => {
      await pending;
      await route.continue();
    });
    try {
      await page.goto('/germany/ja/living/' + slug + '/', {waitUntil:'domcontentloaded'});
      const frame = page.locator('.article-hero-frame');
      const before = await frame.evaluate(node => node.getBoundingClientRect().height);
      expect(before).toBeGreaterThan(50);
      release();
      await expect.poll(() => page.locator('img.article-hero-image').evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
      const after = await frame.evaluate(node => node.getBoundingClientRect().height);
      expect(Math.abs(before - after)).toBeLessThanOrEqual(2);
    } finally { release(); }
  });
}
