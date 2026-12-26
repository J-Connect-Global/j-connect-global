import {readdir,readFile,writeFile,rm,stat} from 'node:fs/promises';
import path from 'node:path';
import {buildPagesArtifact} from './build-pages-artifact.mjs';

const root=process.cwd();
const siteDir=path.resolve(root,'_preview');
const flags=new Set(process.argv.slice(2));
const previewScript='/assets/js/preview-isolation.js';
const policy="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'self'; frame-ancestors 'none'";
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
let files=0,bytes=0,large=[];
await walk(siteDir,async file=>{
  if(file.endsWith('.html')) {
    let html=await readFile(file,'utf8');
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
const result={files,bytes,large,cloudflareFreeEligible:files<=20000&&large.length===0};
console.log(JSON.stringify(result,null,2));
if(flags.has('--cloudflare')&&!result.cloudflareFreeEligible)throw Error('Preview exceeds Cloudflare free file limits; no deployment attempted.');
