import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parse } from 'parse5';

const root = fileURLToPath(new URL('../../', import.meta.url));
const types = ['living', 'events', 'learn-german'];
const widths = [1920, 1440, 1024, 768, 390, 320];

function findAll(node, predicate) {
  return [...(predicate(node) ? [node] : []), ...(node.childNodes || []).flatMap(child => findAll(child, predicate))];
}
const hasClass = (node, name) => (node.attrs?.find(attr => attr.name === 'class')?.value || '').split(/\s+/).includes(name);
const attr = (node, name) => node.attrs?.find(item => item.name === name)?.value;
const textOf = node => node.nodeName === '#text' ? node.value : (node.childNodes || []).map(textOf).join('');

test('every published editorial route has the standard static article header in both editions', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Static output only needs one project');
  test.setTimeout(120_000);
  let count = 0;
  for (const type of types) {
    const registry = JSON.parse(await readFile(path.join(root, 'content/registry', type + '.json'), 'utf8'));
    for (const record of registry.filter(item => item.published)) {
      for (const edition of ['ja', 'en']) {
        const route = record.url.replace('/ja/', '/' + edition + '/');
        const tree = parse(await readFile(path.join(root, '.' + route, 'index.html'), 'utf8'));
        const headers = findAll(tree, node => hasClass(node, 'article-header--standard'));
        expect(headers.length, route).toBe(1);
        expect(findAll(tree, node => node.tagName === 'script' && attr(node, 'src') === '/assets/js/common.js?v=20261208-standard-header').length, route).toBe(1);
        expect(findAll(tree, node => node.tagName === 'link' && attr(node, 'href') === '/assets/css/standard-article-header.css?v=20261208-wrap').length, route).toBe(1);
        const header = headers[0], children = header.childNodes.filter(node => node.tagName);
        expect(children[0].tagName, route).toBe('h1');
        expect(findAll(header, node => node.tagName === 'h1').length, route).toBe(1);
        const actions = findAll(header, node => attr(node, 'data-article-actions') !== undefined);
        expect(actions.length, route).toBe(1);
        const links = findAll(actions[0], node => hasClass(node, 'article-ai-link'));
        expect(links.length, route).toBe(1);
        expect(textOf(links[0]).trim(), route).toBe(edition === 'ja' ? 'AI活用について' : 'About our use of AI');
        expect(attr(links[0], 'href'), route).toBe('/germany/' + edition + '/about/#ai-policy');
        expect(textOf(header), route).not.toMatch(/チェックリストに追加|Add to checklist|AIを活用して制作|Made with AI assistance|Created with AI assistance/);
        expect(findAll(header, node => hasClass(node, 'article-chip')).length, route).toBe((record.tags || []).length);
        count++;
      }
    }
  }
  expect(count).toBeGreaterThan(0);
  console.log('Standard article header static route coverage: ' + count);
});

