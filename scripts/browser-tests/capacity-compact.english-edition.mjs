import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { trimArticleIndentation } from '../build-pages-artifact.mjs';

// Compare exactly the same HTML before and after the new transformation.
// Local assets use the ordinary artifact server; all external calls are blocked.
for (const locale of ['ja', 'en']) {
  for (const article of [
    'events/cologne-christmas-markets-2026-guide',
    'living/germany-bread-guide',
    'learn-german/travel-german-phrases',
  ]) {
    test(`Shared markup indentation preserves ${locale}/${article} rendered layout`, async ({browser, baseURL}, testInfo) => {
      test.setTimeout(60_000);
      const origin = new URL(baseURL).origin;
      const routePath = `/germany/${locale}/${article}/`;
      const raw = await readFile(new URL(`../..${routePath}index.html`, import.meta.url), 'utf8');
      const before = trimArticleIndentation(raw, {compactSharedMarkup:false});
      const after = trimArticleIndentation(raw);
      expect(Buffer.byteLength(after)).toBeLessThan(Buffer.byteLength(before));
      const context = await browser.newContext({
        baseURL,
        viewport:testInfo.project.use.viewport,
        isMobile:Boolean(testInfo.project.use.isMobile),
        hasTouch:Boolean(testInfo.project.use.hasTouch),
        locale:'ja-JP', timezoneId:'Europe/Berlin',
        javaScriptEnabled:false, serviceWorkers:'block',
      });
      try {
        const page = await context.newPage();
        await page.route(url => url.origin !== origin, route => route.abort());
        let markup = before;
        await page.route(url => url.origin === origin && url.pathname === routePath,
          route => route.fulfill({contentType:'text/html; charset=utf-8', body:markup}));
        async function render(html) {
          markup = html;
          await page.goto(routePath, {waitUntil:'load'});
          await page.evaluate(() => document.fonts.ready);
          const layout = await page.evaluate(() => {
            const elements = [...document.querySelectorAll('header, header .brand, header .search-box, header .theme-toggle, main, picture, .reader-footer-card, .reader-related-card')];
            const round = n => Math.round(n * 100) / 100;
            return {
              text:document.body.innerText,
              title:document.title,
              rects:elements.map(element => {
                const rect=element.getBoundingClientRect(), computed=getComputedStyle(element);
                return [element.tagName,element.id,element.getAttribute('class'),element.getAttribute('href'),element.getAttribute('aria-label'),
                  computed.display,computed.whiteSpace,...[rect.x,rect.y,rect.width,rect.height].map(round)];
              }),
              scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
            };
          });
          const digest = createHash('sha256').update(layout.text).digest('hex');
          const header = await page.locator('header').first().screenshot({animations:'disabled',caret:'hide'});
          const card = page.locator('.reader-footer-card:visible, .reader-related-card:visible').first();
          let cardHash = null;
          if (await card.count()) {
            await card.scrollIntoViewIfNeeded();
            await card.evaluate(element => Promise.all([...element.querySelectorAll('img')].map(img => img.decode().catch(()=>{}))));
            cardHash = createHash('sha256').update(await card.screenshot({animations:'disabled',caret:'hide'})).digest('hex');
          }
          return {digest,title:layout.title,rects:layout.rects,scroll:layout.scroll,
            headerHash:createHash('sha256').update(header).digest('hex'),cardHash};
        }
        expect(await render(after)).toEqual(await render(before));
      } finally {
        await context.close();
      }
    });
  }
}
