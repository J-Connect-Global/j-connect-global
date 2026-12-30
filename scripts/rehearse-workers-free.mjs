// Validation-only Worker Static Assets rehearsal for the already byte-verified candidate.
// Never deploy or use Cloudflare credentials. No private bindings, paid resources, or API calls.
import assert from 'node:assert/strict';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { homedir } from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, webkit } from '@playwright/test';
import { workerSource } from './workers-range.mjs';

export async function rehearseWorkersFree({root,site,index,videos,before,after,playerUrl,clips}){
  assert(after.length<=20000&&after.includes('404.html')&&after.includes('germany/app-worker.js'));
  assert(videos.length>0&&videos.length<100);
  execFileSync(process.execPath,['scripts/validate-production-seo.mjs','--site-dir',site],{stdio:'inherit'});
  const src=await workerSource({site,index,videos});
  assert(gzipSync(src).length<=3*1024*1024,'Worker exceeds Free bundle size');
  const mediaPaths=[...videos.map(v=>'/'+v.path),'/assets/audio/de/*.mp3'];
  await writeFile(join(root,'worker.mjs'),src);
  const config={name:'jc-local-only-qa',main:'./worker.mjs',compatibility_date:'2025-11-01',workers_dev:false,preview_urls:false,
    assets:{directory:'./'+relative(root,site).replaceAll('\\','/'),binding:'ASSETS',
      html_handling:'auto-trailing-slash',not_found_handling:'404-page',run_worker_first:mediaPaths}};
  await writeFile(join(root,'wrangler.json'),JSON.stringify(config,null,2));
  console.log('Workers local candidate',before.length,'=>',after.length,'files; gzip',gzipSync(src).length,'bytes; routes',mediaPaths.length);
  const port=Number(process.env.JC_WORKERS_QA_PORT||8897),local='http://127.0.0.1:'+port;
  const env={PATH:process.env.PATH,HOME:root,CI:'true',WRANGLER_SEND_METRICS:'false',
    npm_config_cache:process.env.npm_config_cache||join(homedir(),'.npm')};
  // CI uses normal networking; local sandbox may require a loopback-only process shim.
  for(const name of ['NODE_OPTIONS','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE','HTTP_PROXY','HTTPS_PROXY','NO_PROXY'])if(process.env[name])env[name]=process.env[name];
  const proc=spawn('npx',['--yes','wrangler@4.53.0','dev','--local','--ip','127.0.0.1','--port',String(port),'--config',join(root,'wrangler.json')],{
    cwd:root,detached:true,stdio:['ignore','pipe','pipe'],env});
  let tail=''; const append=chunk=>{tail=(tail+chunk).slice(-2000);};
  proc.stdout.on('data',append);proc.stderr.on('data',append);proc.on('error',append);
  const read=file=>readFile(join(site,file));
  const get=(path,init={})=>{
    const url=new URL(path,local); assert.equal(url.origin,local);
    return fetch(url,{...init,redirect:'manual',signal:AbortSignal.timeout(20000)});
  };
  const identical=async(path,file,mime)=>{
    const res=await get(path);
    assert.equal(res.status,200,path);
    assert.match(res.headers.get('Content-Type')||'',mime,path);
    assert.equal(res.headers.get('X-JC-QA-Media'),null,'Static URL ran media Worker');
    assert((await read(file)).equals(Buffer.from(await res.arrayBuffer())),file);
  };
  try{
    let ready=false;
    for(let i=0;i<120&&proc.exitCode===null;i++){
      const res=await get('/deployment-manifest.json').catch(()=>null);
      if(res){ready=res.ok&&(await res.text())===(await read('deployment-manifest.json')).toString();if(ready)break;}
      await delay(500);
    }
    assert(ready,'Wrangler local Worker did not start: '+tail);
    const origin='https://j-connect-global.com';
    const routes=[...(await read('sitemap.xml')).toString().matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
    for(let i=0;i<routes.length;i+=8){
      await Promise.all(routes.slice(i,i+8).map(async url=>{
        assert.equal(url.origin,origin);
        assert(url.pathname.endsWith('/'),url.pathname);
        await identical(url.pathname,url.pathname.slice(1)+'index.html',/text\/html/);
      }));
    }
    console.log('Workers local sitemap byte equality',routes.length,'HTML URLs');
    for(const [path,mime] of [['robots.txt',/text\/plain/],['sitemap.xml',/xml/],
      ['germany/app-worker.js',/javascript/],['assets/audio/de/catalog.js',/javascript/],
      ['assets/data/advertising.json',/json/],['assets/js/advertising.mjs',/javascript/]]){
      await identical('/'+path,path,mime);
    }
    await identical(playerUrl,'assets/js/german-audio.js',/javascript/);
    const query='?category='+encodeURIComponent('家族・子育て')+'&ref=qa';
    for(const lang of ['ja','en']){
      const base='/germany/'+lang+'/';
      await identical(base+'app.webmanifest',base.slice(1)+'app.webmanifest',/json/);
      await identical(base+'living/'+query,base.slice(1)+'living/index.html',/text\/html/);
      const res=await get(base+'living/index.html'+query);
      assert([301,302,307,308].includes(res.status),res.status);
      assert.equal(new URL(res.headers.get('Location'),local).href,local+base+'living/'+query);
      await res.body?.cancel();
      const miss=await get(base+'does-not-exist-workers-qa-954/');
      assert.equal(miss.status,404);
      await miss.body?.cancel();
    }
    const ids=Object.keys(index);
    const sampleAudio=[ids.find(id=>index[id][1]===0),ids.find(id=>index[id][1]>0),
      ids.filter(id=>index[id][1]>0).at(-1),ids.reduce((a,b)=>index[b][2]>index[a][2]?b:a,ids[0])];
    const media=[...videos.map(v=>v.path),...new Set(sampleAudio.map(id=>'assets/audio/de/'+id+'.mp3'))];
    let tests=0;
    for(const path of media){
      const bytes=await readFile(join('_site',path));
      const size=bytes.length,pathType=path.endsWith('.mp4')?/video\/mp4/:/audio\/mpeg/;
      const redirectSafe='/'+path+'?oldcache=1';
      const head=await get(redirectSafe,{method:'HEAD'});
      assert.equal(head.status,200,path);
      assert.equal(Number(head.headers.get('Content-Length')),size,path);
      assert.match(head.headers.get('Content-Type')||'',pathType);
      assert.equal(head.headers.get('Accept-Ranges'),'bytes');
      assert.equal((await head.arrayBuffer()).byteLength,0);
      assert.equal(head.headers.get('X-JC-QA-Media'),'worker-range');
      tests++;
      const etag=head.headers.get('ETag');assert(etag);
      async function segment(range,a,b,extra={}){
        const res=await get(redirectSafe,{headers:{Range:'bytes='+range,...extra}});
        assert.equal(res.status,206,path+' '+range);
        assert.equal(res.headers.get('Content-Range'),'bytes '+a+'-'+b+'/'+size);
        assert.equal(Number(res.headers.get('Content-Length')),b-a+1);
        assert.match(res.headers.get('Content-Type')||'',pathType);
        assert(Buffer.from(await res.arrayBuffer()).equals(bytes.subarray(a,b+1)),path+' '+range);
        tests++;
      }
      const n=Math.min(4096,size),mid=Math.floor(size/2);
      await segment('0-'+(n-1),0,n-1);
      await segment(mid+'-'+Math.min(mid+n-1,size-1),mid,Math.min(mid+n-1,size-1));
      await segment('-'+n,size-n,size-1);
      await segment((size-n)+'-',size-n,size-1,{'If-Range':etag});
      const bad=await get(redirectSafe,{headers:{Range:'bytes='+size+'-'}});
      assert.equal(bad.status,416);
      assert.equal(bad.headers.get('Content-Range'),'bytes */'+size);
      await bad.body?.cancel();tests++;
      const full=await get(redirectSafe,{headers:{Range:'bytes=0-5','If-Range':'"different"'}});
      assert.equal(full.status,200);
      assert(Buffer.from(await full.arrayBuffer()).equals(bytes)); tests++;
      const cached=await get(redirectSafe,{headers:{'If-None-Match':etag}});
      assert.equal(cached.status,304);await cached.body?.cancel();tests++;
    }
    const unknown=await get('/assets/audio/de/00000000000000000000000000000000.mp3');
    assert.equal(unknown.status,404);await unknown.body?.cancel();
    const [pack]=index[sampleAudio[1]];
    await identical('/assets/audio/de/'+pack,'assets/audio/de/'+pack,/octet-stream/);
    console.log('Workers actual stored media HTTP',media.length,'assets,',tests,'cases; new packed audio stays static.');
    if(process.env.JC_WORKERS_QA_HTTP_ONLY==='1'){
      console.log('HTTP-only local mode: native browser playback NOT tested.');return;
    }
    const launchOptions=process.env.JC_WORKERS_CHROMIUM_PATH?{executablePath:process.env.JC_WORKERS_CHROMIUM_PATH,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']}:{};
    const browsers=[['chromium',chromium,launchOptions],['webkit',webkit,{}]];
    if(process.env.JC_WORKERS_QA_SKIP_WEBKIT==='1')browsers.pop();
    for(const id of ["0a7af503136a4cef25200c17a6328d0b","0cc1c582baac34e93a7775a8bfe78bfc","561c89cacf0332e1a83f989ba77f3628","833d6a3c7a0f7789d0ae2972e8560ce5","c39e3bb0037f52a781a89e4355a6cbed","c8a4b8ef2e405362db071bc5e08edf93"]){
      for(const method of ['GET','HEAD']){
        const r=await get('/assets/audio/de/'+id+'.mp3',{method});
        assert.equal(r.status,404);
        await r.body?.cancel();
      }
    }
    console.log('Withdrawn recordings 12/12 absent');
    const config=(await (await get('/assets/data/advertising.json')).json()).config;
    assert.deepEqual(config.campaigns,[]);
    assert.equal(config.approval,null);
    for(const [name,type,options] of browsers){
      const browser=await type.launch(options);
      try{
        for(const width of [1440,768,360]){
          const touch=width<1000;
          const demo=await browser.newPage({viewport:{width,height:900},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
          await demo.addInitScript(()=>{localStorage.setItem('jconnect_cookie_consent','denied');localStorage.setItem('jconnect_analytics_optout','true');});
          await demo.route('**/*',async r=>{
            const u=new URL(r.request().url());
            if(u.origin!==local||r.request().method()!=='GET')return r.abort();
            if(u.pathname==='/assets/data/advertising.json')await delay(1500);
            return r.continue();
          });
          for(const lang of ['ja','en']){
            const base=local+'/germany/'+lang+'/';
            for(const path of ['living/?category='+encodeURIComponent('家族・子育て'),'living/nrw-family-day-trips/']){
              const res=await demo.goto(base+path,{waitUntil:'domcontentloaded'});
              assert.equal(res.status(),200);
              const link=demo.locator('.jc-ad--house .jc-ad__link');
              await link.waitFor({timeout:15000});
              assert.equal(await demo.locator('.jc-ad').count(),1);
              const box=await link.boundingBox();
              assert(box&&box.x>=-1&&box.x+box.width<=width+1&&box.height>0);
              if(touch)await link.tap();else await link.click();
              await demo.waitForURL(base+'advertising/');
              assert.equal(await demo.locator('.ad-plan').count(),3);
              assert.equal(await demo.locator('.ad-inquiry').getAttribute('href'),'/germany/'+lang+'/contact/');
              assert.match(await demo.locator('meta[name=robots]').first().getAttribute('content'),/noindex/i);
              assert(await demo.evaluate(()=>!window.JCONNECT_GA_LOADED&&document.documentElement.scrollWidth<=innerWidth+1));
              console.log('Delayed ad fixture passed',name,lang,width,path.split('?')[0]);
            }
          }
          await demo.close();
        }
        const page=await browser.newPage({serviceWorkers:'allow'});
        await page.addInitScript(()=>{localStorage.setItem('jconnect_cookie_consent','denied');localStorage.setItem('jconnect_analytics_optout','true');});
        // Only local HTTP and test HTML; do not activate ads, sync or speech APIs.
        await page.route('**/*',route=>{
          const url=new URL(route.request().url());
          if(url.origin!==local||route.request().method()!=='GET')return route.abort();
          if(url.pathname==='/qa-media-test')return route.fulfill({contentType:'text/html',body:'<!doctype html><button>Play</button><video controls muted></video><audio controls></audio><script src="/assets/audio/de/catalog.js"></script><script src="'+playerUrl+'"></script>'});
          return route.continue();
        });
        await page.goto(local+'/qa-media-test');
        let nativeFilms=0;
        for(const video of videos){
          const result=await page.evaluate(async path=>{
            const v=document.querySelector('video');v.src=path;v.muted=true;
            const until=(event,ms=12000)=>new Promise((resolve,reject)=>{
              const timer=setTimeout(()=>reject(Error(event+' timeout')),ms);
              v.addEventListener(event,()=>{clearTimeout(timer);resolve();},{once:true});
              v.addEventListener('error',()=>{clearTimeout(timer);reject(Error('media error'));},{once:true});
            });
            v.load();if(v.readyState<1)await until('loadedmetadata');
            await v.play();await new Promise(r=>setTimeout(r,500));
            const initial=v.currentTime;v.pause();
            const seek=until('seeked');v.currentTime=v.duration*.65;await seek;
            const at=v.currentTime;await v.play();await new Promise(r=>setTimeout(r,500));v.pause();
            return [initial,at,v.currentTime,v.duration];
          },'/'+video.path);
          assert(result[0]>0&&Math.abs(result[1]-result[3]*.65)<1&&result[2]>result[1],JSON.stringify(result));
          nativeFilms++;
        }
        // Direct legacy URL native audio and current packed-player playback.
        const old=sampleAudio[1],oldPath='/assets/audio/de/'+old+'.mp3';
        await page.evaluate(async path=>{
          const a=document.querySelector('audio');a.muted=true;a.src=path;await a.play();
          if(!a.ended)await new Promise((ok,fail)=>{a.addEventListener('ended',ok,{once:true});a.addEventListener('error',fail,{once:true});setTimeout(()=>fail(Error('audio timeout')),15000);});
        },oldPath);
        const sample=Object.keys(clips).find(k=>k.startsWith('standard:')&&index[clips[k]][1]>0);
        assert(sample);
        await page.evaluate(text=>{
          if(window.speechSynthesis)window.speechSynthesis.speak=()=>{throw Error('Network/native speech disabled in QA');};
          document.querySelector('button').onclick=()=>window.JCGermanAudio.play(text,{ended(){document.title='ended'},failed(){document.title='failed'}});
        },sample.slice('standard:'.length));
        await page.locator('button').click();
        await page.waitForFunction(()=>['ended','failed'].includes(document.title),{},{timeout:20000});
        assert.equal(await page.title(),'ended');
        console.log('Native',name,nativeFilms,'of',videos.length,'films, legacy + packed audio PASS');
        await page.close();
      }finally{await browser.close();}
    }
  }finally{if(proc.pid)try{process.kill(-proc.pid,'SIGTERM')}catch(e){if(e.code!=='ESRCH')throw e;}}
}
