import { test, expect } from '@playwright/test';
const slug='neuss-christmas-markets-2026-guide';
for (const edition of ['ja','en']) {
  test('Neuss E039 full rich guide: venues, photos, map, food, itinerary and no overflow ('+edition+')',async ({page},testInfo)=>{
    test.setTimeout(110_000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>localStorage.setItem('jconnect_cookie_consent','denied'));
    const response=await page.goto('/germany/'+edition+'/events/'+slug+'/');
    expect(response.ok()).toBe(true);
    const main=page.locator('main.article-main');
    await expect(main).toBeVisible();
    const text=await main.innerText();
    for(const mark of ['①','②','③','④','⑤','2007','2025','2015','2023','2027','12'])expect(text).toContain(mark);
    await expect(main.locator('img[src*="neuss-christmas-map-2026-'+edition+'.webp"]')).toHaveCount(1);
    const chosen=main.locator('img[src*="neuss-muensterplatz-market-2007.webp"],img[src*="neuss-quirinusmuenster-2025.webp"],img[src*="neuss-furth-st-josef-2015.webp"],img[src*="neuss-racecourse-tribune-2023.webp"]');
    await expect(chosen).toHaveCount(4);
    for(const img of await chosen.all()){
      await img.scrollIntoViewIfNeeded();
      await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
    }
    const captions=await main.locator('figcaption').allTextContents();
    for(const author of ['Helmut Wessels','Chris06','Solches'])expect(captions.join(' ')).toContain(author);
    for(const title of (edition==='ja'?['会場別ガイド','モデルコース','よくある質問','食べ物・飲み物']:['Venue-by-venue','itineraries','Frequently asked','Food and drinks']))expect(text).toContain(title);
    if(edition==='en') {
      expect(text).toContain('weekends only');
      expect(text).toContain('As of 7 December');
      expect(text).toContain('21–23 December');
      expect(text).not.toContain('Sunday 6 December is the final day');
    } else {
      expect(text).toContain('12月7日時点で③フライトホーフ');
      expect(text).toContain('12月21〜23日');
      expect(text).not.toContain('12月6日（日）は④北部のニコラウス市の最終日です');
    }
    const zoom=main.locator('a.article-inline-image-zoom[href="/assets/images/events/neuss-muensterplatz-market-2007.webp"]');
    await expect(zoom).toHaveAttribute('aria-haspopup','dialog');
    await zoom.click();
    const modal=page.locator('#jc-article-image-dialog');
    await expect(modal).toBeVisible();
    await expect(modal.locator('img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
    expect(errors).toEqual([]);
    const names=['article-header','first-venue','food','end'];
    const targets=[page,main.locator('img[src*="neuss-muensterplatz-market-2007.webp"]'),main.locator('img[src*="cologne-food-gluehwein-ai-20261205.webp"]')];
    for(let i=0;i<targets.length;i++){if(i===0)await page.evaluate(()=>window.scrollTo(0,0));else await targets[i].scrollIntoViewIfNeeded(); const path=testInfo.outputPath('neuss-rich-'+edition+'-'+testInfo.project.name+'-'+names[i]+'.png'); await page.screenshot({path,animations:'disabled'});await testInfo.attach('neuss-rich-'+edition+'-'+testInfo.project.name+'-'+names[i],{path,contentType:'image/png'});}
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    const endPath=testInfo.outputPath('neuss-rich-'+edition+'-'+testInfo.project.name+'-end.png');
    await page.screenshot({path:endPath,animations:'disabled'});
    await testInfo.attach('neuss-rich-'+edition+'-'+testInfo.project.name+'-end',{path:endPath,contentType:'image/png'});
  });
}
