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
  const id='test-preview';
  const desktop='/assets/img/advertising/browser-test-desktop.png',mobile='/assets/img/advertising/browser-test-mobile.png';
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jMRcAAAAASUVORK5CYII=','base64');
  await page.route('**/assets/img/advertising/browser-test-*.png',r=>r.fulfill({contentType:'image/png',body:png}));
  await page.route('**/assets/data/advertising.json',r=>r.fulfill({json:{schemaVersion:1,familySlugs:['nrw-family-day-trips'],config:{schemaVersion:1,house:{enabled:false,list:false,articleSlugs:[]},approval:null,campaigns:[{id,enabled:true,languages:['ja'],list:true,articleSlugs:['nrw-family-day-trips'],startsAt:new Date(now-300000).toISOString(),endsAt:new Date(now+300000).toISOString(),creatives:{ja:{desktop,mobile,alt:'広告テスト',url:'https://example.com/offer'}}}]}}}));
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
});
