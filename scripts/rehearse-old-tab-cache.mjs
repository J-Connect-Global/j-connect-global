// QA ONLY: no deploy, no remote access, no real audio/personal data.
// Uses actual old and proposed handlers from this fixed #1078 snapshot, and
// current service workers, in an isolated localhost synthetic MP3 fixture.
import http from 'node:http';
import fs from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { chromium, webkit } from '@playwright/test';

const temp=await fs.mkdtemp(join(tmpdir(),'jconnect-old-tab-qa-'));
const read=p=>fs.readFile(p,'utf8');
const clipPath=join(temp,'silent.mp3');
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','anullsrc=r=44100:cl=mono','-t','0.65','-codec:a','libmp3lame','-b:a','64k',clipPath]);
const clip=await fs.readFile(clipPath);
const pack=Buffer.concat([clip,clip,clip]);
const ids=['abcdef0123456789abcdef0123456789','0123456789abcdef0123456789abcdef'];
const packName='synthetic-rehearsal.bin';
const base='/assets/audio/de/';
const routes=ids.map(id=>base+id+'.mp3');
const packRoute=base+packName;
const packIndex=Object.fromEntries(ids.map((id,i)=>[id,[packName,clip.length*i,clip.length]]));
const legacyIndex=Object.fromEntries(ids.map(id=>[id,[...packIndex[id],pack.length]]));
const films=new Set();
const rawRehearsal=await read('scripts/rehearse-pages-free.mjs');
function extract(start,end) {
  const pos=rawRehearsal.indexOf(start), finish=rawRehearsal.indexOf(end,pos);
  assert(pos>=0&&finish>pos,[start,end]);
  return rawRehearsal.slice(pos,finish);
}
const localMedia=new Function('legacyIndex','films',extract('async function localMedia(','async function checkWebKit(')+'; return localMedia;')(legacyIndex,films);
const packedClip=extract('async function packedClip(','let player=');
const oldPlayer=await read('assets/js/german-audio.js');
let newPlayer=oldPlayer;
function patch(from,to){assert.equal(newPlayer.split(from).length,2);newPlayer=newPlayer.replace(from,()=>to);}
patch('  let active;', '  const packIndex='+JSON.stringify(packIndex)+';\n  '+packedClip+'\n  let active;');
patch("'/assets/audio/de/' + file + '.mp3'", 'await packedClip(file,session.controller.signal)');
patch('      callback(event);','      session.controller.abort();\n      callback(event);');
patch('          recovered = true;','          recovered = true;\n          session.controller.abort();');
let mode='old', packRange=false, logs=[];
const appWorker=await read('germany/app-worker.js');
const myWorker=await read('germany/ja/my/offline.js');
const myEn=await read('germany/en/my/offline.js');
const assets={async fetch(req){
 const path=new URL(req.url).pathname;
 if(path===packRoute)return new Response(pack,{headers:{'Content-Type':'application/octet-stream'}});
 return new Response(null,{status:404});
}};
function answer(data,type='text/plain',code=200,extra={}){return new Response(data,{status:code,headers:{'Content-Type':type, ...extra}});}
function oldMedia(data,req){
 const size=data.length;
 const headers=new Headers({'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(size),'Cache-Control':'no-store'});
 if(req.method==='HEAD')return new Response(null,{headers});
 const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range')||'');
 if(!m||(!m[1]&&!m[2]))return new Response(data,{headers});
 const a=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const b=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
 if(a>b)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 headers.set('Content-Range','bytes '+a+'-'+b+'/'+size);
 headers.set('Content-Length',String(b-a+1));
 return new Response(data.subarray(a,b+1),{status:206,headers});
}
function document(){
 const version=mode==='old'?'v=20261203-roleplay':'pack=synthetic-fixture-v2';
 return '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>ready</title><button id="a">Play A</button><button id="b">Play B</button><script src="/assets/audio/de/catalog.js?v=20261203-roleplay"></script><script src="/assets/js/german-audio.js?'+version+'"></script><script>Object.defineProperty(window,"speechSynthesis",{value:undefined});window.ready=navigator.serviceWorker.register("/germany/app-worker.js",{scope:"/germany/"}).then(()=>navigator.serviceWorker.ready);for(const button of document.querySelectorAll("button"))button.onclick=()=>{document.title="playing";window.JCGermanAudio.play("synthetic-"+button.id,{ended(){document.title="ended"},failed(){document.title="failed"}});}</script>';
}
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://127.0.0.1');
 const path=url.pathname;
 const request=new Request('http://127.0.0.1'+req.url,{method:req.method,headers:new Headers(req.headers)});
 let r;
 if(path==='/germany/app-worker.js')r=answer(appWorker,'application/javascript',200,{'Cache-Control':'no-store'});
 else if(path==='/germany/ja/my/offline.js')r=answer(myWorker,'application/javascript',200,{'Cache-Control':'no-store'});
 else if(path==='/germany/en/my/offline.js')r=answer(myEn,'application/javascript',200,{'Cache-Control':'no-store'});
 else if(/^\/germany\/(ja|en)\/my\/$/.test(path))r=answer('<!doctype html><title>My</title><script>window.ready=navigator.serviceWorker.register("offline.js").then(()=>navigator.serviceWorker.ready)</script>','text/html',200,{'Cache-Control':'no-store'});
 else if(/^\/germany\/(ja|en)\/$/.test(path))r=answer(document(),'text/html',200,{'Cache-Control':'no-store'});
 else if(path===base+'catalog.js')r=answer('window.JCGermanClips='+JSON.stringify({'standard:synthetic-a':ids[0],'standard:synthetic-b':ids[1]})+';','application/javascript',200,{'Cache-Control':'max-age=31536000'});
 else if(path==='/assets/js/german-audio.js')r=answer(mode==='old'?oldPlayer:newPlayer,'application/javascript',200,{'Cache-Control':'max-age=31536000'});
 else if(path.endsWith('.mp3')){
    if(mode==='old')r=routes.includes(path)?oldMedia(clip,request):new Response(null,{status:404});
    else r=await localMedia(request,{ASSETS:assets});
 }else if(path===packRoute){
   const range=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range||'');
   if(packRange&&range){
     const a=Number(range[1]), b=Number(range[2]);
     r=answer(pack.subarray(a,b+1),'application/octet-stream',206,{'Content-Range':'bytes '+a+'-'+b+'/'+pack.length,'Cache-Control':'no-store'});
   }else r=answer(pack,'application/octet-stream',200,{'Cache-Control':'no-store'});
 }else if(path.startsWith('/assets/'))r=answer(path.endsWith('.json')?'{}':'','application/octet-stream',200,{'Cache-Control':'no-store'});
 else r=new Response(null,{status:404});
 logs.push({path,search:url.search,mode,range:req.headers.range,status:r.status});
 res.writeHead(r.status,Object.fromEntries(r.headers));
 const data=await r.arrayBuffer();
 res.end(req.method==='HEAD'?'':Buffer.from(data));
 }catch(e){console.error(e);res.writeHead(500);res.end('qa error');}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const origin='http://127.0.0.1:'+server.address().port;
