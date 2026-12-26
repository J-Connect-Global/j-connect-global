import {createHash} from 'node:crypto';
import {execFileSync as run} from 'node:child_process';
import fs from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
const rows=JSON.parse(fs.readFileSync("tools/nrw-sources.json","utf8"));
const ua="JConnectGermany/1.0 (editorial photo preparation, https://j-connect-global.com/germany/en/contact/)";
const dir="assets/images/events/karneval-2027/";
fs.mkdirSync(dir,{recursive:true});
for(const {file,stem} of rows){
 const name=encodeURIComponent(file).replaceAll('(','%28').replaceAll(')','%29');
 const hash=createHash('md5').update(file).digest('hex');
 const path=hash[0]+'/'+hash.slice(0,2)+'/'+name;
 const base=dir+stem;
 if(fs.existsSync(base+'.webp'))continue;
 let success=false;
 for(const url of [
   'https://upload.wikimedia.org/wikipedia/commons/thumb/'+path+'/960px-'+name,
   'https://upload.wikimedia.org/wikipedia/commons/'+path,
   'https://thumb.wikimedia.org/wikipedia/commons/thumb/'+path+'/960px-'+name]){
  try{
   await delay(1100);
   const res=await fetch(url,{headers:{'User-Agent':ua},signal:AbortSignal.timeout(14500)});
   if(!res.ok){console.log(stem,res.status,url);if(res.status===429)await delay(4000);continue}
   const data=Buffer.from(await res.arrayBuffer());
   if(data.length>28000000 || data.length<5000)throw Error('check source image size');
   const resize=(args,out)=>run('convert',['-','-auto-orient','-strip',...args,out],{input:data});
   for(const width of [1280,768,480])resize(['-resize',width+'x1200>','-quality','81'],base+(width===1280?'':'-'+width+'w')+'.webp');
   if(stem.endsWith('-01'))resize(['-resize','1200x630^','-gravity','center','-extent','1200x630','-quality','86'],base+'-og.jpg');
   success=true; console.log(stem,'ok');break
  }catch(e){console.log(stem,e.message.slice(0,110))}
 }
 if(!success)console.error('MISSING PHOTO',stem,file);
}
