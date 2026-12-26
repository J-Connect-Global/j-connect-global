// Run from the repository root after building. LIVE_ORIGIN=https://j-connect-global.com for production.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { once } from 'node:events';

const slugs = ['nrw-carnival-2027', ...['cologne','duesseldorf','bonn','aachen','muenster','dortmund','moenchengladbach'].map(city => city + '-carnival-2026-27-guide')];
const live = process.env.LIVE_ORIGIN;
const port = '4287';
const origin = live ? new URL(live).origin : 'http://127.0.0.1:' + port;
if (live && !origin.startsWith('https://')) throw Error('LIVE_ORIGIN must use HTTPS');
const jobs = ['ja','en'].flatMap(lang => slugs.map(slug => '/' + ['germany', lang, 'events', slug, ''].join('/')));
const sizes = [[390,844],[820,1180],[1440,960]];
let server, browser, passed = 0, lightboxes = 0;
const failures = [];
async function check(context, path, width) {
  const page = await context.newPage();
  const report = { path, width, errors: [], diagnostics: [] };
  const error = value => report.errors.push(String(value));
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => report.diagnostics.push(e.stack || e.message));
  page.on('response', r => {
    if (r.url().startsWith(origin + '/assets/') && r.status() >= 400) report.diagnostics.push(r.status() + ' ' + r.url());
  });
  async function test(name, fn) {
    try { await fn(); } catch (e) { error(name + ' ' + (e.stack || e)); }
  }
  async function click(locator) {
    await locator.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
    await locator.click({timeout:4000});
  }
  try {
    const response = await page.goto(origin + path, {waitUntil:'domcontentloaded',timeout:25000});
    if (response?.status() !== 200 || new URL(page.url()).pathname !== path) throw Error('HTTP ' + response?.status() + ' at ' + page.url());
    if (await page.locator('html').getAttribute('lang') !== path.split('/')[2]) error('Wrong language');
    const lang = path.split('/')[2], base = '/germany/' + lang + '/events/';
    const desired = base + slugs[0] + '/';
    await test('published links and images', async () => {
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      if(canonical !== origin + path) throw Error('Wrong canonical ' + canonical);
      const artwork = await page.locator('.ks-art').evaluate(el=>getComputedStyle(el).backgroundImage);
      if(!artwork.includes('/karneval-2027/festival.webp')) throw Error('Artwork missing');
      if (path === desired) {
        const links = await page.locator('.ks-cities a.ks-read').evaluateAll(as=>as.map(a=>a.pathname));
        if (links.length!==7 || slugs.slice(1).some(s=>!links.includes(base+s+'/'))) throw Error('City navigation ' + links.join(' '));
      } else if(!await page.locator('a[href="'+desired+'"]').count()) throw Error('No return link');
      if (width===1440) {
        const og = await page.locator('meta[property="og:image"]').getAttribute('content');
        if(!og.startsWith(origin + '/assets/')) throw Error('Social card is off site ' + og);
        const cover = await context.request.get(og, {maxRedirects:0});
        if(!cover.ok() || !(cover.headers()['content-type']||'').includes('image/')) throw Error('Social card missing '+og);
        if (path===desired) {
          const pic = await context.request.get(origin + '/assets/images/events/karneval-2027/festival.webp',{maxRedirects:0});
          if(!pic.ok() || !(pic.headers()['content-type']||'').includes('image/')) throw Error('Festival art missing');
          for (const landing of ['/germany/'+lang+'/',base]) {
            const response = await context.request.get(origin + landing,{maxRedirects:0});
            if(!response.ok() || !(await response.text()).includes(desired)) throw Error('Check listing '+landing);
          }
        }
      }
    });
    const gallery = page.locator('[data-article-gallery]');
    if (path.endsWith('/nrw-carnival-2027/')) await test('filter', async () => {
      const filters = page.locator('.ks-filter button');
      const cards = page.locator('.ks-cities .ks-point:visible');
      const totals = [7,1,1,6,2,3,5,7,3];
      if (await filters.count() !== totals.length) throw Error('Missing date controls');
      for (const i of [1,2,3,4,5,6,7,8,0]) {
        await click(filters.nth(i));
        if (await cards.count() !== totals[i]) throw Error('Wrong count for date ' + i);
      }
    });
    report.galleries = await gallery.count();
    if (!report.galleries) error('Missing [data-article-gallery]');
    for (let i=0; i<report.galleries; ++i) {
      await test('gallery ' + i, async () => {
        const group = gallery.nth(i);
        await group.scrollIntoViewIfNeeded();
        await group.locator('.cologne-gallery-previews a.article-inline-image-zoom').first().waitFor({state:'visible'});
      });
    }
    await test('map anchors', async () => {
      const links = await page.locator('.ks-map a[href^="#"]').evaluateAll(nodes => nodes.map(n => {
        const hash = n.getAttribute('href');
        return {hash, found: !!document.getElementById(decodeURIComponent(hash.slice(1)))};
      }));
      report.pins = links.length;
      if (!links.length) error('No .ks-map fragment links');
      for (const link of links) if (!link.found) error('Unresolved pin ' + link.hash);
    });
    await test('map tabs', async () => {
      const frame = page.locator('#cologne-map-google iframe');
      await click(page.locator('#cologne-map-google-tab'));
      await frame.waitFor({state:'visible'});
      if (!/^https:\/\//.test(await frame.getAttribute('src') || '')) error('Google map iframe has no HTTPS source');
      const point = page.locator('[data-ks-select]');
      const previous = await frame.getAttribute('src');
      await point.selectOption({index:1});
      const next = await frame.getAttribute('src');
      if (previous===next || new URL(next).searchParams.get('q') !== await point.inputValue()) throw Error('Point switch failed');
      await click(page.locator('#cologne-map-illustration-tab'));
      await page.locator('#cologne-map-illustration').waitFor({state:'visible'});
      if (await frame.isVisible()) error('Google iframe still visible after switching back');
    });
    if (width === 1440 || width === 390) await test('lightbox', async () => {
      const thumb = gallery.first().locator('.cologne-gallery-previews a.article-inline-image-zoom').first();
      await click(thumb);
      const dialog = page.locator('#jc-article-image-dialog[open]');
      const image = dialog.locator('.jc-article-lightbox-canvas img');
      await image.waitFor({state:'visible'});
      if (await image.evaluate(el => el.src) !== await thumb.evaluate(el => el.href)) throw Error('Wrong photo opened');
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      ++lightboxes;
    });
    await test('assets', async () => {
      const result = await page.evaluate(async () => {
        const images = [...document.images].filter(el => el.hasAttribute('src') || el.hasAttribute('srcset'));
        for (const img of images) img.loading = 'eager';
        await Promise.race([
          Promise.allSettled([document.fonts.ready, ...images.map(img => img.decode())]),
          new Promise(resolve => setTimeout(resolve,15000))
        ]);
        const broken = images.filter(img => !img.complete || !img.naturalWidth).map(img => img.currentSrc || img.src);
        const overflow = document.documentElement.scrollWidth - innerWidth;
        const offenders = overflow > 1 ? [...document.querySelectorAll('main *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1).slice(0,12).map(el => el.outerHTML.slice(0,150)) : [];
        return {images:images.length, broken, overflow, offenders};
      });
      Object.assign(report,result);
      if (result.overflow > 1) error('Page exceeds viewport by ' + result.overflow + 'px');
      for (const url of new Set(result.broken)) {
        if (!url || url.startsWith(origin + '/') || url.startsWith('data:')) error('Broken image ' + url);
        else report.diagnostics.push('External image unavailable: ' + url);
      }
    });
  } catch (e) { error(e.stack || e); }
  finally { await page.close().catch(() => {}); }
  if (report.errors.length) {
    failures.push(report);
    console.error('FAIL ' + JSON.stringify(report));
  } else {
    ++passed;
    console.log('OK ' + width + ' ' + path + ' galleries=' + report.galleries + ' pins=' + report.pins + ' images=' + report.images + ' overflow=' + report.overflow);
    if (report.diagnostics.length) console.warn(JSON.stringify(report.diagnostics));
  }
}
try {
  if (!live) {
    const root = process.env.STATIC_ROOT || (existsSync('_site/germany') ? '_site' : '.');
    server = spawn(process.execPath,['scripts/browser-tests/static-server.mjs'], {
      env:{...process.env,PORT:port,STATIC_ROOT:root}, stdio:['ignore','pipe','inherit']
    });
    const ready = once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
    await Promise.race([ready,once(server,'exit').then(([code]) => {throw Error('Server exited: ' + code);})]);
    console.log('Static root: ' + root);
  }
  browser = await chromium.launch({executablePath:process.env.JCONNECT_LOCAL_CHROMIUM || undefined});
  console.log('Carnival QA ' + origin + ', third-party requests blocked; Google iframe checked in DOM only.');
  await Promise.all(sizes.map(async ([width,height]) => {
    const context = await browser.newContext({viewport:{width,height},isMobile:width < 900,hasTouch:width < 900,timezoneId:'Europe/Berlin',serviceWorkers:'block',reducedMotion:'reduce'});
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      const allowed = url.origin === origin && req.method() === 'GET' && !/^\/(?:api|cdn-cgi)\//.test(url.pathname);
      return allowed ? route.continue() : route.abort('blockedbyclient');
    });
    for (const path of jobs) await check(context,path,width);
    await context.close();
  }));
  console.log(JSON.stringify({origin,pages:jobs.length,widths:sizes.map(s=>s[0]),passed,failed:failures.length,lightboxes}));
  if (failures.length || lightboxes !== 32 || passed !== jobs.length * sizes.length) process.exitCode = 1;
} finally {
  await browser?.close();
  server?.kill();
}
