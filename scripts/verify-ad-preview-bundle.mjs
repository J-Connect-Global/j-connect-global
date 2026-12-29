// Exercise the exact hosted preview folder offline, before deployment credentials are present.
// Anonymous Access checks on both real URLs still run separately.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {chromium} from '@playwright/test';
import {resolveAd,routeSlot} from '../assets/js/advertising-policy.mjs';

const root=join(process.cwd(),'_preview');
const files=new Set();
for(const entry of await readdir(root,{recursive:true,withFileTypes:true})) {
  assert(!entry.isSymbolicLink());
  if(!entry.isFile())continue;
  const name=relative(root,join(entry.parentPath,entry.name)).replaceAll('\\','/');
  assert(!/^(?:admin\/|CNAME$|sitemap\.xml$)|(?:^|\/)(?:private-records.*|advertising-admin.*|\.env.*|.*\.pem)$|\.(?:mp4|webm|mov|m4v)$/i.test(name),'Unexpected preview file');
  // A copied console directory or exported ledger may have a different prefix.
  // Stop before upload and avoid logging paths that could identify an advertiser.
  assert(!/(?:^|\/)(?:tools\/advertising\/|\.jconnect-advertising\/|admin\.js$|admin\.css$|metrics\.mjs$|jconnect-advertising-private-.*\.json$|\.records-[^/]+$)/i.test(name),
    'Unexpected private advertising tool or ledger');
  files.add(name);
}
const read=name=>readFile(join(root,name),'utf8');
assert.deepEqual(JSON.parse(await read('assets/data/my-sync.json')),{});
for (const name of files) {
  if (/(?:^|\/)(?:cookie-consent|article-analytics)\.js$/i.test(name))assert.equal(await read(name),'');
}
const {config,familySlugs}=JSON.parse(await read('assets/data/advertising.json'));
assert.equal(config.approval,null);
for(const asset of ['assets/js/advertising.mjs','assets/js/advertising-policy.mjs','assets/css/advertising.css']) {
  assert(files.has(asset),'Missing advertising asset: '+asset);
}
const headers=Object.fromEntries((await read('_headers')).trim().split('\n').slice(1).map(line=>{
  const split=line.indexOf(':');
  return [line.slice(0,split).trim().toLowerCase(),line.slice(split+1).trim()];
}));
assert.match(headers['x-robots-tag'],/noindex/);
assert.equal(headers['cache-control'],'no-store');
for(const rule of ["form-action 'none'","connect-src 'self'","worker-src 'none'","media-src 'none'"])
  assert(headers['content-security-policy'].includes(rule));
const origin='https://preview.invalid';
const browser=await chromium.launch();
try {
  for(const width of [1440,768,360]) {
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<1000,serviceWorkers:'block'});
    await page.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      if(url.origin!==origin || req.method()!=='GET')return route.abort();
      const path=decodeURIComponent(url.pathname).slice(1)+(url.pathname.endsWith('/')?'index.html':'');
      if(!files.has(path))return route.fulfill({status:404,body:''});
      return route.fulfill({path:join(root,path),headers,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
    });
    for(const lang of ['ja','en']) {
      const base='/germany/'+lang+'/';
      async function open(path) {
        const url=new URL(base+path,origin);
        assert.equal((await page.goto(url.href,{waitUntil:'domcontentloaded'})).status(),200);
        await page.locator('#jc-preview-marker').waitFor({timeout:8000});
        assert.match(await page.locator('meta[name=robots]').first().getAttribute('content'),/noindex/);
        assert.equal(await page.locator('meta[name="jc-csrf"]').count(),0);
        assert(await page.evaluate(()=>!window.JCONNECT_GA_LOADED && !window.gtag),'Analytics initialized in '+url.pathname);
        assert.equal(await page.locator('video, a[href*=".mp4"]').count(),0);
        return url;
      }
      for(const path of ['living/?category=家族・子育て','living/nrw-family-day-trips/']) {
        const url=await open(path);
        const ad=resolveAd(config,routeSlot(url.pathname,url.search,familySlugs));
        if(!ad)continue;
        const link=page.locator('.jc-ad--'+ad.type+' .jc-ad__link');
        await link.waitFor({timeout:10000});
        if(ad.type==='house')assert.equal(await link.getAttribute('href'),base+'advertising/');
        const bounds=await link.boundingBox();
        assert(bounds && bounds.x>=-1 && bounds.x+bounds.width<=width+1 && bounds.height>0);
      }
      await open('advertising/');
      assert.equal(await page.locator('.ad-plan').count(),3);
      assert.equal(await page.locator('.ad-inquiry').getAttribute('href'),base+'contact/');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await open('about/');
      await page.waitForFunction(()=>[...document.querySelectorAll('figure img[src*="jc001-brand-film"]')].some(img=>img.complete && img.naturalWidth>0),null,{timeout:8000});
      console.log('Offline hosted preview passed',lang,width);
    }
    await page.close();
  }
} finally { await browser.close(); }
