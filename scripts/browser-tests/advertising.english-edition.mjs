import {test,expect} from '@playwright/test';
const category='?category='+encodeURIComponent('家族・子育て');
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
  await page.route('https://www.googletagmanager.com/**',r=>r.abort());
  await page.route('https://*.google-analytics.com/**',r=>r.abort());
});
for(const lang of ['ja','en']){
  test('advertising trial is contextual and responsive: '+lang,async({page})=>{
    // Exercise the intended house state independently of future real campaigns.
    await page.route('**/assets/data/advertising.json',r=>r.fulfill({json:{schemaVersion:1,familySlugs:['nrw-family-day-trips','kita-u3-tagesmutter-guide'],config:{schemaVersion:1,house:{enabled:true,list:true,articleSlugs:['nrw-family-day-trips']},campaigns:[],approval:null}}}));
    const base='/germany/'+lang;
    await page.goto(base+'/living/'+category);
    const ad=page.locator('.jc-ad--house');
    await expect(ad).toHaveCount(1);
    await expect(ad).toBeVisible();
    await expect(ad.locator('a')).toHaveAttribute('href',base+'/advertising/');
    const rect=await ad.boundingBox();
    expect(rect.width).toBeLessThanOrEqual(page.viewportSize().width);
    expect(rect.width).toBeLessThanOrEqual(page.viewportSize().width<768?320:728);
    await ad.locator('a').click();
    await expect(page).toHaveURL(new RegExp(base+'/advertising/'));
    await expect(page.locator('script[src="/assets/js/site-identity.js"]')).toHaveCount(1);
    expect(await page.evaluate(()=>window.JCONNECT_SITE_IDENTITY?.serviceName)).toBe('J-Connect Germany');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.ad-plan')).toHaveCount(3);
    await expect(page.locator('.ad-inquiry')).toHaveAttribute('href',base+'/contact/');
    await page.goto(base+'/living/nrw-family-day-trips/');
    await expect(page.locator('.jc-ad--house[data-ad-slot="family-article"]')).toBeVisible();
    await page.goto(base+'/living/kita-u3-tagesmutter-guide/');
    await expect(page.locator('.jc-ad')).toHaveCount(0);
    await page.goto(base+'/living/anmeldung-guide/');
    await expect(page.locator('.jc-ad')).toHaveCount(0);
    await page.goto(base+'/living/');
    await expect(page.locator('.jc-ad')).toHaveCount(0);
    await page.locator('.header-subnav a').filter({hasText:lang==='ja'?'子育て':'Parenting'}).first().click();
    await expect(page.locator('.jc-ad--house')).toBeVisible();
  });
}
test('paid creative uses responsive assets, sponsored link and no preview analytics',async({page})=>{
  const now=Date.now();
  // A valid campaign id can coincide with the fallback's id.
  const id='house';
  const desktop='/assets/img/advertising/browser-test-desktop.png',mobile='/assets/img/advertising/browser-test-mobile.png';
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jMRcAAAAASUVORK5CYII=','base64');
  await page.route('**/assets/img/advertising/browser-test-*.png',r=>r.fulfill({contentType:'image/png',body:png}));
  await page.route('**/assets/data/advertising.json',r=>r.fulfill({json:{schemaVersion:1,familySlugs:['nrw-family-day-trips'],config:{schemaVersion:1,house:{enabled:true,list:true,articleSlugs:[]},approval:null,campaigns:[{id,enabled:true,languages:['ja'],list:true,articleSlugs:['nrw-family-day-trips'],startsAt:new Date(now-300000).toISOString(),endsAt:new Date(now+300000).toISOString(),creatives:{ja:{desktop,mobile,alt:'広告テスト',url:'https://example.com/offer'}}}]}}}));
  await page.goto('/germany/ja/living/'+category);
  const ad=page.locator('.jc-ad--paid');
  await expect(ad).toBeVisible();
  await expect(ad.locator('a')).toHaveAttribute('rel','sponsored noopener noreferrer');
  await expect(ad.locator('a')).toHaveAttribute('href','https://example.com/offer');
  await expect(ad.locator('img')).toHaveAttribute('alt','広告テスト');
  await ad.scrollIntoViewIfNeeded();
  await expect.poll(()=>ad.locator('img').evaluate(i=>i.currentSrc)).toContain(page.viewportSize().width<768?mobile:desktop);
  await ad.locator('a').evaluate(a=>a.addEventListener('click',e=>e.preventDefault()));
  await ad.locator('a').click();
  const events=await page.evaluate(()=>window.dataLayer?.filter(e=>e[0]==='event'&&String(e[1]).startsWith('jc_ad_'))||[]);
  expect(events).toHaveLength(0);
  // Simulate resuming at the exclusive end before any timer gets to run.
  await ad.locator('a').evaluate((a,end)=>{
    Date.now=()=>end;
    a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
  },now+300000);
  await expect(ad).toHaveCount(0);
  await expect(page.locator('.jc-ad--house a')).toHaveAttribute('href','/germany/ja/advertising/');
});

