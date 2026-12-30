// Validation-only Worker generator. No external bindings or calls; assets are local in QA.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
const maxVideoSize=10*1024*1024; // Existing four films are within this bound.
const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
export async function workerSource({site,index,videos}) {
  const filmMap={};
  for(const film of videos){
    const path='/'+film.path;
    assert(/^\/assets\/video\/[\w.-]+\.mp4$/.test(path));
    const data=await readFile(join(site,film.path));
    assert(data.length>0&&data.length<=maxVideoSize);
    filmMap[path]=[data.length,hash(data)];
  }
  const clips={}, totals=new Map();
  for(const [id,[pack,start,size]] of Object.entries(index)){
    assert(/^[a-f0-9]{32}$/.test(id)&&/^[a-f0-9]{32}\.bin$/.test(pack));
    if(!totals.has(pack))totals.set(pack,(await stat(join(site,'assets/audio/de',pack))).size);
    const total=totals.get(pack);
    assert(Number.isSafeInteger(start)&&Number.isSafeInteger(size)&&start>=0&&size>0&&start+size<=total&&total<=1024*1024);
    clips[id]=[pack,start,size,total];
  }
  return 'const films='+JSON.stringify(filmMap)+';\nconst clips='+JSON.stringify(clips)+';\n'+[selectRange,copySlice,mediaFetch].map(fn=>fn.toString()).join('\n')+'\nexport default{fetch:mediaFetch};\n';
}

// Ignore malformed/multi-range requests rather than synthesizing multipart bodies.
// All valid single byte ranges are relative to the selected recording, never the pack.
function selectRange(header,size){
  if(!header||header.length>120)return null;
  const m=/^bytes=(\d*)-(\d*)$/i.exec(header);
  if(!m||(!m[1]&&!m[2]))return null;
  const limit=BigInt(size);
  const a=m[1]?BigInt(m[1]):null;
  const b=m[2]?BigInt(m[2]):null;
  if(a===null){
    if(b===0n)return {invalid:true};
    return {start:Number(b>=limit?0n:limit-b),end:size-1};
  }
  if(a>=limit||(b!==null&&b<a))return {invalid:true};
  return {start:Number(a),end:Number(b===null||b>=limit?limit-1n:b)};
}
function copySlice(source,start,length,total){
  const reader=source.getReader();
  let position=0, remaining=length, done=false;
  async function stop(reason){if(!done){done=true;await reader.cancel(reason).catch(()=>{});}}
  return new ReadableStream({
    async pull(controller){
      try{
        while(remaining>0){
          const chunk=await reader.read();
          if(chunk.done)throw new Error('Truncated input asset');
          const bytes=chunk.value;
          if(!(bytes instanceof Uint8Array)||position+bytes.length>total)throw new Error('Unexpected input asset size');
          const from=Math.max(0,start-position);
          if(from<bytes.length){
            const take=Math.min(remaining,bytes.length-from);
            if(take>0){controller.enqueue(bytes.subarray(from,from+take));remaining-=take;}
          }
          position+=bytes.length;
          if(remaining===0){controller.close();await stop();return;}
          if(from<bytes.length)return; // Yield on each delivered chunk, honoring backpressure.
        }
      }catch(error){controller.error(error);await stop(error);}
    },
    cancel:stop
  });
}
async function mediaFetch(request,env){
  const url=new URL(request.url);
  const old=/^\/assets\/audio\/de\/([a-f0-9]{32})\.mp3$/.exec(url.pathname);
  const movie=films[url.pathname];
  if(!old&&!movie){
    if(url.pathname.startsWith('/assets/audio/de/')&&url.pathname.endsWith('.mp3'))return new Response(null,{status:404});
    return env.ASSETS.fetch(request);
  }
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  const clip=old&&clips[old[1]];
  if(old&&!clip)return new Response(null,{status:404});
  const size=clip?clip[2]:movie[0];
  const base=clip?clip[1]:0;
  const total=clip?clip[3]:movie[0];
  const type=clip?'audio/mpeg':'video/mp4';
  const etag='"'+(clip?clip[0].slice(0,-4)+':'+base+':'+size:movie[1])+'"';
  const headers=new Headers({'Content-Type':type,'Accept-Ranges':'bytes','ETag':etag,
    'Cache-Control':'private, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff',
    // Diagnostic header demonstrates exactly which local paths invoke the Worker.
    'X-JC-QA-Media':'worker-range'});
  const cached=request.headers.get('If-None-Match')?.split(',').some(t=>t.trim()==='*'||t.trim().replace(/^W\//,'')===etag);
  if(cached)return new Response(null,{status:304,headers});
  const validator=request.headers.get('If-Range');
  const range=request.method==='GET'&&(!validator||validator===etag)?selectRange(request.headers.get('Range'),size):null;
  if(range?.invalid){
    headers.set('Content-Range','bytes */'+size);
    return new Response(null,{status:416,headers});
  }
  const start=range?.start??0,end=range?.end??(size-1),length=end-start+1;
  if(range)headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  if(clip)url.pathname='/assets/audio/de/'+clip[0];
  url.search='';
  const asset=await env.ASSETS.fetch(new Request(url.href,{headers:{'Accept-Encoding':'identity'}}));
  const upstreamLength=asset.headers.get('Content-Length');
  const upstreamType=asset.headers.get('Content-Type')||'';
  if(asset.status!==200||!asset.body||(upstreamLength!==null&&Number(upstreamLength)!==total)||
     !upstreamType.toLowerCase().startsWith(clip?'application/octet-stream':'video/mp4')||
     (asset.headers.has('Content-Encoding')&&asset.headers.get('Content-Encoding')!=='identity')){
    await asset.body?.cancel(); return new Response(null,{status:502});
  }
  if(request.method==='HEAD'){
    await asset.body.cancel();
    headers.set('Content-Length',String(size));
    return new Response(null,{status:200,headers});
  }
  // Response Content-Length derives from a FixedLengthStream, not a manual header.
  // This avoids duplicate full-file buffers per concurrent request.
  const selected=copySlice(asset.body,base+start,length,total);
  const fixed=new FixedLengthStream(length);
  selected.pipeTo(fixed.writable).catch(()=>{});
  return new Response(fixed.readable,{status:range?206:200,headers});
}
