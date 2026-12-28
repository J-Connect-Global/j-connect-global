// Offline rehearsal only. Never edit the checked-out site, _site, or the audio store.
import { readFile, readdir, stat, mkdtemp, writeFile, cp, unlink } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parse } from 'parse5';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from '@playwright/test';
import { familySlugs, routeSlot, resolveAd, validateConfig } from '../assets/js/advertising-policy.mjs';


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
    assert(!/(^|\/)tools\/advertising\/|(^|\/)\.jconnect-advertising\/|(^|\/)metrics\.mjs$/i.test(path), path);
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
// Wrangler may ignore Range. Limit a whole-pack response on a cache miss
// to 64 KiB, except for a single recording that is itself larger.
const packLimit = 64 * 1024;
const groups = new Map();
for (const id of ids) {
  const key = id.slice(0,2);
  if (!groups.has(key)) groups.set(key,[]);
  groups.get(key).push(id);
}
const audioStats={id3Headers:0,id3HeaderAndBodyBytes:0,duplicateFiles:0,duplicateBytes:0};
const audioHashes=new Set();
const index = {};
let packs=0, biggest=0, maxOverfetch=0, largestSharedPack=0, standalone=0;
async function save(batch) {
  const data = Buffer.concat(batch.map(item=>item.data));
  if (batch.length===1) standalone++;
  else {
    assert(data.length<=packLimit);
    largestSharedPack=Math.max(largestSharedPack,data.length);
  }
  const pack = hash(data).slice(0,32)+'.bin';
  await writeFile(join(site,base,pack), data, {flag:'wx'});
  const check = await readFile(join(site,base,pack));
  let i=0;
  for (const item of batch) {
    // Every slice must be exactly the original clip before removing the temporary copy.
    assert(check.subarray(i,i+item.data.length).equals(item.data));
    maxOverfetch=Math.max(maxOverfetch,check.length-item.data.length);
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
    const digest=hash(data);
    if(audioHashes.has(digest)) {
      audioStats.duplicateFiles++;
      audioStats.duplicateBytes+=data.length;
    }
    audioHashes.add(digest);
    if(data.length>=10 && data.toString('latin1',0,3)==='ID3' && data.subarray(6,10).every(n=>n<128)) {
      const bytes=10+data.subarray(6,10).reduce((size,n)=>size*128+n,0);
      if(bytes<=data.length) {
        audioStats.id3Headers++;
        audioStats.id3HeaderAndBodyBytes+=bytes;
      }
    }
    if (batch.length && size+data.length>packLimit) {
      await save(batch);
      batch=[]; size=0;
    }
    batch.push({id,data});
    size+=data.length;
  }
  if (batch.length) await save(batch);
}
assert.equal(Object.keys(index).length, ids.length);
assert(maxOverfetch<packLimit);