for (const edition of ['ja', 'en']) {
  test('Cologne standard article header at six widths in both themes (' + edition + ')', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Explicit width matrix runs once');
    test.setTimeout(120_000);
    await page.goto('/germany/' + edition + '/events/cologne-christmas-markets-2026-guide/');
    await page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' }).click();
    const header = page.locator('.article-header--standard');
    await expect(header.locator('.jcr-bookmark')).toBeVisible();
    await expect(header.locator('[data-share-trigger]')).toBeVisible();
    await expect(header.locator('.jcr-article-actions button')).toHaveCount(1);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 1000 });
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => window.JCONNECT_THEME.applyTheme(theme, false), theme);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const geometry = await header.evaluate(el => {
          const box = el.getBoundingClientRect();
          const title = el.querySelector('h1').getBoundingClientRect();
          const meta = el.querySelector('.article-header-tools').getBoundingClientRect();
          const right = el.querySelector('.article-header-meta').getBoundingClientRect();
          const actions = el.querySelector('[data-article-actions]').getBoundingClientRect();
          const ai = el.querySelector('.article-ai-link').getBoundingClientRect();
          const hero = el.nextElementSibling.getBoundingClientRect();
          return { titleFirst: title.bottom <= meta.top + 1,
            actionsAfter: meta.bottom <= actions.top + 1, heroAfter: hero.top >= box.bottom - 1,
            metaRight: Math.abs(right.right - box.right) <= 2,
            aiRight: Math.abs(ai.right - box.right) <= 2,
            fits: el.scrollWidth <= el.clientWidth + 1 &&
              [...el.querySelectorAll('h1, .article-chip, .article-kicker, .article-edition, .article-ai-link, button, .jcr-my-inline')]
                .every(node => {const r = node.getBoundingClientRect();return r.left >= box.left - 1 && r.right <= box.right + 1;}) };
        });
        expect(geometry, width + ' ' + theme).toEqual({titleFirst:true, actionsAfter:true, heroAfter:true, metaRight:true, aiRight:true, fits:true});
        if ([1440,390].includes(width)) {
          await page.evaluate(() => window.scrollTo({top:0,left:0,behavior:'instant'}));
          await page.screenshot({path:testInfo.outputPath('standard-header-' + edition + '-' + width + '-' + theme + '.png')});
        }
      }
    }
  });
  test('standard header preserves non-Christmas and illustrated article functions (' + edition + ')', async ({ page }) => {
    test.setTimeout(120_000);
    const routes = ['living/health-insurance-guide','living/berlin-weekend-trip','living/germany-supermarket-wine','events/news/europe-heatwave-basic-checks','events/japan-day-duesseldorf','learn-german/appointment-phrase','living/germany-bread-guide'];
    for (const [index, route] of routes.entries()) {
      await page.goto('/germany/' + edition + '/' + route + '/');
      const decline = page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' });
      if (await decline.isVisible()) await decline.click();
      const header = page.locator('.article-header--standard');
      await expect(header).toHaveCount(1);
      await expect(header.locator('.article-ai-link')).toHaveAttribute('href', '/germany/' + edition + '/about/#ai-policy');
      await expect(header.locator('.jcr-bookmark')).toBeVisible();
      await expect(header.locator('[data-share-trigger]')).toBeVisible();
      await expect(header.locator('.jcr-article-actions button')).toHaveCount(1);
      await expect(header.getByRole('button', {name:/チェックリストに追加|Add to checklist/})).toHaveCount(0);
      if (index === 0) {
        const save = header.locator('.jcr-bookmark');
        await expect(save).toHaveAttribute('aria-pressed','false');
        await save.click();
        await expect(save).toHaveAttribute('aria-pressed','true');
        await save.click();
        await expect(save).toHaveAttribute('aria-pressed','false');
      }
      await expect(page.locator('.article-body')).toBeVisible();
      expect(await header.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
  });
}

test('Dresden Japanese title uses a single line where it fits, and cached controls are refreshed', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Explicit desktop and mobile widths');
  const requested = [];
  page.on('request', request => requested.push(new URL(request.url()).pathname + new URL(request.url()).search));
  await page.setViewportSize({width:1920,height:1000});
  await page.goto('/germany/ja/events/dresden-striezelmarkt-2026-guide/');
  const decline = page.getByRole('button', {name:'拒否する'});
  if (await decline.isVisible()) await decline.click();
  const header = page.locator('.article-header--standard');
  const title = header.locator('h1');
  await expect(header.locator('.jcr-bookmark')).toBeVisible();
  await expect(header.locator('[data-share-trigger]')).toBeVisible();
  await expect(header.locator('.jcr-article-actions button')).toHaveCount(1);
  await expect(header.getByRole('button',{name:/チェックリストに追加/})).toHaveCount(0);
  expect(requested).toContain('/assets/js/common.js?v=20261208-standard-header');
  expect(requested).toContain('/assets/js/jc-reader-tools.js?v=20261208-standard-header');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1920,1440,390,320]) {
    await page.setViewportSize({width,height:1000});
    const layout = await header.evaluate(el => {
      const h1 = el.querySelector('h1'), style = getComputedStyle(h1), box = h1.getBoundingClientRect();
      const actions = el.querySelector('[data-article-actions]');
      const ai = actions.querySelector('.article-ai-link').getBoundingClientRect();
      const share = actions.querySelector('[data-share-trigger]').getBoundingClientRect();
      const save = actions.querySelector('.jcr-bookmark').getBoundingClientRect();
      const my = actions.querySelector('.jcr-my-inline').getBoundingClientRect();
      const a = actions.getBoundingClientRect();
      return { titleHeight:box.height, lineHeight:parseFloat(style.lineHeight), wrap:getComputedStyle(h1).textWrapStyle, overflow:el.scrollWidth>el.clientWidth+1, aiAtRight:Math.abs(ai.right-a.right)<=2, leftOrder:share.left<=save.left && save.left<=my.left && my.right<=ai.left+1 };
    });
    expect(layout.wrap).not.toBe('balance');
    expect(layout.overflow).toBe(false);
    expect(layout.aiAtRight).toBe(true);
    if(width>=1440){
      expect(layout.titleHeight).toBeLessThanOrEqual(layout.lineHeight+2);
      expect(layout.leftOrder).toBe(true);
    }
  }
});

