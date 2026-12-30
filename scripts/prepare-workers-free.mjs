// Independent local-only Workers QA, based on the verified #1078 candidate. Never edit the checked-out site, _site, or the audio store.
import { readFile, readdir, stat, mkdtemp, writeFile, cp, unlink } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';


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

const {rehearseWorkersFree}=await import('./rehearse-workers-free.mjs');
console.log('Cloudflare Free limits:', {sourceFiles:before.length,candidateFiles:after.length,totalBytes:total,largestFile:max,clips:ids.length,packs,videos:videos.length});
await rehearseWorkersFree({root,site,index,videos,before,after,playerUrl,clips});