// Only replace the temporary player. Keep cancellation, speed, and native speech fallback.
async function packedClip(id,signal) {
  const [name,start,length] = packIndex[id];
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
// The existing catalogue must work even when cached before packing.
patch("  let active;", "  const packIndex="+JSON.stringify(index)+";\n  "+packedClip.toString()+"\n  let active;");
patch("'/assets/audio/de/' + file + '.mp3'", "await packedClip(file,session.controller.signal)");
patch("      callback(event);", "      session.controller.abort();\n      callback(event);");
patch("          recovered = true;", "          recovered = true;\n          session.controller.abort();");
await writeFile(join(site,'assets/js/german-audio.js'),player);
// Give fresh HTML a new player URL. An already open legacy tab and direct .mp3
// requests still need a separate transition plan before any production switch.
const playerPath='assets/js/german-audio.js';
const playerUrl='/'+playerPath+'?pack='+hash(player).slice(0,20);
function versionPlayer(html) {
  return html.replace(/(<script\b[^>]*?\ssrc=["'])\/assets\/js\/german-audio\.js(?:\?[^"']*)?(?=["'])/gi,
    (_,prefix)=>prefix+playerUrl);
}
assert.equal(await read(base+'catalog.js'),catalog);
const updatedPlayers={ja:0,en:0,other:0};
for (const path of before.filter(name=>name.endsWith('.html'))) {
  const html=await read(path);
  const updated=versionPlayer(html);
  if(updated===html) continue;
  assert.equal(versionPlayer(updated),updated);
  await writeFile(join(site,path),updated);
  updatedPlayers[path.match(/^germany\/(ja|en)\//)?.[1]||'other']++;
}
assert(updatedPlayers.ja>0 && updatedPlayers.en>0);
console.log('Versioned packed player pages; original catalogue retained',updatedPlayers);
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
    const source=await readFile(join('_site',path));
    const expected=path.endsWith('.html')?versionPlayer(source.toString('utf8')):source;
    assert.equal(hash(await readFile(join(site,path))),hash(expected),path);
  }
}
// Measure extracted files, not a zip/tar upload. This build uses existing clips only.
// Read-only media inventory. Identical bytes do not imply interchangeable URLs.
const imageSizes=new Map();
const imageKinds=new Map();
const footprint={audio:0,images:0,videos:0,other:0};
for (const path of before) {
  const size=(await stat(join('_site',path))).size;
  if (path.endsWith('.mp3')) footprint.audio+=size;
  else if (/\.(png|jpe?g|gif|webp|avif|svg|ico)$/i.test(path)) {
    footprint.images+=size;
    const ext=path.split('.').at(-1).toLowerCase();
    const kind=imageKinds.get(ext) || {files:0,bytes:0};
    kind.files++;
    kind.bytes+=size;
    imageKinds.set(ext,kind);
    const key=ext+':'+size;
    if(!imageSizes.has(key)) imageSizes.set(key,[]);
    imageSizes.get(key).push(path);
  }
  else if (path.endsWith('.mp4')) footprint.videos+=size;
  else footprint.other+=size;
}
const currentBytes=Object.values(footprint).reduce((a,b)=>a+b,0);
const duplicates=[];
for(const paths of imageSizes.values()) {
  if(paths.length<2) continue;
  const matching=new Map();
  for(const path of paths) {
    const bytes=await readFile(join('_site',path));
    const key=hash(bytes);
    const entry=matching.get(key);
    if(!entry) matching.set(key,{first:path,count:1,bytes:bytes.length});
    else {
      assert(bytes.equals(await readFile(join('_site',entry.first))));
      entry.count++;
    }
  }
  for(const {count,bytes} of matching.values()) {
    if(count>1) duplicates.push({extra:count-1,bytes:(count-1)*bytes});
  }
}
assert.equal([...imageKinds.values()].reduce((sum,k)=>sum+k.bytes,0),footprint.images);
console.log('Image inventory (no URL changes)',JSON.stringify({
  formats:Object.fromEntries(imageKinds),duplicateGroups:duplicates.length,
  extraCopies:duplicates.reduce((n,g)=>n+g.extra,0),
  repeatedBytes:duplicates.reduce((n,g)=>n+g.bytes,0)
}));
// Measure only. Never replace a source, packed file, preview or deployment asset.
// Compare decoded pixels, including dimensions, before counting any savings.
const jpegStats={files:0,smaller:0,bytesSaved:0,skipped:0};
for (const path of before.filter(p=>/^assets\/(?:img|images)\/.*\.jpe?g$/i.test(p))) {
  const original=await readFile(join('_site',path));
  jpegStats.files++;
  const run=(cmd,args,input)=>execFileSync(cmd,args,{input,maxBuffer:64*mib,timeout:15000,stdio:['pipe','pipe','pipe']});
  try {
    const variants=[[],['-progressive']].map(flags=>run('jpegtran',['-copy','all','-optimize',...flags],original));
    const optimized=variants.sort((a,b)=>a.length-b.length)[0];
    if(optimized.length>=original.length) continue;
    if(!run('djpeg',['-pnm'],optimized).equals(run('djpeg',['-pnm'],original))) {
      jpegStats.skipped++;
      continue;
    }
    jpegStats.smaller++;
    jpegStats.bytesSaved+=original.length-optimized.length;
  } catch {
    // A nonstandard JPEG must not inflate the estimate or block other checks.
    jpegStats.skipped++;
  }
}
console.log('JPEG entropy trial (in memory, no writes)',JSON.stringify(jpegStats));
console.log('Audio inventory (no changes)',JSON.stringify(audioStats));

// Count filename tokens in staged text, including relative URLs. Dynamic names
// and inbound links may still be in use; never remove a file based on this scan.
const mentions=new Set();
for(const path of before.filter(p=>/\.(?:html|css|m?js|json|xml|md|txt|svg|webmanifest)$/i.test(p))){
  const content=await readFile(join('_site',path),'utf8');
  for(const match of content.matchAll(/[a-z0-9._-]+\.(?:webp|jpe?g|png|avif|gif)\b/gi)) mentions.add(match[0].toLowerCase());
}
const unmatched=[];
for(const path of before.filter(p=>/^assets\/(?:img|images)\/.*\.(?:webp|jpe?g|png|avif|gif)$/i.test(p))){
  const name=path.split('/').at(-1);
  if(!/^[a-z0-9._-]+$/i.test(name) || mentions.has(name.toLowerCase())) continue;
  unmatched.push({path,bytes:(await stat(join('_site',path))).size});
}
console.log('Review only: no literal filename in staged text',JSON.stringify({
  files:unmatched.length,bytes:unmatched.reduce((n,f)=>n+f.bytes,0),
  largest:unmatched.sort((a,b)=>b.bytes-a.bytes).slice(0,12)
}));
// Check that the existing local video artwork can serve as a fallback.
// This is an estimate only. No HTML, image or video is removed or rewritten.
const fileSet=new Set(before);
const usedMovies=new Set();
const usedPosters=new Set();
const posterPages={ja:0,en:0,other:0};
let videoElements=0;
for(const path of before.filter(p=>p.endsWith('.html'))){
  const html=await readFile(join('_site',path),'utf8');
  if(!/<video\b/i.test(html)) continue;
  const lang=path.match(/^germany\/(ja|en)\//)?.[1] || 'other';
  const stack=[parse(html)];
  let found=false;
  while(stack.length){
    const node=stack.pop();
    if(node.childNodes) stack.push(...node.childNodes);
    if(node.tagName!=='video') continue;
    const attr=(el,name)=>el?.attrs?.find(a=>a.name===name)?.value;
    const src=attr(node,'src') || attr(node.childNodes.find(c=>c.tagName==='source'),'src');
    const poster=attr(node,'poster');
    assert(src?.startsWith('/assets/video/') && fileSet.has(src.slice(1)),'Missing video in '+path);
    assert(poster?.startsWith('/assets/img/') && fileSet.has(poster.slice(1)),'Missing poster in '+path);
    usedMovies.add(src.slice(1));
    usedPosters.add(poster);
    videoElements++;
    found=true;
  }
  if(found) posterPages[lang]++;
}
assert.deepEqual(usedMovies,new Set(videos.map(v=>v.path)),'Review unreferenced video assets');
console.log('Poster coverage (estimate only)',JSON.stringify({
  posterPages,videoElements,movies:usedMovies.size,posters:usedPosters.size,
  sourceBytesExcludingMP4:currentBytes-footprint.videos,
  candidateBytesExcludingMP4:total-footprint.videos
}));
const audioPlan=execFileSync('python3',['scripts/german-audio.py','plan','--store','.cached-audio'],{encoding:'utf8'});
const plan=JSON.parse(audioPlan.trim().split('\n').at(-1));
assert(Number.isSafeInteger(plan.missing) && plan.missing>=0);
assert.equal(plan.clips-plan.missing,ids.length,'Changed audio inventory');
const packedAudioBytes=Object.values(index).reduce((sum,entry)=>sum+entry[2],0);
assert.equal(packedAudioBytes,footprint.audio);
// Scenarios only: future voice lengths, metadata and editorial changes are unknown.
const sourceLimit=1_000_000_000;
const modeledNewBytes=Math.ceil(footprint.audio*plan.missing/ids.length);
const projectedPacks=Math.ceil(packs*plan.clips/ids.length);
const capacity={
  currentBytes,footprint,headroomAgainstDecimalGB:sourceLimit-currentBytes,
  missingClips:plan.missing,meanClipBytes:Math.round(footprint.audio/ids.length),
  candidateBytes:total,candidateFiles:after.length,remainingFiles:20000-after.length,
  sameMeanScenario:{additionalAudioBytes:modeledNewBytes,sourceBytesWithoutNewMetadata:currentBytes+modeledNewBytes,
    packedFiles:after.length-packs+projectedPacks},
  separateNewClipsScenario:{files:after.length+plan.missing}
};
console.log('Capacity scenarios (not forecasts)',JSON.stringify(capacity));
if (currentBytes>=0.95*sourceLimit) console.log('Recheck GitHub Pages size before increasing stored media.');
const adManifest=JSON.parse(await read('assets/data/advertising.json'));
const eligible=familySlugs(JSON.parse(await readFile('content/registry/living.json','utf8')));
assert.deepEqual(adManifest.familySlugs,eligible);
const adConfig=validateConfig(adManifest.config,eligible);
assert.deepEqual(adConfig.campaigns,[]);
assert.equal(adConfig.approval,null);
for(const lang of ['ja','en']) {
  const placements=[];
  for(const slug of eligible) {
    const path='/germany/'+lang+'/living/'+slug+'/';
    const html=await read(path.slice(1)+'index.html');
    assert(html.includes('article-opening-context') && html.includes('/assets/js/advertising.mjs'),path);
    const slot=resolveAd(adConfig,routeSlot(path,'',eligible));
    if(slot) placements.push([slug,slot.type]);
  }
  assert.deepEqual(placements,[['nrw-family-day-trips','house']]);
  console.log('Family article scope checked',lang,eligible.length,'articles; one trial');
}
console.log(JSON.stringify({before:before.length,after:after.length,clips:ids.length,packs,biggest,largestSharedPack,standalone,maxOverfetch,max,total,videos,html:after.filter(p=>p.endsWith('.html')).length,allClipSlicesIdentical:true}));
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
    if (url.pathname==='/test-clip') return route.fulfill({contentType:'text/html',body:'<!doctype html><script src="/assets/audio/de/catalog.js"></script><script src="'+playerUrl+'"></script>'});
    const path=decodeURIComponent(url.pathname).slice(1)+(url.pathname.endsWith('/')?'index.html':'');
    if(path===playerPath && url.pathname+url.search!==playerUrl) return route.abort();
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
  // Reload to remove the previous playback test's missing speech API. Simulate the
  // browser's callbacks only; never synthesize audio or contact a speech service.
  await page.reload();
  const priorRequests=ranged+full;
  const localSpeech=await page.evaluate(async()=>{
    const sample='Fehlender Testclip 954';
    const calls=[];
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text;}}});
    Object.defineProperty(window,'speechSynthesis',{value:{
      speak(u){calls.push([u.text,u.lang]);queueMicrotask(()=>u.onend());},cancel(){}
    }});
    const player=window.JCGermanAudio;
    if(player.hasClip(sample))throw Error('Use an unrecorded sample');
    const ok=await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),3000);
      player.play(sample,{ended(){clearTimeout(timer);resolve(true);},failed(){clearTimeout(timer);resolve(false);}});
    });
    return {ok,calls};
  });
  assert.deepEqual(localSpeech,{ok:true,calls:[['Fehlender Testclip 954','de-DE']]});
  assert.equal(ranged+full,priorRequests);
  console.log('Unrecorded text reached German speech fallback stub without an audio pack request.');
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
// Check the local Pages runtime separately from the mocked 200/206 player tests.
// This runs in an empty temporary working directory without a Cloudflare project.
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';


