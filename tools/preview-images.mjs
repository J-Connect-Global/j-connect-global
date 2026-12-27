import { chromium } from '@playwright/test';
import {readdirSync,readFileSync,existsSync} from 'node:fs';
const directory='assets/images/events/karneval-2027/venues';
const files=readdirSync(directory).filter(n=>/^[a-z][0-9][a-z]?\.webp$/.test(n)).map(n=>[n.split('.')[0], directory+'/'+n]);
for(const [id,r] of Object.entries(JSON.parse(readFileSync('content/carnival/guides.json')))){
 if(r.id==='nrw') continue;
 const sources=[...readFileSync('content/events/'+id+'.md','utf8').matchAll(/^!\[[^\n]*?\]\(\/(assets\/[^ ]+\.webp)/gm)].map(x=>x[1]);
 sources.forEach((f,i)=>files.push([r.id.slice(0,3)+(i+1),f]));
}
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:990,height:930}});
for(let n=0;n<files.length;n+=25){
 const html=files.slice(n,n+25).map(([k,f])=>{
   const thumb=f.replace('.webp','-480w.webp');
   return '<div><img src="data:image/webp;base64,'+readFileSync(existsSync(thumb)?thumb:f).toString('base64')+'"><b>'+k+'</b></div>';
 }).join('');
 await page.setContent('<style>body{display:grid;grid-template-columns:repeat(5,1fr);margin:0;gap:4px;background:#182037;color:white;font:16px sans-serif;text-align:center}img{width:100%;height:150px;object-fit:contain;display:block}</style>'+html);
 await page.evaluate(()=>Promise.all(Array.from(document.images,x=>x.decode())));
 const buf=await page.screenshot({type:'jpeg',quality:80});
 for(const chunk of buf.toString('base64').match(/.{1,1900}/g))console.log('SHOT preview'+(n/25)+' '+chunk);
}
await browser.close();