for (const edition of ['ja', 'en']) {
  test('WhatsApp article share uses fresh URL-only link preview; other share links retain canonical URL (' + edition + ')', async ({ page }) => {
    await page.goto('/germany/' + edition + '/living/germany-bread-guide/');
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }));
    const decline = page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' });
    if (await decline.isVisible()) await decline.click();
    await page.locator('.article-header--standard [data-share-trigger]').click();
    const canonical = 'https://j-connect-global.com/germany/' + edition + '/living/germany-bread-guide/';
    const whatsapp = new URL(await page.locator('[data-share-service="whatsapp"]').getAttribute('href'));
    expect(whatsapp.searchParams.get('text')).toBe(canonical + '?share=og1');
    const facebook = new URL(await page.locator('[data-share-service="facebook"]').getAttribute('href'));
    expect(facebook.searchParams.get('u')).toBe(canonical);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /germany-bread-guide-cover-v2-og\.jpg$/);
    const imageUrl = new URL(await page.locator('meta[property="og:image"]').getAttribute('content'));
    const imageResponse = await page.request.get(imageUrl.pathname);
    expect(imageResponse.ok()).toBe(true);
    expect(imageResponse.headers()['content-type']).toContain('image/jpeg');
    expect((await imageResponse.body()).length).toBeLessThan(600000);
  });
}

test('English article share and copy preserve a public section link', async ({ page }) => {
  const route = '/germany/en/events/aachen-christmas-market-2026-guide/';
  const canonical = 'https://j-connect-global.com' + route;
  const section = '会場マップと徒歩アクセス';
  const hash = '#' + encodeURIComponent(section);
  const deepLink = canonical + hash;
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { async writeText(text) { window.copiedArticle = text; } }
    });
  });
  await page.goto(route + '?ref=family' + hash);
  await expect(page.locator('.article-body h2:target')).toHaveAttribute('id', section);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);

  const trigger = page.locator('.article-header--standard [data-share-trigger]');
  const dialog = page.getByRole('dialog', { name: 'Share this page' });
  const copyLink = dialog.getByRole('button', { name: 'Copy link', exact: true });
  await trigger.click();
  const facebook = new URL(await dialog.getByRole('link', { name: 'Share via Facebook' }).getAttribute('href'));
  expect(facebook.searchParams.get('u')).toBe(deepLink);
  const whatsapp = new URL(await dialog.getByRole('link', { name: 'Share via WhatsApp' }).getAttribute('href'));
  expect(whatsapp.searchParams.get('text')).toBe(canonical + '?share=og1' + hash);
  await copyLink.click();
  expect(await page.evaluate(() => window.copiedArticle)).toBe(deepLink);
  await expect(page.locator('.social-share-toast')).toHaveText('Link copied.');

  const copied = new URL(await page.evaluate(() => window.copiedArticle));
  await page.goto(copied.pathname + copied.hash);
  await expect(page.locator('.article-body h2:target')).toHaveAttribute('id', section);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.evaluate(() => history.replaceState(null, '', '#not-an-article-section'));
  await trigger.click();
  await copyLink.click();
  expect(await page.evaluate(() => window.copiedArticle)).toBe(canonical);
});