// Separate fallback experiment. This runs only after the full video candidate
// has passed. Only the disposable copy under tmpdir() is changed.
const artwork = new Map();
async function preparePosterVariant() {
  assert.equal(site,join(root,'candidate'));
  assert(!after.includes('_redirects'),'Review existing redirects before adding fallback rules');
  let pages=0, replacements=0;
  for (const file of after.filter(p=>p.endsWith('.html'))) {
    const html=await read(file);
    if(!/<video\b|\/assets\/video\//i.test(html)) continue;
    const lang=file.match(/^germany\/(ja|en)\//)?.[1];
    assert(lang,file);
    const en=lang==='en';
    const edits=[], movies=new Map(), links=[];
    const attr=(n,k)=>n?.attrs?.find(a=>a.name===k)?.value;
    const has=(n,k)=>attr(n,'class')?.split(/\s+/).includes(k);
    function edit(n,value) {
      const {startOffset,endOffset}=n.sourceCodeLocation;
      edits.push({startOffset,endOffset,value});
    }
    function visit(n) {
      if(n.tagName==='video') {
        const src=attr(n,'src') || attr(n.childNodes.find(t=>t.tagName==='source'),'src');
        const image=attr(n,'poster');
        assert(/^\/assets\/video\/[\w-]+\.mp4$/.test(src) && usedMovies.has(src.slice(1)),file);
        assert(/^\/assets\/img\/brand\/[\w-]+\.webp$/.test(image) && usedPosters.has(image),file);
        assert.equal(image.endsWith('-en.webp'),en,file);
        assert(!artwork.has(src)||artwork.get(src)===image,file);
        artwork.set(src,image);
        movies.set(src,image);
        const dialog=n.parentNode;
        if(dialog.tagName==='dialog' && has(dialog,'home-film-dialog')) {
          edit(dialog,'');
        } else {
          assert.equal(file,'germany/'+lang+'/about/index.html');
          edit(n,'<img data-static-art src="'+image+'" alt="" width="1280" height="720" style="display:block;width:min(100%,900px);height:auto;margin:auto">');
        }
        replacements++;
        return;
      }
      if(n.tagName==='a') links.push(n);
      if(attr(n,'id')==='brand-film-heading') edit(n,'<h2 id="brand-film-heading">'+(en?'About J-Connect':'J-Connectの紹介')+'</h2>');
      if(has(n,'about-film-credit')) edit(n,'<p class="about-film-credit">'+(en?'Still from the J-Connect film, created with AI assistance.':'AIを活用して制作したJ-Connectの映像からの静止画です。')+'</p>');
      for(const child of n.childNodes||[]) visit(child);
    }
    visit(parse(html,{sourceCodeLocationInfo:true}));
    for(const n of links) {
      const href=attr(n,'href');
      if(movies.has(href)) {
        const label=en?'Christmas artwork':'クリスマスのイラスト';
        edit(n,'<a class="jc-film-trigger" data-static-art href="'+movies.get(href)+'"><span>'+label+'</span></a>');
      } else if(has(n,'home-brand-film')) {
        edit(n,'<a class="home-brand-film" data-static-art href="/germany/'+lang+'/about/#brand-film"><span>'+(en?'About J-Connect':'J-Connectの紹介')+'</span></a>');
      }
    }
    let limit=html.length, output=html;
    for(const {startOffset,endOffset,value} of edits.sort((a,b)=>b.startOffset-a.startOffset)) {
      assert(endOffset<=limit,'Overlapping edits in '+file);
      output=output.slice(0,startOffset)+value+output.slice(endOffset);
      limit=startOffset;
    }
    assert(!/<video\b|\/assets\/video\/|data-video-dialog=|<dialog[^>]+home-film-dialog/i.test(output),file);
    assert.equal((output.match(/data-static-art/g)||[]).length,movies.size,file);
    await writeFile(join(site,file),output);
    pages++;
  }
  assert.equal(replacements,videoElements);
  assert.equal(pages,posterPages.ja+posterPages.en);
  assert.equal(artwork.size,videos.length);
  for(const v of videos) {
    assert(artwork.has('/'+v.path));
    await unlink(join(site,v.path));
    assert.equal((await stat(join('_site',v.path))).size,v.bytes);
  }
  const rules=[...artwork].map(([old,image])=>old+' '+image+' 302').join('\n')+'\n';
  await writeFile(join(site,'_redirects'),rules,{flag:'wx'});
  const staged=await inventory(site);
  assert.equal(staged.length,after.length-videos.length+1);
  assert(!staged.some(p=>/\.(mp4|webm|mov|m4v)$/i.test(p)));
  for(const path of ['sitemap.xml','robots.txt','assets/data/advertising.json','assets/js/advertising.mjs','assets/css/advertising.css']){
    assert((await readFile(join('_site',path))).equals(await readFile(join(site,path))),path);
  }
  let bytes=0;
  for(const path of staged)bytes+=(await stat(join(site,path))).size;
  console.log('Poster-only candidate',JSON.stringify({pages,replacements,filesIncludingRules:staged.length,bytes,redirects:artwork.size}));
  execFileSync(process.execPath,['scripts/validate-production-seo.mjs','--site-dir',site],{stdio:'inherit'});
}

async function checkPosters(local,get,identical) {
  for (const [old,image] of artwork) {
    const res=await get(old);
    assert.equal(res.status,302,old);
    assert.equal(new URL(res.headers.get('location'),local).href,local+image);
    await res.body?.cancel();
    await identical(image,image.slice(1),/^image\/webp/);
  }
  const browser=await chromium.launch();
  try {
    for(const width of [1440,768,360]) {
      const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<1000,serviceWorkers:'block'});
      const attempts=[];
      await page.addInitScript(()=>{localStorage.setItem('jconnect_cookie_consent','denied');localStorage.setItem('jconnect_analytics_optout','true');});
      await page.route('**/*',route=>{
        const req=route.request(), url=new URL(req.url());
        if(url.origin!==local || req.method()!=='GET')return route.abort();
        if(url.pathname.startsWith('/assets/video/'))attempts.push(url.pathname);
        if(['image','media'].includes(req.resourceType())&&!usedPosters.has(url.pathname))return route.abort();
        return route.continue();
      });
      for(const lang of ['ja','en']) {
        const base=local+'/germany/'+lang+'/';
        for(const path of ['', 'about/#brand-film','events/cologne-christmas-markets-2026-guide/']) {
          const res=await page.goto(base+path,{waitUntil:'load',timeout:30000});
          assert.equal(res.status(),200);
          assert.equal(await page.locator('video,[data-video-dialog],.home-film-dialog').count(),0);
          const items=page.locator('[data-static-art]');
          assert.equal(await items.count(),path===''?2:1,base+path);
          for(const item of await items.all()) {
            const info=await item.evaluate(async el=>{
              if(el.tagName==='IMG')await el.decode();
              const rect=el.getBoundingClientRect();
              return {src:el.getAttribute('src')||el.getAttribute('href'),w:rect.width,h:rect.height,x:rect.left};
            });
            assert(info.w>0 && info.h>0 && info.x>=-1 && info.x+info.w<=width+1,JSON.stringify({lang,width,path,info}));
            assert(usedPosters.has(info.src)||info.src==='/germany/'+lang+'/about/#brand-film');
          }
          if(path.startsWith('about'))assert.equal(await page.locator('#brand-film img[data-static-art]').count(),1);
        }
        console.log('Poster-only home, about and article passed',lang,width);
      }
      assert.equal(attempts.length,0);
      await page.close();
    }
  } finally {await browser.close();}
}
// Linux WebKit is a compatibility check, not a result for branded Safari or iOS.
// Read only the temporary local Pages site and never use a real speech service.
// Serialized only into an isolated local Wrangler fixture. No remote bindings.
async function localMedia(request,env) {
  const url=new URL(request.url);
  const audio=/^\/assets\/audio\/de\/([0-9a-f]{32})\.mp3$/.exec(url.pathname);
  if(!audio&&url.pathname.endsWith('.mp3'))return new Response(null,{status:404});
  if(!audio&&!films.has(url.pathname))return env.ASSETS.fetch(request);
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  const clip=audio&&legacyIndex[audio[1]];
  if(audio&&!clip)return new Response(null,{status:404});
  if(clip)url.pathname='/assets/audio/de/'+clip[0];
  url.search='';
  const original=await env.ASSETS.fetch(new Request(url.href,{headers:{'Accept-Encoding':'identity'}}));
  if(original.status!==200)return new Response(null,{status:502});
  let bytes=await original.arrayBuffer();
  if(clip) {
    const [,offset,length,total]=clip;
    if(bytes.byteLength!==total||offset+length>total||
       !/^application\/octet-stream\b/i.test(original.headers.get('Content-Type')||''))return new Response(null,{status:502});
    bytes=bytes.slice(offset,offset+length);
  }
  const size=bytes.byteLength;
  const headers=new Headers({'Content-Type':clip?'audio/mpeg':'video/mp4','Accept-Ranges':'bytes','Content-Length':String(size),'Cache-Control':'no-store'});
  if(request.method==='HEAD')return new Response(null,{headers});
  const m=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range')||'');
  if(!m||(!m[1]&&!m[2])||request.headers.has('If-Range'))return new Response(bytes,{headers});
  const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
  const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  headers.set('Content-Length',String(end-start+1));
  return new Response(bytes.slice(start,end+1),{status:206,headers});
}
async function checkWebKit(local) {
  const browser=await webkit.launch();
  try {
    const sample=Object.keys(clips).filter(k=>k.startsWith('standard:')&&index[clips[k]][1]>0)
      .sort((a,b)=>a.length-b.length)[0];
    assert(sample);
    const [pack]=index[clips[sample]];
    for(const width of [1440,768,360]) {
      const touch=width<1000;
      const page=await browser.newPage({viewport:{width,height:900},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
      await page.addInitScript(()=>{
        localStorage.setItem('jconnect_cookie_consent','denied');
        localStorage.setItem('jconnect_analytics_optout','true');
      });
      await page.route('**/*',route=>{
        const req=route.request(), url=new URL(req.url());
        if(url.origin!==local || req.method()!=='GET')return route.abort();
        if(url.pathname==='/test-clip')return route.fulfill({contentType:'text/html',body:
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><button>Play</button>'+
          '<script src="/assets/audio/de/catalog.js"></script><script src="'+playerUrl+'"></script>'});
        return route.continue();
      });
      for(const lang of ['ja','en']) {
        const root=local+'/germany/'+lang+'/';
        const guide='/germany/'+lang+'/advertising/';
        for(const path of ['living/?category='+encodeURIComponent('家族・子育て'),'living/nrw-family-day-trips/']) {
          const res=await page.goto(root+path,{waitUntil:'load'});
          assert.equal(res.status(),200);
          const link=page.locator('.jc-ad--house .jc-ad__link');
          await link.waitFor({timeout:15000});
          assert.equal(await link.getAttribute('href'),guide);
          assert.equal(await page.locator('.jc-ad').count(),1);
          const box=await link.boundingBox();
          assert(box && box.width>0 && box.height>0 && box.x>=-1 && box.x+box.width<=width+1,JSON.stringify({lang,width,path,box}));
        }
        const target=page.locator('.jc-ad--house .jc-ad__link');
        if(touch)await target.tap(); else await target.click();
        await page.waitForURL(local+guide,{waitUntil:'load',timeout:15000});
        assert.equal(await page.locator('.ad-plan').count(),3);
        assert.equal(await page.locator('.ad-inquiry').getAttribute('href'),'/germany/'+lang+'/contact/');
        assert.match(await page.locator('meta[name=robots]').first().getAttribute('content'),/noindex/i);
        const layout=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
        assert(layout[0]===width && layout[1]<=width+1,JSON.stringify({lang,width,layout}));
        console.log('WebKit local recruitment and guide passed',lang,width,touch?'tap':'click');
      }
      await page.goto(local+'/test-clip');
      await page.evaluate(text=>{
        Object.defineProperty(window,'speechSynthesis',{value:undefined});
        document.querySelector('button').onclick=()=>{
          window.JCGermanAudio.play(text,{ended(){document.title='ended'},failed(){document.title='failed'}});
        };
      },sample.slice('standard:'.length));
      const reply=page.waitForResponse(local+'/'+base+pack,{timeout:15000});
      const button=page.locator('button');
      if(touch)await button.tap(); else await button.click();
      const status=(await reply).status();
      assert([200,206].includes(status));
      await page.waitForFunction(()=>['ended','failed'].includes(document.title),null,{timeout:15000});
      assert.equal(await page.title(),'ended','WebKit packed audio did not finish');
      console.log('WebKit local packed audio passed',width,status);
      await page.close();
    }
    // Exercise native media networking without Playwright request interception.
    // The control server serves media from temporary copies, including old audio URLs.
    const mp4s=new Map();
    for(const film of videos) mp4s.set('/'+film.path,await readFile(join(site,film.path)));
    const lab=join(root,'local-media-only');
    await mkdir(lab);
    await writeFile(join(lab,'robots.txt'),'User-agent: *\nDisallow: /');
    for(const [path,data] of mp4s) {
      assert(/^\/assets\/video\/[\w.-]+\.mp4$/.test(path) && data.length<=10*mib);
      await mkdir(join(lab,'assets/video'),{recursive:true});
      await writeFile(join(lab,path),data);
    }
    // Never put this experiment in _site, the migration candidate or the preview.
    const paths=[...mp4s.keys()];
    const legacyIndex={}, totals=new Map();
    await mkdir(join(lab,base),{recursive:true});
    for(const id of ids) {
      const [name,offset,length]=index[id];
      if(!totals.has(name)) {
        await cp(join(site,base,name),join(lab,base,name));
        totals.set(name,(await stat(join(lab,base,name))).size);
      }
      legacyIndex[id]=[name,offset,length,totals.get(name)];
    }
    const worker='const films=new Set('+JSON.stringify(paths)+');\nconst legacyIndex='+JSON.stringify(legacyIndex)+';\nexport default {fetch:'+localMedia.toString()+'};\n';
    await writeFile(join(lab,'_routes.json'),JSON.stringify({version:1,include:[...paths,'/'+base+'*.mp3'],exclude:[]}));
    await writeFile(join(lab,'_worker.js'),worker);
    console.log('Legacy URL fixture only',ids.length,'clips',totals.size,'packs, script gzip bytes',gzipSync(worker).length);
    const control='http://127.0.0.1:8790';
    const proc=spawn('npx',['--yes','wrangler@4.53.0','pages','dev',lab,'--ip','127.0.0.1','--port','8790','--compatibility-date','2025-11-01'],{
      cwd:lab,detached:true,stdio:['ignore','pipe','pipe'],
      env:{PATH:process.env.PATH,HOME:root,CI:'true',WRANGLER_SEND_METRICS:'false'}
    });
    let tail='';
    const append=chunk=>{tail=(tail+chunk).slice(-1800)};
    proc.stdout.on('data',append);proc.stderr.on('data',append);proc.on('error',append);
    try {
      let ready=false;
      for(let n=0;n<60 && proc.exitCode===null;n++) {
        const res=await fetch(control+'/robots.txt',{signal:AbortSignal.timeout(3000)}).catch(()=>null);
        if(res?.ok && (await res.text()).includes('Disallow: /')) {ready=true;break;}
        await delay(500);
      }
      assert(ready,'Local video lab not ready: '+tail);
      // Test a first, interior, final and standalone recording. Ranges are relative
      // to the original recording and must never leak neighboring pack contents.
      const examples=[
        ids.find(id=>{const [,o,n,t]=legacyIndex[id];return !o&&n<t;}),
        ids.find(id=>{const [,o,n,t]=legacyIndex[id];return o&&o+n<t;}),
        ids.find(id=>{const [,o,n,t]=legacyIndex[id];return o&&o+n===t;}),
        ids.reduce((a,b)=>index[a][2]>index[b][2]?a:b)
      ];
      assert(examples.every(Boolean));
      for(const id of examples) {
        const path=base+id+'.mp3';
        const bytes=await readFile(join('_site',path));
        const getOld=(options={})=>fetch(control+'/'+path+'?old=1',{...options,signal:AbortSignal.timeout(10000)});
        const head=await getOld({method:'HEAD'});
        assert.equal(head.status,200);
        assert.equal(head.headers.get('content-length'),String(bytes.length));
        assert.match(head.headers.get('content-type'),/^audio\/mpeg/);
        const entire=await getOld();
        assert.equal(entire.status,200);
        assert(Buffer.from(await entire.arrayBuffer()).equals(bytes));
        for(const [range,start,end] of [['0-1',0,1],['-32',bytes.length-32,bytes.length-1],['7-',7,bytes.length-1],['11-33',11,33]]){
          const res=await getOld({headers:{Range:'bytes='+range}});
          assert.equal(res.status,206);
          assert.equal(res.headers.get('content-range'),'bytes '+start+'-'+end+'/'+bytes.length);
          assert(Buffer.from(await res.arrayBuffer()).equals(bytes.subarray(start,end+1)));
        }
        const bad=await getOld({headers:{Range:'bytes='+bytes.length+'-'}});
        assert.equal(bad.status,416);
        assert.equal(bad.headers.get('content-range'),'bytes */'+bytes.length);
        await bad.body?.cancel();
      }
      console.log('Legacy MP3 direct URLs passed: HEAD, full, ranges and 416',examples.length);
      const missing=await fetch(control+'/'+base+'unknown.mp3');
      assert.equal(missing.status,404);
      await missing.body?.cancel();
      const oldCode=await readFile(join('_site',playerPath),'utf8');
      assert(oldCode.includes("'/assets/audio/de/' + file + '.mp3'"));
      const sample=Object.keys(clips).filter(k=>k.startsWith('standard:')&&index[clips[k]][1]>0)
        .sort((a,b)=>a.length-b.length)[0];
      for(const width of [1440,768,360]){
        const touch=width<1000;
        const page=await browser.newPage({viewport:{width,height:900},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
        await page.goto(control+'/robots.txt');
        await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><button>Play</button>');
        await page.addScriptTag({content:catalog});
        await page.addScriptTag({content:oldCode});
        await page.evaluate(text=>{
          Object.defineProperty(window,'speechSynthesis',{value:undefined});
          document.querySelector('button').onclick=()=>window.JCGermanAudio.play(text,{
            ended(){document.title='ended';},failed(){document.title='failed';}
          });
        },sample.slice('standard:'.length));
        const button=page.locator('button');
        if(touch)await button.tap();else await button.click();
        await page.waitForFunction(()=>['ended','failed'].includes(document.title),null,{timeout:15000});
        assert.equal(await page.title(),'ended','Original player could not finish legacy recording');
        await page.close();
        console.log('WebKit original player and original catalogue passed',width);
      }
      assert(mp4s.size>0);
      for(const [path,data] of mp4s){
        for(const [range,start,end] of [['0-1',0,1],['-4096',data.length-4096,data.length-1],['8192-',8192,data.length-1],['500-999',500,999]]) {
          const probe=await fetch(control+path,{headers:{Range:'bytes='+range},signal:AbortSignal.timeout(15000)});
          assert.equal(probe.status,206,range+' '+tail);
          assert.equal(probe.headers.get('content-range'),'bytes '+start+'-'+end+'/'+data.length);
          assert.equal(probe.headers.get('content-type').split(';')[0],'video/mp4');
          assert(Buffer.from(await probe.arrayBuffer()).equals(data.subarray(start,end+1)));
        }
        const bad=await fetch(control+path,{headers:{Range:'bytes='+data.length+'-'}});
        assert.equal(bad.status,416);
        assert.equal(bad.headers.get('content-range'),'bytes */'+data.length);
        await bad.body?.cancel();
      }
      console.log('Isolated Pages video range checks passed',mp4s.size,'files');
      for(const mode of ['pages','pages-function','full-blob']){
        let passed=0;
        for(const [path,data] of mp4s) {
          const page=await browser.newPage({serviceWorkers:'block'});
          const host=mode==='pages-function'?control:local;
          const doc=await page.goto(host+'/robots.txt');
          assert.equal(doc.status(),200);
          assert.equal(new URL(page.url()).origin,host);
          await page.setContent('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src \'self\'; media-src \'self\' blob:"><video muted playsinline></video>');
          const result=await page.evaluate(async({path,mode,bytes})=>{
            const video=document.querySelector('video');
            let src=path;
            if(mode==='full-blob'){
              const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(20000)});
              const blob=await response.blob();
              if(response.status!==200||blob.size!==bytes||blob.type!=='video/mp4')throw Error('Unexpected full MP4');
              src=URL.createObjectURL(blob);
            }
            try {
              return await new Promise(resolve=>{
                let phase='start', goal=0;
                const finish=status=>{clearTimeout(timer);resolve({status,phase,code:video.error?.code||0});};
                const timer=setTimeout(()=>finish('timeout'),15000);
                video.onerror=()=>finish('media-error');
                video.onplaying=()=>{
                  if(phase==='start' && Number.isFinite(video.duration) && video.duration>2) {
                    video.pause(); goal=video.duration*0.65; phase='seek'; video.currentTime=goal;
                  }
                };
                video.onseeked=()=>{
                  if(phase!=='seek'||Math.abs(video.currentTime-goal)>1)return;
                  phase='resume'; video.play().catch(()=>finish('resume-error'));
                };
                video.ontimeupdate=()=>{if(phase==='resume'&&!video.paused&&video.currentTime>goal+0.15)finish('passed');};
                video.muted=true;video.src=src;video.play().catch(()=>finish('play-error'));
              });
            } finally {
              video.pause();video.removeAttribute('src');video.load();
              if(mode==='full-blob')URL.revokeObjectURL(src);
            }
          },{path,mode,bytes:data.length});
          console.log('WebKit local video diagnostic',mode,path,JSON.stringify(result));
          if(result.status==='passed')passed++;
          await page.close();
        }
        console.log('WebKit video summary',mode,passed,'of',mp4s.size);
        if(mode==='pages'&&passed!==mp4s.size)console.warn('Video migration blocked: WebKit did not complete playback and seek.');
      }
    } finally {
      if(proc.pid)try {process.kill(-proc.pid,'SIGTERM');} catch(e) {if(e.code!=='ESRCH') throw e;}
    }
  } finally {await browser.close();}
}
async function rehearseHttp(stills=false) {
  const port=stills?'8789':'8788';
  const local='http://127.0.0.1:'+port;
  const proc=spawn('npx',['--yes','wrangler@4.53.0','pages','dev',site,
    '--ip','127.0.0.1','--port',port,'--compatibility-date','2025-11-01'],{
    cwd:root, detached:true, stdio:['ignore','pipe','pipe'],
    env:{PATH:process.env.PATH,HOME:root,CI:'true',WRANGLER_SEND_METRICS:'false'}
  });
  let tail='';
  const append=chunk=>{tail=(tail+chunk).slice(-1800)};
  proc.stdout.on('data',append);
  proc.stderr.on('data',append);
  proc.on('error',e=>append(e.message));
  const get=(path,headers={})=>{
    const url=new URL(path,local);
    assert.equal(url.origin,local);
    return fetch(url,{headers,redirect:'manual',signal:AbortSignal.timeout(15000)});
  };
  const identical=async(path,file,mime)=>{
    const res=await get(path);
    assert.equal(res.status,200,path);
    assert.match(res.headers.get('content-type')||'',mime,path);
    assert(Buffer.from(await res.arrayBuffer()).equals(await readFile(join(site,file))),file);
  };
  try {
    let ready=false;
    for(let n=0;n<120 && proc.exitCode===null;n++) {
      const probe=await get('/deployment-manifest.json').catch(()=>null);
      if (probe) {
        ready=probe.ok && (await probe.text())===await read('deployment-manifest.json');
        if(ready) break;
      }
      await delay(1000);
    }
    assert(ready,'Wrangler did not serve this build: '+tail);
    await identical(playerUrl,playerPath,/javascript/);
    await identical('/'+base+'catalog.js',base+'catalog.js',/javascript/);
    await identical('/robots.txt','robots.txt',/text\/plain/);
    await identical('/sitemap.xml','sitemap.xml',/xml/);
    await identical('/assets/data/advertising.json','assets/data/advertising.json',/json/);
    await identical('/assets/js/advertising.mjs','assets/js/advertising.mjs',/javascript/);
    for(const lang of ['ja','en']) {
      const dir='germany/'+lang+'/';
      const query='?category='+encodeURIComponent('家族・子育て');
      for(const path of ['living/','living/nrw-family-day-trips/','advertising/']) {
        await identical('/'+dir+path+(path==='living/'?query:''),dir+path+'index.html',/text\/html/);
      }
      const redirect=await get('/'+dir+'living/index.html'+query);
      assert([301,302,307,308].includes(redirect.status));
      assert.equal(new URL(redirect.headers.get('location'),local).href,local+'/'+dir+'living/'+query);
    }
    const missing=await get('/germany/ja/does-not-exist-rehearsal-954/');
    assert.equal(missing.status,404);
    await missing.body?.cancel();
    const routes=[...(await read('sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
    assert(routes.length>0);
    const failures=[];
    for(let i=0;i<routes.length;i+=6) {
      await Promise.all(routes.slice(i,i+6).map(async url=>{
        assert.equal(url.origin,origin);
        const res=await get(url.pathname);
        if(res.status!==200 || !res.headers.get('content-type')?.includes('text/html')) {
          failures.push([url.pathname,res.status]);
        }
        await res.arrayBuffer();
      }));
    }
    console.log('Local Pages sitemap HTTP',routes.length,'errors',failures.length,failures.slice(0,5));
    assert.equal(failures.length,0);
    // A server can ignore Range. Validate the complete fallback and report its cost.
    async function segment(path,start,length) {
      const end=start+length-1;
      const response=await get('/'+path,{Range:'bytes='+start+'-'+end,'Accept-Encoding':'identity'});
      const original=await readFile(join(site,path));
      const data=Buffer.from(await response.arrayBuffer());
      const type=response.headers.get('content-type');
      if(path.endsWith('.mp4')) assert.match(type||'',/^video\/mp4/);
      if(response.status===206) {
        assert.equal(response.headers.get('content-range'),'bytes '+start+'-'+end+'/'+original.length);
        assert(data.equals(original.subarray(start,end+1)));
      } else {
        assert.equal(response.status,200);
        assert(data.equals(original));
      }
      if(path.endsWith('.bin')) assert(data.length-length<packLimit,'Excessive fallback download');
      console.log('Local Pages media',path.split('.').at(-1),type,response.status,'requested',length,'received',data.length);
    }
    if(!stills) await checkWebKit(local);
    if(stills) await checkPosters(local,get,identical);
    else for(const v of videos) await segment(v.path,v.bytes-4096,4096);
    const parts=Object.values(index).filter(entry=>entry[1]>0);
    for(const n of [0,Math.floor(parts.length/2),parts.length-1]) {
      const [name,start,length]=parts[n];
      await segment(base+name,start,length);
    }
    console.log('Local Pages HTTP checks passed: JA/EN guides, ad links, MIME, query redirects, 404, sitemap and media.');
  } finally {
    if(proc.pid) {
      try {process.kill(-proc.pid,'SIGTERM')} catch(e) {if(e.code!=='ESRCH') throw e}
    }
  }
}
await rehearseHttp();
await preparePosterVariant();
await rehearseHttp(true);

console.log('Rehearsal complete. No upload. Video terms, edge behavior and domain cutover remain separate checks.');