test('owner opt-out blocks paid ad metrics even with fresh consent and a loaded GA stub',async({page})=>{
  const {readFile}=await import('node:fs/promises');
  const origin='https://j-connect-global.com', now=Date.now();
  const desktop='/assets/img/advertising/owner-test-desktop.png',mobile='/assets/img/advertising/owner-test-mobile.png';
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jMRcAAAAASUVORK5CYII=','base64');
  const config={schemaVersion:1,familySlugs:['nrw-family-day-trips'],config:{schemaVersion:1,house:{enabled:false,list:false,articleSlugs:[]},approval:null,campaigns:[{id:'owner-test',enabled:true,languages:['ja'],list:true,articleSlugs:['nrw-family-day-trips'],startsAt:new Date(now-300000).toISOString(),endsAt:new Date(now+300000).toISOString(),creatives:{ja:{desktop,mobile,alt:'広告テスト',url:'https://example.com/offer'}}}]}};
  // Use only intercepted synthetic content at the production origin; never send real traffic or GA events.
  await page.route(origin+'/**',async r=>{
    const pathname=new URL(r.request().url()).pathname;
    if(pathname==='/germany/ja/living/')return r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ja"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="/assets/js/cookie-consent.js"></script><script type="module" src="/assets/js/advertising.mjs"></script></head><body><main data-living-hub><div data-living-hub><form></form></div></main></body></html>'});
    if(pathname==='/assets/data/advertising.json')return r.fulfill({json:config});
    if(pathname===desktop||pathname===mobile)return r.fulfill({contentType:'image/png',body:png});
    if(['/assets/js/advertising.mjs','/assets/js/advertising-policy.mjs','/assets/js/cookie-consent.js','/assets/css/advertising.css'].includes(pathname))return r.fulfill({contentType:pathname.endsWith('.css')?'text/css':'text/javascript',body:await readFile('.'+pathname,'utf8')});
    return r.abort();
  });
  async function activate(choice){
    await page.goto(origin+'/germany/ja/living/'+category+'&jc_analytics='+choice);
    const ad=page.locator('.jc-ad--paid');await expect(ad).toBeVisible();
    expect(await page.evaluate(()=>localStorage.getItem('jconnect_analytics_optout'))).toBe(choice==='off'?'true':null);
    if(choice==='off')expect(await page.evaluate(()=>window['ga-disable-G-BSKBFKQY19'])).toBe(true);
    await page.evaluate(()=>{
      localStorage.setItem('jconnect_cookie_consent','accepted');localStorage.setItem('jconnect_ad_metrics_consent_v1','accepted');
      window.JCONNECT_GA_LOADED=true;window.__adTestEvents=[];
      window.gtag=(...args)=>{if(args[0]==='event'&&String(args[1]).startsWith('jc_ad_'))window.__adTestEvents.push(args[1]);};
    });
    await ad.scrollIntoViewIfNeeded();
    await expect.poll(()=>ad.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
    await page.evaluate(()=>window.dispatchEvent(new Event('scroll')));
    await ad.locator('a').evaluate(a=>a.addEventListener('click',e=>e.preventDefault()));
    return ad;
  }
  let ad=await activate('off');
  await page.waitForTimeout(1250);await ad.locator('a').click();
  expect(await page.evaluate(()=>window.__adTestEvents)).toEqual([]);
  ad=await activate('on');
  await expect.poll(()=>page.evaluate(()=>window.__adTestEvents)).toEqual(['jc_ad_impression']);
  await ad.locator('a').click();await ad.locator('a').click();
  expect(await page.evaluate(()=>window.__adTestEvents)).toEqual(['jc_ad_impression','jc_ad_click']);
  ad=await activate('on');
  const expired=await ad.locator('a').evaluate((a,end)=>{
    Date.now=()=>end;
    let blocked=false;
    a.addEventListener('auxclick',event=>{
      blocked=event.defaultPrevented;
      event.preventDefault();
    });
    a.dispatchEvent(new MouseEvent('auxclick',{button:1,bubbles:true,cancelable:true}));
    return {blocked,clicks:window.__adTestEvents.filter(x=>x==='jc_ad_click').length};
  },now+300000);
  expect(expired).toEqual({blocked:true,clicks:0});
  await expect(ad).toHaveCount(0);
  ad=await activate('on');
  config.config.campaigns[0].enabled=false;
  const stale=await ad.locator('a').evaluate(a=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    let blocked=false;
    a.addEventListener('auxclick',event=>{blocked=event.defaultPrevented;event.preventDefault();});
    a.dispatchEvent(new MouseEvent('auxclick',{button:1,bubbles:true,cancelable:true}));
    return {blocked,clicks:window.__adTestEvents.filter(x=>x==='jc_ad_click').length};
  });
  expect(stale).toEqual({blocked:true,clicks:0});
  await expect(ad).toHaveCount(0);
});