const mediaLog=(start,path)=>logs.slice(start).filter(x=>x.path===path);
async function play(page,id,engine,lang,stage) {
 await page.locator('#'+id).click();
 await page.waitForFunction(()=>['ended','failed'].includes(document.title),{},{timeout:12000});
 assert.equal(await page.title(),'ended',engine+' '+lang+' '+stage);
}
async function homeControlled(page){
 await page.evaluate(()=>window.ready.then(()=>true));
 await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/germany/app-worker.js'),{},{timeout:12000});
}
try{
 let count=0;
 for(const [engine,browserType] of [['Chromium',chromium],['Linux WebKit',webkit]]){
  const browser=await browserType.launch();
  try{
   for(const [lang,width] of [['ja',1440],['en',360]]){
    mode='old';packRange=false;logs=[];
    const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<1000,isMobile:width<1000,serviceWorkers:'allow'});
    try{
     const old=await context.newPage();
     await old.goto(origin+'/germany/'+lang+'/');
     await homeControlled(old);
     assert(await old.evaluate(()=>window.JCGermanAudio.hasClips));
     let start=logs.length;
     await play(old,'a',engine,lang,'before');
     assert(mediaLog(start,routes[0]).some(x=>x.mode==='old'&&[200,206].includes(x.status)));
     mode='new';
     start=logs.length;
     // Keep the old JS and old catalogue in the original document, play a
     // recording not requested before the switch to force the legacy URL.
     await play(old,'b',engine,lang,'old-tab after same-origin transition');
     assert(mediaLog(start,routes[1]).some(x=>x.mode==='new'&&[200,206].includes(x.status)));
     const fresh=await context.newPage();
     await fresh.goto(origin+'/germany/'+lang+'/');
     await homeControlled(fresh);
     assert(await fresh.evaluate(()=>Array.from(document.scripts).some(s=>s.src.includes('?pack=synthetic-fixture-v2'))));
     start=logs.length;
     await play(fresh,'a',engine,lang,'pack whole 200');
     assert(mediaLog(start,packRoute).some(x=>x.status===200));
     packRange=true;start=logs.length;
     await play(fresh,'b',engine,lang,'pack range 206');
     assert(mediaLog(start,packRoute).some(x=>x.status===206));
     // Probe the narrower My worker (not mock): await its actual activation,
     // reload to acquire that scope, then inspect actual Cache Storage keys.
     const my=await context.newPage();
     await my.goto(origin+'/germany/'+lang+'/my/');
     await my.evaluate(()=>window.ready.then(()=>true));
     await my.waitForFunction(()=>navigator.serviceWorker.getRegistration(location.pathname).then(x=>x?.active?.scriptURL.endsWith('/my/offline.js')),{},{timeout:12000});
     await my.reload();
     await my.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/my/offline.js'),{},{timeout:12000});
     const cachesInfo=await my.evaluate(async()=>{let result={};for(const k of await caches.keys())result[k]=(await (await caches.open(k)).keys()).map(x=>new URL(x.url).pathname);return result;});
     assert(Object.keys(cachesInfo).some(x=>x.startsWith('jcr-my-shell-'+lang+'-')));
     assert(!Object.values(cachesInfo).flat().some(f=>f.startsWith('/assets/audio/de/')||f.endsWith('german-audio.js')));
     const legacy=await my.evaluate(async path=>{const r=await fetch(path,{cache:'no-store'});return {status:r.status,size:(await r.arrayBuffer()).byteLength}},routes[1]);
     assert.deepEqual(legacy,{status:200,size:clip.length});
     console.log(engine,lang,width,'real browser: old-tab legacy MP3, new packed 200 and 206, My service worker and cache exclusion PASS');
     count++;
    } finally {await context.close();}
   }
  }finally{await browser.close();}
 }
 assert.equal(count,4);
 console.log('QA pass 4/4 browser/language/width scenarios. Synthetic audio, localhost only. Not a real Cloudflare deployment or iOS/macOS Safari.');
} finally {
 await new Promise(resolve=>server.close(resolve));
 await fs.rm(temp,{recursive:true,force:true});
}
