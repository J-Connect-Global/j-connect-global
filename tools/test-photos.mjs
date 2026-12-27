// Start the static server separately. LIVE_ORIGIN=https://j-connect-global.com for production.
// SHOTS=1 runs only the Japanese screenshot pass. No third-party or write requests.
import { chromium } from '@playwright/test';

const env = process.env;
const origin = new URL(env.LIVE_ORIGIN || env.LOCAL_ORIGIN || 'http://127.0.0.1:' + (env.PORT || 4287)).origin;
if (env.LIVE_ORIGIN && !origin.startsWith('https://')) throw Error('LIVE_ORIGIN must use HTTPS');
const names = ['nrw','cologne','duesseldorf','bonn','aachen','muenster','dortmund','moenchengladbach'];
const slugs = names.map((c,i) => i ? c+'-carnival-2026-27-guide' : 'nrw-carnival-2027');
const counts = [7,5,5,4,4,4,4,4];
const shots = !!env.SHOTS;
const sizes = [[1440,960],[768,1024],[390,844]];
const jobs = sizes.flatMap(([width,height]) => (shots ? ['ja'] : ['ja','en']).flatMap(lang =>
  names.flatMap((city,i) => shots && !(width===1440 && [2,4].includes(i) || width===390 && [0,2].includes(i)) ? [] : [{width,height,lang,city,i}])));
const failures = [];
let passed=0, lightboxes=0, pictures=0;
const assert = (ok,msg) => { if (!ok) throw Error(msg); };

async function theme(page,name) {
  await page.evaluate(async name => {
    document.documentElement.dataset.theme = name;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  },name);
}

// Measure computed sRGB colours after compositing translucent backgrounds.
function contrast() {
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const cache=new Map();
  function rgba(c) {
    if (!cache.has(c)) {
      ctx.clearRect(0,0,1,1); ctx.fillStyle=c; ctx.fillRect(0,0,1,1);
      cache.set(c,Array.from(ctx.getImageData(0,0,1,1).data,x=>x/255));
    }
    return cache.get(c);
  }
  const mix=(fg,bg,a=fg[3]) => bg.map((v,i)=>fg[i]*a+v*(1-a));
  const lum=c=>c.slice(0,3).reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),.05);
  const minima={}, bad=[];
  for (const el of document.querySelectorAll('.ks-places .ks-point *, .ks-modes button, .ks-illustration-credit')) {
    if (!el.getClientRects().length || ![...el.childNodes].some(n=>n.nodeType===3 && n.data.trim())) continue;
    const cs=getComputedStyle(el);
    if (cs.visibility==='hidden'||el.matches('.ks-illustration-credit')) continue;
    const kind=el.closest('button,.ks-read')?'button':el.closest('a')?'link':el.closest('.ks-meta b,time')?'date':el.closest('p')?'body':'label';
    const layers=[];
    for (let a=el;a;a=a.parentElement) layers.unshift(getComputedStyle(a));
    let bg=[1,1,1], fg=rgba(cs.color);
    for(const style of layers) bg=mix(rgba(style.backgroundColor),bg);
    const x=lum(mix(fg,bg,fg[3]*Number(cs.opacity))), y=lum(bg);
    const ratio=Math.max(x,y)/Math.min(x,y), size=parseFloat(cs.fontSize);
    minima[kind]=Math.min(minima[kind]??21, +ratio.toFixed(2));
    if(ratio < (size>=24 || (size>=18.67 && +cs.fontWeight>=700) ? 3 : 4.5))
      bad.push([kind,el.textContent.trim().slice(0,25),+ratio.toFixed(2),cs.color,bg.map(v=>Math.round(255*v))]);
  }
  return {minima,bad:bad.slice(0,4),overflow:document.documentElement.scrollWidth-innerWidth};
}

