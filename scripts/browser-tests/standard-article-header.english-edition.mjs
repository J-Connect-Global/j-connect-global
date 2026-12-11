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
  expect(requested).toContain('/assets/js/jc-reader-tools.js?v=20261211-explanation-sources');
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

test('bread layout pilot switches between three layouts in both editions and themes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Explicit viewport matrix runs once');
  test.setTimeout(180_000);
  for (const edition of ['ja', 'en']) {
    await page.goto('/germany/' + edition + '/living/germany-bread-guide/');
    const decline = page.getByRole('button', { name: edition === 'ja' ? '拒否する' : 'Decline' });
    if (await decline.isVisible()) await decline.click();
    const pilot = page.locator('main.reader-pilot');
    const toc = pilot.locator('.article-sidebar-toc');
    const tocList = toc.locator('nav');
    const tocToggle = toc.getByRole('button', { name: edition === 'ja' ? '大見出しのみ表示' : 'Show main headings only' });
    const side = pilot.locator('.reader-related-card:visible');
    const footer = pilot.locator('.reader-related-footer');
    const footerCards = footer.locator('.reader-footer-card:visible');
    const article = pilot.locator('.article-content-shell');
    await expect(pilot).toHaveCount(1);
    await expect(pilot.locator('.bread-profile-card')).toHaveCount(12);
    await expect(pilot.locator('.reader-pilot-points li')).toHaveCount(3);
    await expect(pilot.locator('.reader-pilot-more')).toHaveAttribute('href', '#reader-related-articles');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /germany-bread-guide-cover-v2-og\.jpg$/);
    expect(await toc.locator('a').evaluateAll(links => links.every(link => {
      const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      return heading?.matches('.article-body h2, .article-body h3');
    }))).toBe(true);
    const related = await footer.locator('a').evaluateAll(links => links.map(link => ({
      href: link.getAttribute('href'), image: link.querySelector('img')?.getAttribute('src')
    })));
    expect(new Set(related.map(link => link.href)).size).toBe(11);
    for (const { href, image } of related) {
      expect(href).toMatch(new RegExp('^/germany/' + edition + '/'));
      expect((await page.request.get(href)).ok(), href).toBe(true);
      expect((await page.request.get(image)).ok(), image).toBe(true);
    }

    for (const width of [1920, 1600, 1500, 1499, 1440, 1280, 1024, 961, 960, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      const desktop = width > 960;
      const wide = width >= 1500;
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => {
          window.JCONNECT_THEME.applyTheme(theme, false);
          window.scrollTo({ top: 0, behavior: 'instant' });
        }, theme);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        if (desktop) {
          await expect(toc).toBeVisible();
          await expect(tocToggle).toBeVisible();
          await expect(pilot.locator('.article-mobile-toc')).toBeHidden();
        } else {
          await expect(toc).toBeHidden();
          await expect(tocToggle).toBeHidden();
          await expect(pilot.locator('.article-mobile-toc')).toBeVisible();
        }
        await expect(side).toHaveCount(wide ? 5 : desktop ? 3 : 0);
        await expect(footerCards).toHaveCount(6);
        const sideLinks = await side.evaluateAll(links => links.map(link => link.href));
        const footerLinks = await footerCards.evaluateAll(links => links.map(link => link.href));
        expect(sideLinks.some(link => footerLinks.includes(link))).toBe(false);
        const metrics = await pilot.evaluate(el => {
          const article = el.querySelector('.article-content-shell');
          const hero = el.querySelector('.article-hero-frame');
          const img = hero.querySelector('img');
          const box = selector => el.querySelector(selector).getBoundingClientRect();
          return {
            layout: box('.reader-layout').width,
            article: box('.article-content-shell').toJSON(),
            toc: box('.article-sidebar-toc').toJSON(),
            related: box('.reader-related').toJSON(),
            columns: getComputedStyle(el.querySelector('.reader-related-grid')).gridTemplateColumns.split(' ').length,
            introColor: getComputedStyle(el.querySelector('.reader-intro p')).color,
            bodyColor: getComputedStyle(el.querySelector('.article-body')).color,
            heroRatio: hero.clientWidth / hero.clientHeight,
            naturalRatio: img.naturalWidth / img.naturalHeight,
            title: parseFloat(getComputedStyle(article.querySelector('h1')).fontSize),
            fits: document.documentElement.scrollWidth <= innerWidth + 1
          };
        });
        expect(metrics.fits, edition + ' ' + width + ' ' + theme).toBe(true);
        expect(metrics.introColor).toBe(metrics.bodyColor);
        expect(metrics.columns).toBe(desktop ? 3 : width >= 620 ? 2 : 1);
        if (desktop) {
          expect(metrics.layout).toBeLessThanOrEqual(wide ? 1450 : 1250);
          expect(metrics.title).toBeGreaterThanOrEqual(32);
          expect(metrics.title).toBeLessThanOrEqual(36);
          expect(Math.abs(metrics.heroRatio - metrics.naturalRatio)).toBeLessThan(.06);
          expect(metrics.article.right).toBeLessThan(metrics.related.left);
          if (wide) {
            expect(metrics.article.width).toBeGreaterThanOrEqual(760);
            expect(metrics.toc.right).toBeLessThan(metrics.article.left);
          } else {
            expect(metrics.article.right).toBeLessThan(metrics.toc.left);
            expect(metrics.related.top).toBeGreaterThan(metrics.toc.bottom);
          }
        }
        const representative = edition === 'ja' && theme === 'light' && [1600, 390].includes(width)
          || edition === 'en' && theme === 'dark' && width === 1440;
        if (representative) {
          const name = 'L041-' + edition + '-' + width + '-' + theme;
          await page.screenshot({ path: testInfo.outputPath(name + '-top.png') });
          await article.locator('.article-body > h2').nth(3).evaluate(heading => heading.scrollIntoView());
          await page.screenshot({ path: testInfo.outputPath(name + '-body.png') });
          await footer.evaluate(section => window.scrollTo({ top: section.offsetTop - 140, behavior: 'instant' }));
          await page.screenshot({ path: testInfo.outputPath(name + '-end.png') });
        }
      }
    }

    const tocMetrics = () => tocList.evaluate(nav => ({
      height: nav.clientHeight,
      content: nav.scrollHeight,
      scrollTop: nav.scrollTop,
      overflow: getComputedStyle(nav).overflowY
    }));
    await page.setViewportSize({ width: 1500, height: 2200 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(async () => { const m = await tocMetrics(); return m.content - m.height; }).toBe(0);
    await page.setViewportSize({ width: 1500, height: 560 });
    await expect.poll(async () => { const m = await tocMetrics(); return m.content > m.height && m.overflow === 'auto'; }).toBe(true);
    const lastLink = tocList.locator('a').last();
    const lastHeadingId = await lastLink.getAttribute('href');
    await lastLink.click();
    await expect(lastLink).toHaveAttribute('aria-current', 'location');
    const lastHeading = article.locator('.article-body h3[id]').last();
    expect('#' + await lastHeading.getAttribute('id')).toBe(lastHeadingId);
    expect(await lastHeading.evaluate(el => Math.abs(el.getBoundingClientRect().top
      - parseFloat(getComputedStyle(el).scrollMarginTop)))).toBeLessThan(14);
    await expect.poll(async () => (await tocMetrics()).scrollTop).toBeGreaterThan(0);

    const nestedLinks = tocList.locator('.reader-toc-chapters ul a');
    const chapterLinks = tocList.locator('.reader-toc-chapters > li > a');
    await expect(tocToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(nestedLinks.last()).toBeVisible();
    const beforeToggle = await page.evaluate(() => ({ y: scrollY, hash: location.hash }));
    await tocToggle.click();
    await expect(tocToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(nestedLinks.last()).toBeHidden();
    await expect(tocList.getByRole('link')).toHaveCount(await chapterLinks.count());
    await expect(chapterLinks.last()).toHaveAttribute('aria-current', 'location');
    await expect(tocList.locator('[aria-current="location"]')).toHaveCount(1);
    expect(await page.evaluate(() => ({ y: scrollY, hash: location.hash }))).toEqual(beforeToggle);
    await tocToggle.press('Space');
    await expect(tocToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(tocToggle).toBeFocused();
    await expect(lastLink).toBeVisible();
    await expect(lastLink).toHaveAttribute('aria-current', 'location');
    expect(await page.evaluate(() => ({ y: scrollY, hash: location.hash }))).toEqual(beforeToggle);

    await footer.scrollIntoViewIfNeeded();
    expect(await toc.evaluate(el => el.getBoundingClientRect().bottom
      <= el.closest('.reader-layout').getBoundingClientRect().bottom + 1)).toBe(true);

    for (const [height, sticky] of [[1000, true], [440, false]]) {
      await page.setViewportSize({ width: 961, height });
      const rail = pilot.locator('.reader-side-column');
      await expect(rail).toHaveCSS('position', sticky ? 'sticky' : 'static');
      await side.last().scrollIntoViewIfNeeded();
      await expect(side.last()).toBeInViewport();
      const [tocBox, cardBox] = await Promise.all([toc.boundingBox(), side.last().boundingBox()]);
      expect(tocBox.y + tocBox.height).toBeLessThan(cardBox.y);
    }

    await page.goto('/germany/' + edition + '/living/aachen-day-trip/');
    await expect(page.locator('main.reader-pilot')).toHaveCount(1);
    await expect(page.locator('.reader-pilot-points')).toHaveCount(0);
    await expect(page.locator('.article-sidebar-toc')).toBeVisible();
    await expect(page.locator('.reader-related-card:visible').first()).toBeVisible();
  }
});
