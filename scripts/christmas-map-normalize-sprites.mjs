#!/usr/bin/env node
/** Tighten recorded atlas cells around dominant artwork, excluding row bleed. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url),sharp=require('sharp');
const indexPath=process.argv[2]??'content/christmas-maps/sprites.json';
const index=JSON.parse(fs.readFileSync(indexPath,'utf8'));
for(const [id,s] of Object.entries(index.sprites)){
  if(!s.atlas||!s.crop)continue;
  const cell=s.original_cell??s.crop;
  const metadata=await sharp(s.atlas).metadata();
  const {data,info}=await sharp(s.atlas).extract(cell).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w,height:h,channels}=info,seen=new Uint8Array(w*h),components=[];
  for(let p=0;p<w*h;p++){
    if(seen[p]||data[p*channels+channels-1]<24)continue;
    const stack=[p];seen[p]=1;let count=0,x0=w,y0=h,x1=0,y1=0;
    while(stack.length){const q=stack.pop(),x=q%w,y=Math.floor(q/w);count++;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;const n=ny*w+nx;
        if(!seen[n]&&data[n*channels+channels-1]>=24){seen[n]=1;stack.push(n);}
      }
    }
    if(count>12)components.push({count,x0,y0,x1,y1});
  }
  components.sort((a,b)=>b.count-a.count);
  if(!components.length)throw new Error('Empty sprite '+id);
  const main=components[0],mainY=(main.y0+main.y1)/2;
  const keep=components.filter(c=>c===main||(c.count>=main.count*.22&&Math.abs((c.y0+c.y1)/2-mainY)<(main.y1-main.y0)*.4));
  const margin=5,x0=Math.max(0,Math.min(...keep.map(c=>c.x0))-margin),y0=Math.max(0,Math.min(...keep.map(c=>c.y0))-margin);
  const x1=Math.min(w,Math.max(...keep.map(c=>c.x1))+margin+1),y1=Math.min(h,Math.max(...keep.map(c=>c.y1))+margin+1);
  s.original_cell=cell;s.crop={left:cell.left+x0,top:cell.top+y0,width:x1-x0,height:y1-y0};
  s.atlas_width=metadata.width;s.atlas_height=metadata.height;
  s.normalization='Dominant connected alpha component and adjacent substantial components; 5px padding';
  console.log(id,JSON.stringify(s.crop));
}
fs.writeFileSync(indexPath,JSON.stringify(index,null,2)+'\n');