async function shot(page,locator,key) {
  await locator.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const raw=await locator.screenshot({type:'png',animations:'disabled',timeout:12000});
  const jpeg=await page.evaluate(async data=>{
    const im=new Image(); im.src='data:image/png;base64,'+data; await im.decode();
    const c=document.createElement('canvas'), scale=Math.min(1,760/im.width);
    c.width=Math.round(im.width*scale); c.height=Math.round(im.height*scale);
    const ctx=c.getContext('2d'); ctx.imageSmoothingQuality='high'; ctx.drawImage(im,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',.76).split(',')[1];
  },raw.toString('base64'));
  for(const chunk of jpeg.match(/.{1,2000}/g)) console.log('SHOT '+key+' '+chunk);
  pictures++;
}

function extent(el) {
  const pins=[...el.querySelectorAll('a[href^="#ks-"]')].map(a=>a.getBoundingClientRect());
  let span=0;
  for(const a of pins) for(const b of pins) span=Math.max(span,Math.hypot((a.left+a.right-b.left-b.right)/2,(a.top+a.bottom-b.top-b.bottom)/2));
  if(span>1) return span;
  const line=el.querySelector('svg .ks-line') || el.querySelector('svg');
  const box=line.getBoundingClientRect();
  return Math.hypot(box.width,box.height);
}

async function checkMap(map,expected,route) {
  await map.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const data=await map.evaluate(el=>{
    const pins=[...el.querySelectorAll('a[href^="#ks-"]')];
    const hashes=pins.map(pin=>pin.getAttribute('href').slice(1));
    const valid=pins.every((pin,i)=>document.getElementById(hashes[i])?.matches('.ks-places .ks-point') && pin.getBoundingClientRect().width>0);
    const red=[...el.querySelectorAll('svg .ks-line')].some(path=>{
      const cs=getComputedStyle(path), [r,g,b]=(cs.stroke.match(/\d+/g)||[]).map(Number);
      return r>120 && r>g*1.35 && r>b*1.25 && +cs.opacity>0 && +cs.strokeOpacity>0 && parseFloat(cs.strokeWidth)>0 &&
        cs.visibility!=='hidden' && path.getBoundingClientRect().width>0 && (!path.getTotalLength || path.getTotalLength()>0);
    });
    return {hashes,valid,red};
  });
  assert(data.valid && (!expected || new Set(data.hashes).size===expected && data.hashes.length===expected),'Pins '+JSON.stringify(data));
  assert(!route || data.red,'Missing visible red route');
  const initial=await map.evaluate(extent);
  async function press(selector,done) {
    await map.locator(selector).click();
    let value;
    for(let n=0;n<12;n++) {
      await map.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      value=await map.evaluate(extent);
      if(done(value))break;
    }
    return value;
  }
  const zoom=await press('.ks-plus',v=>v>initial*1.02);
  const reset=await press('.ks-home',v=>Math.abs(v-initial)<1.5);
  assert(initial>0 && zoom>initial*1.02 && Math.abs(reset-initial)<1.5,'Zoom/reset '+[initial,zoom,reset].join('/'));
  return data.hashes.length;
}

async function check(context,{width,lang,city,i}) {
  const page=await context.newPage(), tag=[city,lang,width].join('-');
  const base='/germany/'+lang+'/events/', path=base+slugs[i]+'/', hub=base+slugs[0]+'/';
  const errors=[], metrics={tag,ratios:{},pins:[]};
  const test=async (label,fn)=>{try {await fn();} catch(e){errors.push(label+' '+e.message.slice(0,320));}};
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>errors.push('JS '+e.message.slice(0,180)));
  page.on('response',r=>{if(r.url().startsWith(origin+'/assets/') && r.status()>=400) errors.push('HTTP '+r.status()+' '+r.url());});
  try {
    const res=await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:30000});
    assert(res?.status()===200 && new URL(page.url()).pathname===path,'HTTP '+res?.status()+' '+page.url());
    await page.addStyleTag({content:'html {scroll-behavior:auto!important} *,*::before,*::after {transition:none!important;animation:none!important}'});
    const maps=page.locator('.ks-panel .ks-map'), mapCount=await maps.count();
    const cards=page.locator('.ks-places .ks-point'), gallery=page.locator('[data-article-gallery]');
    if(shots) {
      await page.addStyleTag({content:'header, [role="banner"] {visibility:hidden!important}'});
      await page.evaluate(()=>{for (const el of document.body.querySelectorAll('*')) if (['sticky','fixed'].includes(getComputedStyle(el).position) && !el.querySelector('.ks-map')) el.style.visibility='hidden';});
      await theme(page,width===390 || i%2===0?'dark':'light');
      await page.evaluate(async () => {
        await Promise.all([document.fonts.ready,...Array.from(document.querySelectorAll('.ks-places img,.ks-panel img'),im=>{
          im.loading='eager'; return im.decode();
        })]);
      });
      await page.locator('.ks-modes button').last().click();
      await page.evaluate(async () => {
        const im=new Image();im.src='/assets/images/events/karneval-2027/festival.webp';await im.decode();
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
      const fig=page.locator('.ks-chart').first();
      await shot(page,fig,city+'-'+width);
      if(width===390) {
        await shot(page,page.locator('.ks-modes'),'modes-'+city);
        if(i===2) await shot(page,page.locator('.ks-chart').last(),'kids');
      }
    } else {
      await test('Navigation',async()=>{
        assert(await page.locator('html').getAttribute('lang')===lang,'Wrong language');
        const canon=await page.locator('link[rel=canonical]').getAttribute('href');
        assert(canon==='https://j-connect-global.com'+path,'Canonical '+canon);
        assert(await cards.count()===counts[i],'Wrong number of cards');
        assert(await page.locator('.ks-places .ks-links a[href^="https://www.google.com/maps"]').count()===counts[i],'Map links');
        if (width===1440) {
          const social=new URL(await page.locator('meta[property="og:image"]').getAttribute('content'));
          assert(social.origin==='https://j-connect-global.com' && social.pathname.startsWith('/assets/'),'Social card off site');
          const response=await context.request.get(origin+social.pathname,{maxRedirects:0,timeout:10000});
          assert(response.ok() && response.headers()['content-type']?.includes('image/'),'Social card '+response.status());
          await response.dispose();
        }
        if(!i) {
          const links=await page.locator('.ks-cities a.ks-read').evaluateAll(as=>as.map(a=>a.pathname));
          assert(links.length===7 && slugs.slice(1).every(s=>links.includes(base+s+'/')),'City links');
          assert(await page.locator('.ks-cities .ks-photo:visible').count()===7,'City covers');
          const filters=page.locator('.ks-filter button'), totals=[7,1,1,6,2,3,5,7,3];
          assert(await filters.count()===totals.length,'Missing date filters');
          for(const j of [1,2,3,4,5,6,7,8,0]) {
            await filters.nth(j).click();
            assert(await page.locator('.ks-cities .ks-point:visible').count()===totals[j],'Date '+j);
          }
        } else assert(await page.locator('a[href="'+hub+'"]').count()>0,'Missing return link');
      });
      await test('Venue photos',async()=>{
        if(!i){
          const body=await page.locator('body').innerText();
          for(const term of ['1823','1824','1936','Strüßjer','Nubbel','Losser','After-Zoch-Party'])assert(body.includes(term),'Missing '+term);
          const n=await page.locator('figure.article-inline-figure:not([data-article-gallery] figure) img').count();
          metrics.inline=n;
          assert(n>=8,'Expected seven portraits and a closing photo, got '+n);
          return;
        }
        await page.locator('.ks-pair details').evaluateAll(ds=>ds.forEach(el=>el.open=true));
        const photos=page.locator('a.ks-snap'),limit=counts[i]*2;
        const data=await cards.evaluateAll(async cs=>Promise.all(cs.map(async c=>{
          const links=[...c.querySelectorAll('.ks-snap')], credits=[...c.querySelectorAll('.ks-pair .article-photo-credit')];
          const valid=await Promise.all(links.map(async a=>{
            const im=a.querySelector('img'); im.loading='eager'; await im.decode();
            const full=new Image();full.src=a.href;await full.decode();
            return !!im.alt && im.naturalWidth>100 && !im.classList.contains('is-fallback-image') && full.naturalWidth>=im.naturalWidth && a.querySelector('span').innerText.trim().length>0;
          }));
          return {paths:links.map(a=>a.pathname), valid:valid.length===2 && valid.every(Boolean) && credits.length===2 && c.querySelectorAll('figure figcaption .article-photo-credit').length===2 && credits.every(el=>el.querySelectorAll('a').length>=2),ja:/[ぁ-んァ-ン一-龠]/.test(c.innerText)};
        })));
        assert(data.every(o=>o.valid && o.ja===(lang==='ja')),'Card '+JSON.stringify(data.filter(o=>!o.valid||o.ja!==(lang==='ja'))));
        metrics.photos=new Set(data.flatMap(o=>o.paths)).size;
        assert(metrics.photos===limit,'Duplicates');
        const box=page.locator('#jc-article-image-dialog[open]');
        for(const n of width===1440?Array.from({length:limit},(_,j)=>j):[0,limit-1]){
          const thumb=photos.nth(n);
          await thumb.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
          await thumb.click();
          const opened=box.locator('.jc-article-lightbox-canvas img');
          await opened.waitFor({state:'visible',timeout:3000});
          assert(await opened.evaluate(async el=>{await el.decode();return el.src;})===await thumb.evaluate(a=>a.href),'Wrong expanded image');
          await page.keyboard.press('Escape');
          await box.waitFor({state:'hidden',timeout:3000});
        }
      });
      await test('Map panels',async()=>{
        assert(mapCount===((i===2||i===3)?2:1),'Map count '+mapCount);
        const imgs = await page.locator('.ks-map image').evaluateAll(async arr=>Promise.all(arr.map(async el=>{const im=new Image();im.src=el.getAttribute('href');await im.decode();return [im.naturalWidth,im.naturalHeight]})));
        assert(imgs.length===mapCount && imgs.every(([w,h])=>w>1000&&h>900),'Map files '+JSON.stringify(imgs));
        assert(await page.locator('.ks-panel select').count()===0,'Unexpected selector');
      });
      for(let j=0;j<mapCount;j++) await test('Map '+(j+1),async()=>{
        metrics.pins.push(await checkMap(maps.nth(j),j===0?counts[i]:i===3?2:0,!!i && !(i===3 && !j)));
      });
      await test('Illustrated maps',async()=>{
        const modes=page.locator('.ks-modes button');
        assert(await modes.count()===2 && await modes.first().getAttribute('aria-pressed')==='true','Default street map');
        const panel=page.locator('.ks-panel'),note=panel.locator('.ks-illustration-credit');
        const geometry=()=>panel.evaluate(el=>JSON.stringify([...el.querySelectorAll('.ks-map svg')].map(svg=>[
          svg.getAttribute('viewBox'),svg.querySelector('image').getAttribute('href'),
          ...Array.from(svg.querySelectorAll('.ks-line'),l=>l.getAttribute('d')),
          ...Array.from(svg.querySelectorAll('a'),a=>[a.dataset.x,a.dataset.y,a.getAttribute('href')])
        ])));
        const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
        const signature=await geometry();
        await maps.first().locator('.ks-plus').click();await settle();
        const zoom=await geometry();assert(zoom!==signature,'Zoom trigger');
        await modes.last().focus();await page.keyboard.press('Enter');await settle();
        assert(await geometry()===zoom,'Changed map when switching style');
        assert(await modes.last().getAttribute('aria-pressed')==='true' && await note.isVisible(),'Illustration credit or selection');
        assert((await modes.last().innerText()).includes(lang==='ja'?'イラスト':'Illustrated'),'Map button translation');
        await maps.first().locator('.ks-home').click();await settle();
        assert(await geometry()===signature,'Incorrect illustrated map');
        const checked=await panel.evaluate(async el=>{
          const im=new Image();im.src='/assets/images/events/karneval-2027/festival.webp';await im.decode();
          return im.naturalWidth>700 && [...el.querySelectorAll('.ks-stage')].every(stage=>{
            const svg=stage.querySelector('svg'),bounds=svg.getBoundingClientRect();
            const r=[...stage.querySelectorAll('svg a g rect')].map(node=>node.getBoundingClientRect());
            const photo=getComputedStyle(stage,'::before').backgroundImage;
            return photo.includes('festival.webp') && bounds.width>=255 && r.length===stage.querySelectorAll('svg a').length &&
              r.every((a,k)=>a.left>=bounds.left-1&&a.top>=bounds.top-1&&a.right<=bounds.right+1&&a.bottom<=bounds.bottom+1&&r.every((b,j)=>j===k||b.left>=a.right||b.right<=a.left||b.top>=a.bottom||b.bottom<=a.top));
          });
        });
        assert(checked,'Illustration or labels do not fit');
        for(let j=0;j<mapCount;j++)await checkMap(maps.nth(j),j===0?counts[i]:i===3?2:0,!!i && !(i===3 && !j));
        await theme(page,'dark');
        const result=await page.evaluate(contrast);
        assert(result.overflow<=1 && !result.bad.length,'Contrast '+JSON.stringify(result));
        await modes.first().click();await settle();
        assert(await geometry()===signature && !await note.isVisible(),'Reset original style');
        metrics.switched=mapCount;
      });
      await test('Directions and details',async()=>{
        const main = maps.first();
        const all=await page.locator('.ks-panel').evaluate(panel=>({
          langs: /[ぁ-んァ-ン一-龠]/.test(panel.innerText),
          arrows: panel.querySelectorAll('.ks-marks path').length,
          old: !!panel.querySelector('select, iframe, .ks-art, .cologne-map-switches'),
          visible: [...panel.querySelectorAll('.ks-map')].every(m=>{
            const b=m.getBoundingClientRect();
            const r=[...m.querySelectorAll('svg a g rect')].map(e=>e.getBoundingClientRect());
            return r.length===m.querySelectorAll('svg a').length && r.every((a,k)=>a.left>=b.left-1 && a.top>=b.top-1 && a.right<=b.right+1 && a.bottom<=b.bottom+1 && r.every((c,j)=>k===j || c.left>=a.right || a.left>=c.right || c.top>=a.bottom || a.top>=c.bottom));
          })
        }));
        assert((lang==='ja')===all.langs && !all.old && all.visible && (!i||all.arrows>0),JSON.stringify(all));
        const first=main.locator('svg a').first();
        const hash=await first.getAttribute('href');
        await first.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
        await first.locator('g circle').first().click();
        await page.waitForFunction(hash=>location.hash===hash,hash,{timeout:4000});
        assert(await page.locator(hash).isVisible(),'Missing detail '+hash);
        if(width===390) {
          await main.locator('.ks-plus').click();
          const surface=main.locator('svg');
          await page.waitForFunction(()=>document.querySelector('.ks-map.ks-zoomed'));
          const before=await surface.getAttribute('viewBox');
          await surface.focus();await page.keyboard.press('ArrowLeft');
          await page.waitForFunction(value=>document.querySelector('.ks-map svg').getAttribute('viewBox')!==value,before,{timeout:3500});
          await main.locator('.ks-home').click();
        }
      });
      for(const mode of ['dark','light']) await test(mode,async()=>{
        await theme(page,mode);
        const {minima,bad,overflow}=await page.evaluate(contrast);
        metrics.ratios[mode]=minima;
        assert(overflow<=1,'Overflow '+overflow+'px');
        assert(minima.body && minima.date && minima.link && (i || minima.button),'Text missing '+JSON.stringify(minima));
        assert(!bad.length,'Low contrast '+JSON.stringify(bad));
      });
      await test('Galleries',async()=>{
        metrics.galleries=await gallery.count();
        assert(metrics.galleries>0,'Missing gallery');
        const selector='.cologne-gallery-previews a.article-inline-image-zoom';
        for(const group of await gallery.all()) {
          await group.scrollIntoViewIfNeeded();
          await group.locator(selector).first().waitFor({state:'visible'});
        }
        const thumb=gallery.first().locator(selector).first(), box=page.locator('#jc-article-image-dialog[open]');
        await thumb.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await thumb.click();
        const opened=box.locator('.jc-article-lightbox-canvas img');
        await opened.waitFor({state:'visible'});
        assert(await opened.evaluate(async el=>{await el.decode();return el.src;})===await thumb.evaluate(a=>a.href),'Wrong lightbox image');
        await page.keyboard.press('Escape');
        await box.waitFor({state:'hidden'});
        lightboxes++;
      });
      await test('Images',async()=>{
        const result=await page.evaluate(async()=>{
          const images=[...document.images].filter(el=>el.hasAttribute('src') || el.hasAttribute('srcset'));
          for (const im of images) im.loading='eager';
          await Promise.race([Promise.allSettled([document.fonts.ready,...images.map(im=>im.decode())]),new Promise(r=>setTimeout(r,12000))]);
          const broken=images.filter(im=>!im.complete || !im.naturalWidth).map(im=>im.currentSrc||im.src).filter(s=>!s || s.startsWith(location.origin+'/') || s.startsWith('data:'));
          return {count:images.length,broken,overflow:document.documentElement.scrollWidth-innerWidth};
        });
        metrics.images=result.count;
        assert(result.count && !result.broken.length && result.overflow<=1,JSON.stringify(result));
      });
    }
  } catch(e) {errors.push(e.message.slice(0,400));}
  finally {await page.close().catch(()=>{});}
  if(errors.length){failures.push(tag);console.error('FAIL',JSON.stringify({...metrics,errors}));}
  else {passed++;if(!shots) console.log('OK',JSON.stringify(metrics));}
}

const browser=await chromium.launch({executablePath:env.JCONNECT_LOCAL_CHROMIUM || undefined});
try {
  await Promise.all(sizes.map(async ([width,height])=>{
    const context=await browser.newContext({viewport:{width,height},isMobile:width<900,hasTouch:width<900,timezoneId:'Europe/Berlin',serviceWorkers:'block',reducedMotion:'reduce'});
    await context.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      return url.origin===origin && req.method()==='GET' && !/^\/(?:api|cdn-cgi)\//.test(url.pathname)
        ? route.continue() : route.abort('blockedbyclient');
    });
    const queue=jobs.filter(j=>j.width===width);
    await Promise.all(Array.from({length:shots?1:2},async()=>{while(queue.length)await check(context,queue.shift());}));
    await context.close();
  }));
} finally {await browser.close();}
console.log(JSON.stringify({origin,cases:jobs.length,passed,failures,lightboxes,pictures}));
if (failures.length || passed!==jobs.length || (!shots && lightboxes!==jobs.length)) process.exitCode=1;
