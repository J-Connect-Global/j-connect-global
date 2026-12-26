// Offline rehearsal only. Never edit the checked-out site, _site, or the audio store.
import { readFile, readdir, stat, mkdtemp, writeFile, cp, unlink } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';


const root = await mkdtemp(join(tmpdir(), 'jc-pages-rehearsal-'));
const site = join(root, 'candidate');
const mib = 1024 * 1024;
const hash = data => createHash('sha256').update(data).digest('hex');
const read = file => readFile(join(site, file), 'utf8');
const format = path => path.replaceAll('\\', '/');
async function inventory(dir) {
  const paths = [];
  for (const name of await readdir(dir, {recursive:true, withFileTypes:true})) {
    const file = join(name.parentPath, name.name);
    assert(!name.isSymbolicLink(), 'Unexpected symbolic link');
    if (!name.isFile()) continue;
    const path = format(relative(dir, file));
    assert(!/(^|\/)(?:private-records.*|advertising-admin.*|\.env.*|.*\.pem|_worker\.js|_routes\.json)$/i.test(path), path);
    paths.push(path);
  }
  return paths.sort();
}
const before = await inventory('_site');
assert(before.includes('404.html') && before.includes('sitemap.xml') && before.includes('robots.txt'));
assert.equal((await readFile('_site/CNAME','utf8')).trim(),'j-connect-global.com');
await cp('_site',site,{recursive:true});
await unlink(join(site,'CNAME')); // GitHub Pages marker, no DNS action.
const base = 'assets/audio/de/';
const ids = before.filter(p=>p.endsWith('.mp3')).map(p=>{
  assert.match(p,/^assets\/audio\/de\/[a-f0-9]{32}\.mp3$/);
  return p.slice(base.length,-4);
});
const catalog = await read(base+'catalog.js');
const clips = JSON.parse(catalog.match(/^window\.JCGermanClips = (.*);$/m)[1]);
assert(ids.length > 0);
assert.deepEqual([...new Set(Object.values(clips))].sort(), ids);
const groups = new Map();
for (const id of ids) {
  const key = id.slice(0,2);
  if (!groups.has(key)) groups.set(key,[]);
  groups.get(key).push(id);
}
const index = {};
let packs=0, biggest=0;
async function save(batch) {
  const data = Buffer.concat(batch.map(item=>item.data));
  const pack = hash(data).slice(0,32)+'.bin';
  await writeFile(join(site,base,pack), data, {flag:'wx'});
  const check = await readFile(join(site,base,pack));
  let i=0;
  for (const item of batch) {
    // Every slice must be exactly the original clip before removing the temporary copy.
    assert(check.subarray(i,i+item.data.length).equals(item.data));
    index[item.id] = [pack, i, item.data.length];
    i+=item.data.length;
    await unlink(join(site,base,item.id+'.mp3'));
  }
  assert.equal(check.length,i);
  biggest=Math.max(biggest,i);
  packs++;
}
for (const group of groups.values()) {
  let batch=[], size=0;
  for (const id of group) {
    const data = await readFile(join(site,base,id+'.mp3'));
    assert(data.length>0 && data.length<=mib);
    if (size+data.length>mib) {
      await save(batch);
      batch=[]; size=0;
    }
    batch.push({id,data});
    size+=data.length;
  }
  if (batch.length) await save(batch);
}
assert.equal(Object.keys(index).length, ids.length);
await writeFile(join(site,base,'catalog.js'), catalog+'\nwindow.JCPackIndex='+JSON.stringify(index)+';\n');

