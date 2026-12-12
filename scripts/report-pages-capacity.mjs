import { readdir, stat, readFile, writeFile, appendFile, lstat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Project thresholds deliberately use decimal bytes, not GitHub's compressed artifact size.
export const thresholds = { warning: 700_000_000, critical: 850_000_000, publishedLimit: 1_000_000_000 };
const imageTypes = { '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.avif':'image/avif', '.gif':'image/gif' };
const videoTypes = { '.mp4':'video/mp4', '.webm':'video/webm' };
export function capacityLevel(bytes) {
  return bytes >= thresholds.publishedLimit ? 'limit' : bytes >= thresholds.critical ? 'critical' : bytes >= thresholds.warning ? 'warning' : 'normal';
}
// First migration phase is limited to already published raster images and videos.
// No audio, account data, scripts, SVG, fonts, JSON, hidden files or drafts.
export function mediaCandidate(key) {
  const segments = key.split('/');
  if (segments.length < 3 || segments.some(s=>!s || s.startsWith('.') || !/^[a-zA-Z0-9_][a-zA-Z0-9._-]*$/.test(s))) return null;
  const ext = path.posix.extname(key).toLowerCase();
  if (segments[0]!=='assets') return null;
  if (['images','img'].includes(segments[1])) return imageTypes[ext] || null;
  if (segments[1]==='video') return videoTypes[ext] || null;
  return null;
}
async function sha256(file) {
  const hash=createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
async function walk(root, prefix='', output=[]) {
  const directory=path.join(root,prefix);
  const items=await readdir(directory,{withFileTypes:true});
  for (const entry of items.sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    const key=prefix ? prefix+'/'+entry.name : entry.name;
    const file=path.join(root,key);
    if(entry.isDirectory()) await walk(root,key,output);
    else if(entry.isFile()) output.push({key,file,bytes:(await stat(file)).size});
    else throw new Error('Unsupported entry in Pages artifact: '+key);
  }
  return output;
}
export async function inspectPages(siteDir,{expectedSha,includeMediaManifest=false}={}) {
  const root=path.resolve(siteDir);
  if (!(await lstat(root)).isDirectory()) throw new Error('Pages artifact must be a real directory');
  const manifest=JSON.parse(await readFile(path.join(root,'deployment-manifest.json'),'utf8'));
  if(manifest.schema_version!==1 || !/^[0-9a-f]{40}$/.test(manifest.commit_sha) ||
     (expectedSha && manifest.commit_sha!==expectedSha)) throw new Error('Pages artifact manifest does not match expected commit');
  const files=await walk(root);
  const groups={}; let total=0, candidateBytes=0, candidateCount=0;
  const objects=[];
  for(const entry of files) {
    total+=entry.bytes;
    const parts=entry.key.split('/');
    const group=parts.length===1?'(root)':parts[0]==='assets'&&parts.length>2?parts.slice(0,2).join('/'):parts[0];
    groups[group]=(groups[group]||0)+entry.bytes;
    const type=mediaCandidate(entry.key);
    if(type) {
      candidateBytes+=entry.bytes; candidateCount++;
      if(includeMediaManifest) objects.push({key:entry.key,url_path:'/'+entry.key,bytes:entry.bytes,sha256:await sha256(entry.file),content_type:type});
    }
  }
  return {schema:1,commit_sha:manifest.commit_sha,files:files.length,total_bytes:total,level:capacityLevel(total),groups,
    media:{objects_count:candidateCount,bytes:candidateBytes,objects}};
}
const mb=n=>(n/1_000_000).toFixed(2)+' MB';
export function summary(report) {
  return ['## Pages artifact capacity','', 'Uncompressed files in the exact built artifact; not repository history or compressed upload size.',
    '', '- Commit: '+report.commit_sha,'- Files: '+report.files,'- Size: '+mb(report.total_bytes),
    '- Status: '+report.level,'- Headroom vs 1 GB: '+mb(thresholds.publishedLimit-report.total_bytes),
    '- Public raster/video candidates (dry run only): '+report.media.objects_count+' / '+mb(report.media.bytes),'',
    '| Directory | Size |','|---|---:|',
    ...Object.entries(report.groups).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'| '+k.replace(/[|\r\n<>]/g,'?')+' | '+mb(v)+' |'),
    '', 'No uploads, deletions, URL changes, or account operations performed.'].join('\n');
}
async function main() {
  const args=process.argv.slice(2);
  const get=key=>{const i=args.indexOf(key); if(i<0)return undefined; if(!args[i+1]||args[i+1].startsWith('--')) throw new Error('Missing value for '+key);return args[i+1];};
  const site=path.resolve(get('--site-dir')||'_site'), out=get('--media-manifest');
  if(out) {
    const destination=path.resolve(out);
    if(destination===site||destination.startsWith(site+path.sep))throw new Error('Do not write migration inventory into published site');
  }
  const report=await inspectPages(site,{expectedSha:get('--expected-sha'),includeMediaManifest:Boolean(out)});
  const md=summary(report);console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,md+'\n');
  if(report.level!=='normal')console.log('::warning title=Pages capacity '+report.level+'::Uncompressed Pages artifact is '+report.total_bytes+' bytes. Review media separation before the published site limit.');
  if(out)await writeFile(path.resolve(out),JSON.stringify({schema:1,mode:'inventory-only',commit_sha:report.commit_sha,objects_count:report.media.objects_count,total_bytes:report.media.bytes,objects:report.media.objects},null,2)+'\n');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
