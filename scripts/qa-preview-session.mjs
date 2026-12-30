// Isolated preview test only. Never uses a real login, public endpoint or analytics.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,readdir} from 'node:fs/promises';
import {extname} from 'node:path';
import {chromium,webkit} from '@playwright/test';
const read=p=>readFile('_preview/'+p);
const files=new Set(await readdir('_preview',{recursive:true}));
const meta=Object.fromEntries((await read('_headers')).toString().trim().split('\n').slice(1).map(l=>{
 const i=l.indexOf(':');return [l.slice(0,i).trim().toLowerCase(),l.slice(i+1).trim()];
}));
assert.equal(meta['cache-control'],'no-store');
const manifest='assets/data/advertising.json';
const cfg=JSON.parse(await read(manifest)).config;
assert.equal(cfg.approval,null);
assert.deepEqual(cfg.campaigns,[]);
assert.equal(cfg.house.enabled,true);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const session='preview_fixture=local';
const shared=[manifest,'assets/js/advertising.mjs','assets/js/advertising-policy.mjs','assets/css/advertising.css'];
const seen=new Set(), rejected=new Set();
let expire=false;
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
  if(req.method!=='GET'||path.includes('..'))return res.writeHead(400).end();
  if(req.headers.cookie!==session||(expire&&path===manifest)){
    rejected.add(path);
    return res.writeHead(302,{Location:'/login','Cache-Control':'no-store'}).end();
  }
  const file=path.endsWith('/')?path+'index.html':path;
  if(!files.has(file))return res.writeHead(404).end();
  const data=await read(file);
  seen.add(path);
  res.writeHead(200,{...meta,'content-type':mime[extname(file)]||'application/octet-stream'}).end(data);
 }catch{res.writeHead(500).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{
 for(const type of [chromium,webkit]){
  const browser=await type.launch();
  try{
   for(const width of [1440,768,360]){
    const touch=width<1000;
    const context=await browser.newContext({viewport:{width,height:900},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort());
    await context.addCookies([{url:origin,name:'preview_fixture',value:'local',httpOnly:true,sameSite:'Lax'}]);
    const page=await context.newPage();
    page.setDefaultTimeout(11000);
    async function check(){
     await page.locator('#jc-preview-marker').waitFor();
     assert.match(await page.locator('meta[name=robots]').first().getAttribute('content'),/noindex,nofollow,noarchive/);
     assert(await page.evaluate(()=>!window.gtag&&!window.JCONNECT_GA_LOADED&&document.documentElement.scrollWidth<=innerWidth+1&&document.cookie===''));
     assert.equal(await page.locator('video,meta[name=jc-csrf]').count(),0);
    }
    for(const lang of ['ja','en']){
     const base='germany/'+lang+'/';
     for(const path of ['living/?category='+encodeURIComponent('家族・子育て'),'living/nrw-family-day-trips/']){
      seen.clear();rejected.clear();
      const url=origin+'/'+base+path;
      const response=await page.goto(url);
      assert.equal(response.status(),200);
      const link=page.locator('.jc-ad--house .jc-ad__link');
      await link.waitFor();await check();
      const box=await link.boundingBox();
      assert(box&&box.x>=-1&&box.x+box.width<=width+1&&box.height>0);
      assert.equal(await link.getAttribute('href'),'/'+base+'advertising/');
      for(const file of shared)assert(seen.has(file),file);
      assert.equal(rejected.size,0);
      if(touch)await link.tap();else await link.click();
      await page.waitForURL(origin+'/'+base+'advertising/');
      await check();
      assert.equal(await page.locator('.ad-plan').count(),3);
      assert.equal(await page.locator('.ad-inquiry').getAttribute('href'),'/'+base+'contact/');
      assert(seen.has(base+'advertising/'));
      console.log('Protected fixture passed',type.name(),lang,width,path.split('?')[0]);
     }
     expire=true;rejected.clear();
     await page.goto(origin+'/'+base+'living/nrw-family-day-trips/');
     await check();
     assert(rejected.has(manifest));
     assert.equal(await page.locator('.jc-ad').count(),0);
     assert(!seen.has('login'));
     console.log('Session loss fixture passed',type.name(),lang,width);
     expire=false;
    }
    await context.close();
   }
  }finally{await browser.close()}
 }
}finally{server.closeAllConnections();server.close()}
