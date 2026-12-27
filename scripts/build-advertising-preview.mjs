import {readdir,readFile,writeFile,rm,stat} from 'node:fs/promises';
import path from 'node:path';
import {parse,serialize} from 'parse5';
import {buildPagesArtifact} from './build-pages-artifact.mjs';

const root=process.cwd();
const siteDir=path.resolve(root,'_preview');
const flags=new Set(process.argv.slice(2));
const hosted=flags.has('--cloudflare');
const previewScript='/assets/js/preview-isolation.js';
const policy=`default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src '${hosted?'none':'self'}'; connect-src 'self'; object-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'self'; frame-ancestors 'none'`;
async function walk(dir,callback) {
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    const file=path.join(dir,entry.name);
    if(entry.isDirectory())await walk(file,callback);
    else await callback(file);
  }
}
process.env.MY_JCONNECT_PUBLISHABLE_KEY='';
process.env.MY_JCONNECT_EMAIL_OTP_ENABLED='false';
await buildPagesArtifact({siteDir,preview:true});
// Cloudflare Access requires its session on the protected manifest request.
// Keep the public site's credential-free fetch unchanged.
const renderer=path.join(siteDir,'assets/js/advertising.mjs');
const source=await readFile(renderer,'utf8');
const request="fetch('/assets/data/advertising.json',{cache:'no-store',credentials:'omit'})";
if(source.split(request).length!==2)throw new Error('Review preview manifest authentication');
await writeFile(renderer,source.replace(request,request.replace("'omit'","'same-origin',redirect:'error'")));
await writeFile(path.join(siteDir,'assets/data/my-sync.json'),'{}\n');
for(const file of ['CNAME','indexnow-key.txt','sitemap.xml','llms.txt'])await rm(path.join(siteDir,file),{force:true});
await rm(path.join(siteDir,'admin'),{recursive:true,force:true});
await writeFile(path.join(siteDir,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(path.join(siteDir,'_headers'),['/*','  X-Robots-Tag: noindex, nofollow, noarchive','  Cache-Control: no-store','  Referrer-Policy: no-referrer','  Content-Security-Policy: '+policy,'  X-Content-Type-Options: nosniff'].join('\n')+'\n');
await writeFile(path.join(siteDir,previewScript),'(()=>{document.addEventListener("submit",e=>{e.preventDefault();e.stopImmediatePropagation()},true);document.addEventListener("DOMContentLoaded",()=>{const p=document.createElement("aside");p.id="jc-preview-marker";p.textContent="PREVIEW · READ ONLY · NOT FOR PUBLICATION";p.setAttribute("role","status");p.style.cssText="position:relative;text-align:center;background:#ffedc5;color:#694307;font:600 12px system-ui;padding:5px";document.body.prepend(p)});})();\n');
// Keep the published site and local preview untouched. The hosted advertising
// preview uses the existing localized artwork instead of distributing video.
async function posterPreview(html,file) {
  if(!/<video\b|\/assets\/video\//i.test(html)) return html;
  const edits=[], posters=new Map(), links=[];
  const en=path.relative(siteDir,file).split(path.sep).includes('en');
  const label=en?'Still image':'静止画';
  const attr=(node,name)=>node.attrs?.find(a=>a.name===name)?.value;
  function replace(node,value) {
    const {startOffset,endOffset}=node.sourceCodeLocation;
    edits.push({startOffset,endOffset,value});
  }
  function visit(node) {
    if(node.tagName==='video') {
      const poster=attr(node,'poster');
      if(!/^\/assets\/img\/[a-z0-9_/-]+\.webp$/i.test(poster))throw Error('Missing local video artwork in '+file);
      const source=node.childNodes.find(c=>c.tagName==='source');
      const movie=attr(node,'src') || (source && attr(source,'src'));
      if(!movie?.startsWith('/assets/video/'))throw Error('Unknown video source in '+file);
      posters.set(movie,poster);
      const text=en?'Video playback is unavailable in this ad preview.':'広告プレビューでは動画を再生できません。';
      replace(node,'<figure><img src="'+poster+'" alt="" width="1280" height="720" style="max-width:100%;height:auto"><figcaption>'+text+'</figcaption></figure>');
      return;
    }
    if(node.tagName==='a')links.push(node);
    for(const child of node.childNodes||[]) visit(child);
  }
  visit(parse(html,{sourceCodeLocationInfo:true}));
  for(const poster of new Set(posters.values())) {
    if(!(await stat(path.join(siteDir,poster))).isFile())throw Error('Missing poster file');
  }
  for(const node of links) {
    const target=attr(node,'href');
    if(posters.has(target)) {
      const title=node.childNodes.find(c=>c.tagName==='span' && !attr(c,'aria-hidden'));
      replace(node,'<a class="jc-film-trigger" href="'+posters.get(target)+'">'+(title?serialize(title)+' · ':'')+label+'</a>');
    } else if(attr(node,'class')?.split(/\s+/).includes('home-brand-film')) {
      replace(node,'<a class="home-brand-film" href="/germany/'+(en?'en':'ja')+'/about/#brand-film">'+(en?'About J-Connect':'J-Connectの紹介')+' ('+label+')</a>');
    }
  }
  for(const {startOffset,endOffset,value} of edits.sort((a,b)=>b.startOffset-a.startOffset)) {
    html=html.slice(0,startOffset)+value+html.slice(endOffset);
  }
  if(/<video\b|\/assets\/video\//i.test(html))throw Error('Unexpected online video reference in '+file);
  return html;
}
let files=0,bytes=0,large=[],excludedVideos=0;
await walk(siteDir,async file=>{
  // Legacy pages also append the consent script dynamically. Empty the preview
  // copies so neither loader nor analytics can run through that path.
  if(/^(?:cookie-consent|article-analytics)\.js$/i.test(path.basename(file))) {
    await writeFile(file,'');
  }
  if(hosted && /\.(?:mp4|webm|mov|m4v)$/i.test(file)) {
    await rm(file);
    excludedVideos++;
    return;
  }
  if(file.endsWith('.html')) {
    let html=await readFile(file,'utf8');
    if(hosted)html=await posterPreview(html,file);
    // Keep layout and browsing behavior but prevent indexing, live analytics,
    // service workers, third-party scripts, writes, frames, or external connections.
    html=html.replace(/<meta\b[^>]*\bname=["']robots["'][^>]*>/gi,'')
      .replace(/<script\b[^>]*\bsrc=["'](?:https?:)?\/\/[^"']+["'][^>]*>[\s\S]*?<\/script>/gi,'')
      .replace(/<script\b[^>]*\bsrc=["'][^"']*(?:cookie-consent|article-analytics|my-sync|jc-chat-widget|jc-ai-tools|jc-pwa)[^"']*["'][^>]*>[\s\S]*?<\/script>/gi,'')
      .replace(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi,'')
      .replace(/<link\b[^>]*href=["'](?:https?:)?\/\/[^"']+["'][^>]*>/gi,'')
      .replace(/\bhttps:\/\/j-connect-global\.com(?=\/germany\/)/g,'');
    html=html.replace(/<head\b[^>]*>/i,match=>match+'\n<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="'+policy.replace('; frame-ancestors \'none\'','')+'"><script src="'+previewScript+'"></script>');
    await writeFile(file,html);
  }
  const size=(await stat(file)).size;bytes+=size;files++;
  if(size>25*1024*1024)large.push(path.relative(siteDir,file));
});
const result={files,bytes,large,excludedVideos,cloudflareFreeEligible:files<=20000&&large.length===0};
console.log(JSON.stringify(result,null,2));
if(flags.has('--cloudflare')&&!result.cloudflareFreeEligible)throw Error('Preview exceeds Cloudflare free file limits; no deployment attempted.');