// Only replace the temporary player. Keep cancellation, speed, and native speech fallback.
async function packedClip(id,signal) {
  const [name,start,length] = window.JCPackIndex[id];
  const end=start+length-1;
  const response=await fetch('/assets/audio/de/'+name,{headers:{Range:'bytes='+start+'-'+end},signal});
  if (response.status!==206 && response.status!==200) throw Error('Clip unavailable');
  if (response.status===206 && !response.headers.get('Content-Range')?.startsWith('bytes '+start+'-'+end+'/')) throw Error('Invalid byte range');
  const bytes=await response.arrayBuffer();
  const part=response.status===206?bytes:bytes.slice(start,end+1);
  if (part.byteLength!==length || signal.aborted) throw Error('Incomplete clip');
  const url=URL.createObjectURL(new Blob([part],{type:'audio/mpeg'}));
  signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true});
  return url;
}
let player=await read('assets/js/german-audio.js');
function patch(from,to) {
  assert.equal(player.split(from).length,2,'Unexpected player revision: '+from);
  player=player.replace(from,()=>to);
}
patch("  let active;", "  "+packedClip.toString()+"\n  let active;");
patch("'/assets/audio/de/' + file + '.mp3'", "await packedClip(file,session.controller.signal)");
patch("      callback(event);", "      session.controller.abort();\n      callback(event);");
patch("          recovered = true;", "          recovered = true;\n          session.controller.abort();");
await writeFile(join(site,'assets/js/german-audio.js'),player);
const after=await inventory(site);
assert(after.length<=20000);
assert(!after.some(p=>p.endsWith('.mp3')));
assert.equal(after.length,before.length-ids.length-1+packs);
let max=0,total=0;
const videos=[];
for (const path of after) {
  const bytes=(await stat(join(site,path))).size;
  max=Math.max(max,bytes);
  total+=bytes;
  assert(bytes<=25*mib, path+' exceeds 25 MiB');
  if (path.endsWith('.mp4')) videos.push({path,bytes});
  if (/\.html$|^(robots\.txt|sitemap\.xml|deployment-manifest\.json|assets\/data\/advertising\.json)$/.test(path)) {
    assert.equal(hash(await readFile(join(site,path))),hash(await readFile(join('_site',path))),path);
  }
}
assert.equal(JSON.parse(await read('assets/data/advertising.json')).config.campaigns.length,0);
console.log(JSON.stringify({before:before.length,after:after.length,clips:ids.length,packs,biggest,max,total,videos,html:after.filter(p=>p.endsWith('.html')).length,allClipSlicesIdentical:true}));
execFileSync(process.execPath,['scripts/validate-production-seo.mjs','--site-dir',site],{stdio:'inherit'});

// Fulfill locally from the candidate. No production, analytics, email, or TTS calls.
const browser = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const origin='https://j-connect-global.com';
const files=new Set(after);
let useRange=true, ranged=0, full=0;
try {
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if (url.origin!==origin || route.request().method()!=='GET') return route.abort();
    if (url.pathname==='/test-clip') return route.fulfill({contentType:'text/html',body:'<!doctype html><script src="/assets/audio/de/catalog.js"></script><script src="/assets/js/german-audio.js"></script>'});
    const path=decodeURIComponent(url.pathname).slice(1)+(url.pathname.endsWith('/')?'index.html':'');
    if (!files.has(path)) return route.fulfill({status:404,body:''});
    if (path.endsWith('.bin')) {
      const buf=await readFile(join(site,path));
      const match=/^bytes=(\d+)-(\d+)$/.exec(route.request().headers().range);
      if (!match) return route.abort();
      const [,a,b]=match.map(Number);
      if (useRange) {
        ++ranged;
        return route.fulfill({status:206,headers:{'Content-Range':'bytes '+a+'-'+b+'/'+buf.length},body:buf.subarray(a,b+1)});
      }
      ++full;
      return route.fulfill({body:buf});
    }
    return route.fulfill({path:join(site,path)});
  });
  await page.goto(origin+'/test-clip');
  const short=Object.keys(clips).filter(k=>k.startsWith('standard:')&&index[clips[k]][1]>0).sort((a,b)=>a.length-b.length);
  assert(short.length>=2);
  for(const [i,key] of short.slice(0,2).entries()) {
    useRange=i===0;
    const ok=await page.evaluate(text=>new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),15000);
      // Do not count fallback speech as playback.
      Object.defineProperty(window,'speechSynthesis',{value:undefined});
      window.JCGermanAudio.play(text,{ended(){clearTimeout(timer);resolve(true)},failed(){clearTimeout(timer);resolve(false)}});
    }),key.slice('standard:'.length));
    assert(ok,'Sample clip did not play');
  }
  assert(ranged>0 && full>0);
  console.log('Packed audio playback succeeded for HTTP 206 and 200.');
  for(const width of [1440,768,360]) {
    await page.setViewportSize({width,height:900});
    for(const lang of ['ja','en']) {
      const url=origin+'/germany/'+lang+'/';
      for(const path of ['living/?category=家族・子育て','living/nrw-family-day-trips/']) {
        await page.goto(url+path,{waitUntil:'domcontentloaded'});
        const slot=page.locator('.jc-ad--house .jc-ad__link');
        await slot.waitFor({timeout:10000});
        assert.equal(await slot.getAttribute('href'),'/germany/'+lang+'/advertising/');
        const bounds=await slot.boundingBox();
        assert(bounds && bounds.x>=-1 && bounds.x+bounds.width<=width+1 && bounds.height>0);
      }
      await page.goto(url+'advertising/',{waitUntil:'domcontentloaded'});
      assert.equal(await page.locator('.ad-plan').count(),3);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      console.log('Candidate recruitment, article and guide passed',lang,width);
    }
  }
} finally {
  await browser.close();
}
console.log('Rehearsal complete. No upload. Video terms, edge behavior and domain cutover remain separate checks.');
