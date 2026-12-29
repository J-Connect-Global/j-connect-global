import { test, expect } from '@playwright/test';
const slug='neuss-christmas-markets-2026-guide';
for (const edition of ['ja','en']) {
  test('Neuss E039 full rich guide: venues, photos, map, food, itinerary and no overflow ('+edition+')',async ({page},testInfo)=>{
    test.setTimeout(110_000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=> window === window.top && localStorage.setItem('jconnect_cookie_consent', 'denied'));
    const response=await page.goto('/germany/'+edition+'/events/'+slug+'/');
    expect(response.ok()).toBe(true);
    const main=page.locator('main.article-main');
    await expect(main).toBeVisible();
    const text=await main.innerText();
    for(const mark of ['①','②','③','④','⑤','2007','2027','12'])expect(text).toContain(mark);
    await expect(main.locator('img[src="/assets/images/events/neuss-christmas-market-3d-winter-'+edition+'-20261207.webp"]')).toHaveCount(1);
    const chosen=main.locator('img[src*="neuss-muensterplatz-market-2007.webp"],img[src*="neuss-muensterplatz-market-2007-hero.webp"]');
    await expect(chosen).toHaveCount(2);
    const venues = main.locator('h3.venue-heading');
    await expect(venues).toHaveCount(5);
    const marketFigure = venues.first().locator('xpath=following-sibling::*[1][self::figure]');
    await expect(marketFigure.locator('img[src*="neuss-muensterplatz-market-2007.webp"]')).toBeVisible();
    await expect(marketFigure.locator('figcaption .article-photo-credit')).toContainText('Helmut Wessels');
    for (const venue of await venues.all()) {
      await expect(venue.locator('xpath=following-sibling::*[1][@data-article-gallery]')).toHaveCount(0);
    }
    const landmarkTitle = edition === 'ja' ? '会場周辺の目印' : 'Landmarks near the venues';
    const landmarks = main.getByRole('heading', { name: landmarkTitle, exact: true });
    await expect(landmarks).toBeVisible();
    const references = main.locator('.article-editorial-photo-gallery').filter({ has: page.locator('img[src*="/neuss-"]') });
    await expect(references).toHaveCount(3);
    await expect(references.locator('figure')).toHaveCount(12);
    await expect(references.locator('figure .article-photo-credit')).toHaveCount(12);
    for (const img of await references.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
    }
    await expect(main.locator('img[src*="neuss-am-konvent-2023.webp"]')).toHaveCount(0);
    for(const img of await chosen.all()){
      await img.scrollIntoViewIfNeeded();
      await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
    }
    const captions=await main.locator('figcaption').allTextContents();
    expect(captions.join(' ')).toContain('Helmut Wessels');
    for(const title of (edition==='ja'?['会場別ガイド','モデルコース','よくある質問','食べ物・飲み物']:['Venue-by-venue','itineraries','Frequently asked','Food and drink']))expect(text).toContain(title);
    if(edition==='en') {
      expect(text).toContain('weekends only');
      expect(text).toContain('The final weekend is 19–20 December.');
      expect(text).toContain('From 26 December, only ② is still within its advertised season.');
      expect(text).toContain('⑤ on 20 December.');
      expect(text).toContain('21–23 December');
      expect(text).not.toContain('Sunday 6 December is the final day');
    } else {
      expect(text).toContain('最終週末は12月19〜20日です。');
      expect(text).toContain('12月26日以降、開催期間内なのは②だけです。');
      expect(text).toContain('⑤は12月20日に終了しました。');
      expect(text).toContain('12月21〜23日');
      expect(text).not.toContain('12月6日（日）は④北部のニコラウス市の最終日です');
    }
    // The article recommendation and the formal source list intentionally link to the same organiser.
    const alternateEvent = main.getByRole('link', {
      name: edition === 'ja' ? 'ノイスのクリスマスサーカス（主催者案内）' : 'Neuss Christmas Circus (organiser’s website)',
      exact: true
    });
    await expect(alternateEvent).toHaveCount(1);
    await expect(alternateEvent).toBeVisible();
    await expect(alternateEvent).toHaveAttribute('href', 'https://neusser-weihnachtscircus.de/');
    const alternateEventDetails = alternateEvent.locator('xpath=..');
    for (const time of ['15:00', '16:00', '18:30']) await expect(alternateEventDetails).toContainText(time);
    const alternateEventSource = main.locator('.official-source-section').getByRole('link', {
      name: edition === 'ja'
        ? 'ノイスのクリスマスサーカス主催者：公演時間・年齢別料金・予約条件（2026年12月28日確認）'
        : 'Neuss Christmas Circus organiser: show times, age-based pricing and booking conditions (checked 28 December 2026)',
      exact: true
    });
    await expect(alternateEventSource).toHaveCount(1);
    await expect(alternateEventSource).toBeVisible();
    await expect(alternateEventSource).toHaveAttribute('href', 'https://neusser-weihnachtscircus.de/');
    const zoom=main.locator('a.article-inline-image-zoom[href="/assets/images/events/neuss-muensterplatz-market-2007.webp"]');
    await expect(zoom).toHaveAttribute('aria-haspopup','dialog');
    await zoom.click();
    const modal=page.locator('#jc-article-image-dialog');
    await expect(modal).toBeVisible();
    await expect(modal.locator('img')).toBeVisible();
    await expect(modal.locator('img')).toHaveAttribute('src', /neuss-muensterplatz-market-2007\.webp$/);
    await expect(modal.locator('.jc-article-gallery-position')).toBeHidden();
    await page.keyboard.press('ArrowRight');
    await expect(modal.locator('img')).toHaveAttribute('src', /neuss-muensterplatz-market-2007\.webp$/);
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
  test('Neuss E039 localized map and same-page lightbox ('+edition+')',async ({page,context},testInfo)=>{
    test.setTimeout(60_000);
    await page.addInitScript(()=> window === window.top && localStorage.setItem('jconnect_cookie_consent', 'denied'));
    const response=await page.goto('/germany/'+edition+'/events/'+slug+'/');
    expect(response.ok()).toBe(true);
    await page.evaluate(async()=>{await document.fonts.ready;});
    const asset='/assets/images/events/neuss-christmas-market-3d-winter-'+edition+'-20261207.webp';
    const map=page.locator('main.article-main img[src="'+asset+'"]');
    await expect(map).toHaveCount(1);
    await expect(page.locator('main.article-main img[src*="neuss-christmas-market-3d-winter-'+(edition==='ja'?'en':'ja')+'-20261207.webp"]')).toHaveCount(0);
    await expect(map).toHaveAttribute('width','1440');
    await expect(map).toHaveAttribute('height','960');
    await map.scrollIntoViewIfNeeded();
    await expect.poll(()=>map.evaluate(node=>node.complete&&node.naturalWidth>0)).toBe(true);
    // HTML srcset width descriptors density-correct naturalWidth/naturalHeight.
    // Assert the selected asset, rendered source ratio, and independently decode
    // the original without srcset so its 1440 × 960 raster remains a hard gate.
    const decoded=await map.evaluate(async node=>{
      await node.decode();
      const original=new Image();
      original.src=node.currentSrc;
      await original.decode();
      const rect=node.getBoundingClientRect();
      return {url:node.currentSrc,ratio:node.naturalWidth/node.naturalHeight,renderedRatio:rect.width/rect.height,width:original.naturalWidth,height:original.naturalHeight};
    });
    expect(decoded.url).toBe(new URL(asset,page.url()).href);
    expect(decoded.ratio).toBeCloseTo(1.5,2);
    expect(decoded.renderedRatio).toBeCloseTo(1.5,2);
    expect([decoded.width,decoded.height]).toEqual([1440,960]);
    const fig=map.locator('xpath=ancestor::figure[1]');
    const caption=fig.locator('figcaption');
    await expect(caption).toContainText('OpenStreetMap');
    await expect(caption).toContainText('ODbL');
    await expect(caption).toContainText(edition==='ja'?'会場の位置は概略':'Venue locations are approximate');
    await expect(caption).toContainText(edition==='ja'?'③④は終了済み、⑤は週末限定':'③ and ④ have closed. ⑤ opens on selected weekends only');
    const directions=page.locator('main.article-main table:not(.market-city-hours, .cologne-timeline, .cologne-venue-table)').filter({
      has: page.locator('a[href*="google.com/maps/search/"]')
    });
    await expect(directions).toHaveCount(0);
    const capture=async (target,label,options={})=>{
      const name='neuss-'+edition+'-'+testInfo.project.name+'-'+label;
      const path=testInfo.outputPath(name+'.png');
      await target.screenshot({path,animations:'disabled',...options});
      await testInfo.attach(name,{path,contentType:'image/png'});
    };
    await capture(fig,'map',{style:'.site-header,.jc-skip-link { visibility:hidden !important; }'});
    const trigger=page.locator('a.article-inline-image-zoom[href="'+asset+'"]');
    await expect(trigger).toHaveAttribute('aria-haspopup','dialog');
    await expect(trigger).not.toHaveAttribute('target','_blank');
    const url=page.url(), pages=context.pages().length;
    await trigger.press('Enter');
    const modal=page.locator('#jc-article-image-dialog');
    await expect(modal).toBeVisible();
    const modalImage=modal.locator('img');
    await expect.poll(()=>modalImage.evaluate(node=>node.complete&&node.naturalWidth>0)).toBe(true);
    await expect(modalImage).toHaveAttribute('src',new URL(asset,url).href);
    expect(await modalImage.evaluate(node=>[node.naturalWidth,node.naturalHeight])).toEqual([1440,960]);
    expect(await modalImage.evaluate(node=>node.getBoundingClientRect().width)).toBeLessThanOrEqual(page.viewportSize().width);
    await capture(page,'map-lightbox');
    const actual=modal.getByRole('button',{name:edition==='ja'?'原寸表示':'Actual size'});
    await actual.click();
    await expect(actual).toHaveAttribute('aria-pressed','true');
    await expect.poll(()=>modalImage.evaluate(node=>Math.round(node.getBoundingClientRect().width))).toBe(1440);
    await modal.getByRole('button',{name:edition==='ja'?'全体表示':'Fit to screen'}).click();
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
    await expect(trigger).toBeFocused();
    expect(page.url()).toBe(url);
    expect(context.pages().length).toBe(pages);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  });
}