test('restoring and resuming a tab rechecks changed or stopped ads without stale links',async({page})=>{
  const now=Date.now();
  const creative={desktop:'/assets/img/advertising/recheck-wide.png',mobile:'/assets/img/advertising/recheck-small.png',alt:'テスト',url:'https://example.com/first'};
  const campaign={id:'recheck',enabled:true,languages:['en'],list:true,articleSlugs:[],
    startsAt:new Date(now-60000).toISOString(),endsAt:new Date(now+3600000).toISOString(),creatives:{en:creative}};
  const data={schemaVersion:1,familySlugs:[],config:{schemaVersion:1,house:{enabled:true,list:true,articleSlugs:[]},approval:null,campaigns:[campaign]}};
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jMRcAAAAASUVORK5CYII=','base64');
  let requests=0, unavailable=false;
  await page.route('**/assets/img/advertising/recheck-*.png',r=>r.fulfill({contentType:'image/png',body:png}));
  await page.route('**/assets/data/advertising.json',r=>{
    requests++;
    return unavailable?r.fulfill({status:503,body:'Unavailable'}):r.fulfill({json:data});
  });
  await page.goto('/germany/en/living/'+category);
  const link=page.locator('.jc-ad--paid a');
  await expect(link).toHaveAttribute('href',creative.url);
  // Advance the clock without reloading. The old ID must not preserve the old URL.
  async function resume(){
    await page.evaluate(()=>{
      const now=Date.now();
      Date.now=()=>now+360000;
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }
  async function restore(){
    return page.evaluate(()=>{
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
      return document.querySelectorAll('.jc-ad--paid a').length;
    });
  }
  creative.url='https://example.com/second';
  await resume();
  await expect(link).toHaveAttribute('href',creative.url);
  unavailable=true;
  const failed=page.waitForResponse(r=>r.url().endsWith('/assets/data/advertising.json')&&r.status()===503);
  expect(await restore()).toBe(0);
  await failed;
  await expect(page.locator('.jc-ad')).toHaveCount(0);
  unavailable=false;
  expect(await restore()).toBe(0);
  await expect(link).toHaveAttribute('href',creative.url);
  campaign.enabled=false;
  expect(await restore()).toBe(0);
  await expect(page.locator('.jc-ad--house a')).toHaveAttribute('href','/germany/en/advertising/');
  await expect(link).toHaveCount(0);
  await resume();
  expect(requests).toBe(5);
  await expect(page.locator('link[href="/assets/css/advertising.css"]')).toHaveCount(1);
});