test('Balanced Hybrid pilot: one bilingual bread article, desktop layout and mobile preservation', async ({page}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Explicit viewport matrix runs once');
  test.setTimeout(180_000);
  for (const edition of ['ja', 'en']) {
    await page.goto('/germany/' + edition + '/living/germany-bread-guide/');
    const decline = page.getByRole('button', {name: edition === 'ja' ? '拒否する' : 'Decline'});
    if (await decline.isVisible()) await decline.click();
    const pilot = page.locator('main.reader-pilot');
    await expect(pilot).toHaveCount(1);
    await expect(pilot.locator('.bread-profile-card')).toHaveCount(12);
    await expect(pilot.locator('.reader-pilot-points li')).toHaveCount(3);
    await expect(pilot.locator('.reader-related-card')).toHaveCount(3);
    await expect(pilot.locator('.reader-pilot-more')).toHaveAttribute('href','/germany/' + edition + '/living/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /germany-bread-guide-cover-v2-og\.jpg$/);
    for (const width of [1920, 1440, 1280, 1024, 768, 390, 320]) {
      await page.setViewportSize({width,height:1000});
      for (const theme of ['light','dark']) {
        await page.evaluate(theme => window.JCONNECT_THEME.applyTheme(theme, false),theme);
        await page.evaluate(() => window.scrollTo({top:0,left:0,behavior:'instant'}));
        await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
        const desktop = width > 960;
        if (desktop) {
          await expect(pilot.locator('.reader-pilot-points')).toBeVisible();
          await expect(pilot.locator('.reader-pilot-more')).toBeVisible();
          await expect(pilot.locator('.article-sidebar-toc')).toBeVisible();
          await expect(pilot.locator('.article-mobile-toc')).toBeHidden();
        } else {
          await expect(pilot.locator('.reader-pilot-points')).toBeHidden();
          await expect(pilot.locator('.reader-pilot-more')).toBeHidden();
          await expect(pilot.locator('.article-mobile-toc')).toBeVisible();
        }
        const metrics = await pilot.evaluate(el => {
          const article=el.querySelector('.article-content-shell'), side=el.querySelector('.reader-side-column'), hero=el.querySelector('.article-hero-frame'), img=hero.querySelector('img'), title=el.querySelector('h1'), toc=side.querySelector('.article-sidebar-toc'), related=side.querySelector('.reader-related');
          const a=article.getBoundingClientRect(), s=side.getBoundingClientRect(), t=toc.getBoundingClientRect(), r=related.getBoundingClientRect(), h=hero.getBoundingClientRect();
          return {width:el.getBoundingClientRect().width, titleSize:parseFloat(getComputedStyle(title).fontSize), ratio:a.width/(a.width+s.width), columnGap:s.left-a.right, sidebarScroll:getComputedStyle(side).overflowY, relatedBelow:r.top>=t.bottom, heroRatio:h.width/h.height, naturalRatio:img.naturalWidth/img.naturalHeight, fits:document.documentElement.scrollWidth<=innerWidth+1};
        });
        expect(metrics.fits, edition + ' ' + width + ' ' + theme).toBe(true);
        if(desktop) {
          expect(metrics.width).toBeLessThanOrEqual(1251);
          expect(metrics.titleSize).toBeLessThanOrEqual(36);
          expect(metrics.ratio).toBeGreaterThan(.64);
          expect(metrics.ratio).toBeLessThan(.74);
          expect(metrics.columnGap).toBeGreaterThanOrEqual(30);
          expect(metrics.sidebarScroll).toBe('visible');
          expect(metrics.relatedBelow).toBe(true);
          expect(Math.abs(metrics.heroRatio-metrics.naturalRatio)).toBeLessThan(.06);
        }
        if ([1440,390].includes(width)) await page.screenshot({path:testInfo.outputPath('balanced-pilot-' + edition + '-' + width + '-' + theme + '.png')});
      }
    }
    await page.setViewportSize({width:1440,height:1000});
    await page.goto('/germany/' + edition + '/living/aachen-day-trip/');
    await expect(page.locator('main.reader-pilot')).toHaveCount(0);
    await expect(page.locator('link[href*="article-layout-pilot.css"]')).toHaveCount(0);
  }
});
