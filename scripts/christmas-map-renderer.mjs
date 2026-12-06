#!/usr/bin/env node
/**
 * Three independent layers: exact OSM geography; decorative city illustrations;
 * coordinate-derived pins and typography. Never asks an image model to draw a map.
 * Run from repository root with --venues <audited JSON> --out <asset directory>.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const require = createRequire(import.meta.url);
let fontMeasure=null;
try { fontMeasure=require('@napi-rs/canvas').createCanvas(1,1).getContext('2d'); } catch { /* SVG-only portable inspection. Raster generation requires metrics below. */ }
const R = 6378137;
const SIZE = { width: 1440, height: 1100 };
const FIELD = { x: 30, y: 155, width: 1380, height: 835 };
const PALETTE = { navy:'#07172b', cream:'#fff1d1', gold:'#e5b969', crimson:'#ac172e', land:'#243549' };
const xml = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt = n => Number(n.toFixed(2));
const attr = s => xml(s);
function hash(s) { let h=2166136261; for(const c of String(s)) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; }
function seeded(seed) { let s=hash(seed); return ()=> { s=(Math.imul(1664525,s)+1013904223)>>>0; return s/4294967296; }; }
export function mercator(lon,lat) { return [R*lon*Math.PI/180,R*Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))]; }
export function makeProjection(bounds, field=FIELD) {
  const [x0,y0]=mercator(bounds.west,bounds.south),[x1,y1]=mercator(bounds.east,bounds.north);
  const scale=Math.min(field.width/(x1-x0),field.height/(y1-y0));
  const offsetX=field.x+(field.width-(x1-x0)*scale)/2;
  const offsetY=field.y+(field.height-(y1-y0)*scale)/2;
  const project=(lon,lat)=> {const [x,y]=mercator(lon,lat);return [offsetX+(x-x0)*scale,offsetY+(y1-y)*scale];};
  return {project,scale,bounds,field,offsetX,offsetY};
}
const pointOf = p => [Number(p.lon ?? p.longitude),Number(p.lat ?? p.latitude)];
const length = line => line.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-line[i][0],p[1]-line[i][1]),0);
const area = ring => Math.abs(ring.reduce((a,p,i)=>{const q=ring[(i+1)%ring.length];return a+p[0]*q[1]-q[0]*p[1];},0))/2;
const boundsOf = pts => ({x:Math.min(...pts.map(p=>p[0])),y:Math.min(...pts.map(p=>p[1])),right:Math.max(...pts.map(p=>p[0])),bottom:Math.max(...pts.map(p=>p[1]))});
function inField(b,pad=30) { return b.right>=FIELD.x-pad&&b.x<=FIELD.x+FIELD.width+pad&&b.bottom>=FIELD.y-pad&&b.y<=FIELD.y+FIELD.height+pad; }
const pathOf = (points, close=false) => points.map((p,i)=>(i?'L':'M')+fmt(p[0])+','+fmt(p[1])).join('')+(close?'Z':'');
function pathsOf(rings) {return rings.map(r=>pathOf(r,true)).join('');}
function midPoint(line) {
  const target=length(line)/2;let d=0;
  for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],s=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(d+s>=target){const t=(target-d)/s;return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,angle:Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI};}d+=s;}
  return {x:line[0][0],y:line[0][1],angle:0};
}
function rectOverlap(a,b) { return Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)); }
function distancePointRect(p,b) { return Math.hypot(Math.max(b.x-p.x,0,p.x-b.x-b.w),Math.max(b.y-p.y,0,p.y-b.y-b.h)); }
function wrap(s,max=22) {
  const result=[];let current='',n=0;
  for(const word of String(s).split(/(?<=[\u3000-\u9fff\uff00-\uffef])|\s+/u)){
    const units=[...word].reduce((a,c)=>a+(/[\u3000-\u9fff\uff00-\uffef]/u.test(c)?1:0.55),0);
    if(n+units>max&&current){result.push(current.trim());current='';n=0;}
    current+=(current&&!/[\u3000-\u9fff\uff00-\uffef]$/u.test(current)?' ':'')+word;n+=units;
  }
  if(current) result.push(current.trim());return result;
}
function formatScale(m) {return m>=1000?(m/1000)+' km':m+' m';}
function textWidth(s,size=20,fontFamily=null) {
  if(fontMeasure){fontMeasure.font=fontFamily?`${size}px "${fontFamily}"`:(size===22?'700 22px "Noto Serif CJK JP"':`${size}px "Noto Sans"`);return fontMeasure.measureText(String(s)).width;}
  return [...String(s)].reduce((a,c)=>a+(/[\u3000-\u9fff\uff00-\uffef]/u.test(c)?size:size*.54),0);
}
function textMetrics(s,size,fontFamily=null){
  if(!fontMeasure)return {width:textWidth(s,size,fontFamily),ascent:size,descent:size*.25};
  fontMeasure.font=fontFamily?`${size}px "${fontFamily}"`:(size===22?'700 22px "Noto Serif CJK JP"':`${size}px "Noto Sans"`);
  const m=fontMeasure.measureText(String(s));return {width:m.width,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent};
}
function wrapPixels(text,maxWidth,size,fontFamily=null){
  const isJapanese=/[\u3000-\u9fff\uff00-\uffef]/u.test(text);
  const tokens=isJapanese?[...String(text)]:String(text).split(/\s+/);
  const lines=[];let current='';
  for(const token of tokens){const next=current+(current&&!isJapanese?' ':'')+token;
    if(current&&textWidth(next,size,fontFamily)>maxWidth){lines.push(current);current=token;}else current=next;
  }
  if(current)lines.push(current);return lines;
}
function containsPoint(rings,x,y){let inside=false;for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
}return inside;}

function definitions() {return `<defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#061326"/><stop offset="1" stop-color="#102c43"/></linearGradient>
 <linearGradient id="land" x2="0.7" y2="1"><stop stop-color="#2b3c52"/><stop offset="1" stop-color="#1c2a3c"/></linearGradient>
 <linearGradient id="roof" x2="0.7" y2="1"><stop stop-color="#e4e6e3"/><stop offset="0.4" stop-color="#b8c5cc"/><stop offset="1" stop-color="#8094a6"/></linearGradient>
 <linearGradient id="label" x2="0" y2="1"><stop stop-color="#fff5dc"/><stop offset="1" stop-color="#f3d9a6"/></linearGradient>
 <linearGradient id="water" x2="0.8" y2="1"><stop stop-color="#123d59"/><stop offset="1" stop-color="#082a44"/></linearGradient>
 <radialGradient id="marketGlow"><stop stop-color="#ffc761" stop-opacity=".6"/><stop offset=".4" stop-color="#f6ac40" stop-opacity=".17"/><stop offset="1" stop-color="#e6b153" stop-opacity="0"/></radialGradient>
 <filter id="labelShadow" x="-20%" y="-30%" width="145%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000b18" flood-opacity=".75"/></filter>
 <filter id="spriteShadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="3" dy="5" stdDeviation="3" flood-color="#061526" flood-opacity=".55"/></filter>
 <pattern id="waterShimmer" width="43" height="27" patternUnits="userSpaceOnUse"><path d="M4 6h13M25 19h8M12 25h5" stroke="#81b5cf" stroke-width=".7" opacity=".16"/></pattern>
 <clipPath id="mapClip"><rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" rx="12"/></clipPath>
 </defs>`;}

function drawGround(features,proj,city) {
  const water=[],parks=[],plazas=[],roads=[],rails=[],buildings=[],roadNames=[];
  const warmLights=[];
  for(const f of features){
    const rings=f.rings?.map(r=>r.map(p=>proj.project(...p))),line=f.line?.map(p=>proj.project(...p));
    const pts=rings?.flat()??line??[];if(pts.length<2)continue;
    const b=boundsOf(pts);if(!inField(b))continue;
    const t=f.tags??{},rand=seeded(f.id);
    if(f.kind==='water'&&rings){const d=pathsOf(rings);water.push(`<path d="${d}" fill="url(#water)" fill-rule="evenodd" stroke="#8aa9b5" stroke-width="1.2"/><path d="${d}" fill="url(#waterShimmer)" fill-rule="evenodd"/>`);}
    if(f.kind==='park'&&rings){const d=pathsOf(rings);parks.push(`<path d="${d}" fill="#284c4e" fill-rule="evenodd" stroke="#617f7b" stroke-width=".7"/>`);
      // Tiny snow-covered trees are decoration on actual park polygons, not new geography.
      if(area(rings[0])>500){const cx=(b.x+b.right)/2,cy=(b.y+b.bottom)/2;parks.push(`<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${Math.min(18,Math.sqrt(area(rings[0]))/10)}" fill="#a8c0bd" opacity=".12"/>`);}}
    if(f.kind==='plaza'&&rings){plazas.push(`<path d="${pathsOf(rings)}" fill="${t['area:highway']&&t['area:highway']!=='pedestrian'?'#9ca8af':'#b8ab92'}" fill-rule="evenodd" stroke="#cfd3cc" stroke-width=".65"/>`);}
    if(f.kind==='waterline'&&line){let w=Number.parseFloat(t.width)||({river:35,canal:9,stream:3}[t.waterway]||3);w=Math.max(1.2,w*proj.scale/Math.cos((city.center_lat??51)*Math.PI/180));
      water.unshift(`<path d="${pathOf(line)}" fill="none" stroke="#163e56" stroke-width="${fmt(w)}" stroke-linecap="round"/>`);}
    if(f.kind==='rail'&&line&&!t.tunnel){rails.push(`<path d="${pathOf(line)}" fill="none" stroke="#a0afb4" opacity=".48" stroke-width="1.2" stroke-dasharray="5 3"/>`);}
    if(f.kind==='road'&&line){
      const klass=t.highway;if(['proposed','construction','steps','platform'].includes(klass))continue;
      const physical={motorway:17,trunk:15,primary:13,secondary:11,tertiary:9,residential:7,unclassified:7,service:4,living_street:6,pedestrian:10,footway:2.5,path:2,cycleway:2.5}[klass]??4;
      const min={primary:2.5,secondary:2,tertiary:1.6,pedestrian:2,residential:1}[klass]??.6;
      const w=Math.min(22,Math.max(min,physical*proj.scale/Math.cos((city.center_lat??51)*Math.PI/180)));
      const color=klass==='pedestrian'?'#d7c5a5':(['primary','secondary','trunk'].includes(klass)?'#b9c3c4':'#91a2ae');
      const d=pathOf(line),tunnel=t.tunnel&&t.tunnel!=='no';
      roads.push(`<path d="${d}" fill="none" stroke="#172a3d" stroke-width="${fmt(w+2)}" stroke-linejoin="round" stroke-linecap="round" opacity="${tunnel?.2:.8}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${fmt(w)}" stroke-linejoin="round" stroke-linecap="round" opacity="${tunnel?.25:.84}"/>`);
      if(w>6&&!tunnel)roads.push(`<path d="${d}" fill="none" stroke="#f2f0db" stroke-opacity=".25" stroke-width=".7"/>`);
      if(!tunnel&&['pedestrian','living_street'].includes(klass)&&length(line)>30){
        let next=9,run=0;
        for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dist=Math.hypot(b[0]-a[0],b[1]-a[1]);
          while(next<run+dist){const q=(next-run)/dist,x=a[0]+(b[0]-a[0])*q,y=a[1]+(b[1]-a[1])*q;
            warmLights.push(`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="3" fill="#edb45f" opacity=".1"/><circle cx="${fmt(x)}" cy="${fmt(y)}" r=".75" fill="#ffe3a2" opacity=".8"/>`);next+=25;}run+=dist;
        }
      }
      if(t.name&&length(line)>110&&!tunnel&&!['service','footway','path','cycleway','steps'].includes(klass))roadNames.push({name:t.name,line,priority:['pedestrian','primary','secondary','tertiary'].includes(klass)?2:1});
    }
    if(f.kind==='building'&&rings){
      const a=area(rings[0]);if(a<1.4)continue;
      // City-scale views can retain tiny true footprints without costly subpixel walls.
      // This is an explicit per-city rendering option; geography is never simplified.
      if(a<(city.rendering?.min_extrusion_area_px??0)){
        buildings.push({y:b.bottom,svg:`<path d="${pathsOf(rings)}" fill="#b8c5cc" fill-rule="evenodd" stroke="#e1e7e5" stroke-opacity=".45" stroke-width=".35"/>`});
        continue;
      }
      const height=Math.min(55,Number.parseFloat(t.height)||(Number.parseFloat(t['building:levels'])||3)*3.2);
      // Height is a restrained visual extrusion; the ground footprint is unchanged.
      const lift=Math.min(19,Math.max(1.3,height*proj.scale*.4));
      const shift=-lift*.22;
      const roofRings=rings.map(r=>r.map(([x,y])=>[x+shift,y-lift]));
      const base=pathsOf(rings),roof=pathsOf(roofRings),walls=[];
      const warm=['#8c7151','#a67f54','#797178','#697e8b','#b58f5e'][hash(f.id)%5];
      const r=rings[0];
      for(let i=1;i<r.length;i++){
        const p=r[i-1],q=r[i];if(q[0]<p[0])continue;
        walls.push(`<path d="${pathOf([p,q,[q[0]+shift,q[1]-lift],[p[0]+shift,p[1]-lift]],true)}" fill="${warm}" stroke="#273345" stroke-width=".3"/>`);
        const edge=Math.hypot(q[0]-p[0],q[1]-p[1]);
        if(edge>9&&lift>3.5){for(let j=4;j<edge-2;j+=5){const x=p[0]+(q[0]-p[0])*j/edge+shift*.5,y=p[1]+(q[1]-p[1])*j/edge-lift*.45;
          if(rand()>.12)walls.push(`<rect x="${fmt(x)}" y="${fmt(y)}" width="1.8" height="${fmt(Math.min(3,lift*.32))}" fill="#ffd586" opacity="${fmt(.7+rand()*.28)}"/>`);}}
      }
      buildings.push({y:b.bottom,svg:`<path d="${base}" transform="translate(2 3)" fill="#071829" opacity=".5"/>${walls.join('')}<path d="${roof}" fill="url(#roof)" fill-rule="evenodd" stroke="#e1e7e5" stroke-opacity=".55" stroke-width=".55"/>`});
    }
  }
  return {svg:`<rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" fill="url(#land)"/>${parks.join('')}${water.join('')}${plazas.join('')}${roads.join('')}${rails.join('')}${warmLights.join('')}${buildings.sort((a,b)=>a.y-b.y).map(b=>b.svg).join('')}`,roadNames};
}

function getSprite(index,id){
  if(!id)return null;
  if(Array.isArray(index?.sprites))return index.sprites.find(s=>s.id===id);
  const found=index?.sprites?.[id]??index?.[id]??null;
  return found&&typeof found==='object'?{...found,id}:found;
}
const spriteId = id => 'sprite-'+String(id).replaceAll(/[^a-zA-Z0-9_-]/g,'-');
const atlasDataCache=new Map();
function spriteDefinitions(index,embedded,usedIds=null){
  const sprites=index?.sprites??{},defs=[],atlases=new Map();
  for(const [id,s] of Object.entries(sprites)){
    if(usedIds&&!usedIds.has(id))continue;
    if(!s.atlas||!s.crop||!fs.existsSync(s.atlas))continue;
    const key='atlas-'+hash(s.atlas),c=s.crop;
    if(embedded&&s._pngData){
      defs.push(`<symbol id="${spriteId(id)}" viewBox="0 0 ${c.width} ${c.height}" preserveAspectRatio="xMidYMax meet"><image xlink:href="${s._pngData}" width="${c.width}" height="${c.height}"/></symbol>`);
      continue;
    }
    if(!atlases.has(s.atlas)){
      let href='/'+s.atlas.replace(/^\//,'');
      if(embedded){if(!atlasDataCache.has(s.atlas))atlasDataCache.set(s.atlas,'data:image/webp;base64,'+fs.readFileSync(s.atlas).toString('base64'));href=atlasDataCache.get(s.atlas);}
      atlases.set(s.atlas,key);
      defs.push(`<image id="${key}" xlink:href="${attr(href)}" width="${s.atlas_width??(index.grid?.columns??4)*c.width}" height="${s.atlas_height??(index.grid?.rows??3)*c.height}"/>`);
    }
    defs.push(`<symbol id="${spriteId(id)}" viewBox="0 0 ${c.width} ${c.height}" preserveAspectRatio="xMidYMax meet"><use xlink:href="#${key}" x="${-c.left}" y="${-c.top}"/></symbol>`);
  }
  return '<defs>'+defs.join('')+'</defs>';
}
function spriteImage(sprite,x,y,w,h,embedded=false){
  if(!sprite)return '';
  if(sprite.atlas&&sprite.crop)return `<use xlink:href="#${spriteId(sprite.id)}" x="${fmt(x-w/2)}" y="${fmt(y-h)}" width="${fmt(w)}" height="${fmt(h)}"/>`;
  const file=typeof sprite==='string'?sprite:(sprite.path??sprite.file??sprite.src);
  if(!file||!fs.existsSync(file))return '';
  let href=file;
  if(embedded){const ext=path.extname(file).toLowerCase();href=sprite._pngData??('data:image/'+(ext==='.webp'?'webp':'png')+';base64,'+fs.readFileSync(file).toString('base64'));}
  return `<image xlink:href="${attr(href)}" x="${fmt(x-w/2)}" y="${fmt(y-h)}" width="${fmt(w)}" height="${fmt(h)}" preserveAspectRatio="xMidYMax meet"/>`;
}

function layoutLabels(pins,language,obstacles=[]){
  const selected=[];
  // Crowded points first; every candidate preserves an explicit geographic leader.
  const ordered=[...pins].sort((a,b)=>{
    const crowded=p=>pins.reduce((n,q)=>n+(Math.hypot(p.x-q.x,p.y-q.y)<180?1:0),0);
    return crowded(b)-crowded(a)||a.number-b.number;
  });
  for(const pin of ordered){
    const name=language==='ja'?(pin.short_ja??pin.name_ja):(pin.short_en??pin.name_en??pin.name_de);
    const explicitLines=pin[`title_lines_${language}`];
    if(explicitLines&&(!Array.isArray(explicitLines)||!explicitLines.length||explicitLines.some(s=>typeof s!=='string'||!s.trim()||textWidth(s,22)>264)||explicitLines.join('').normalize('NFC').replace(/\s/gu,'')!==String(name).normalize('NFC').replace(/\s/gu,'')))throw new Error('Invalid explicit title line breaks: '+pin.id+' '+language);
    const lines=explicitLines??wrapPixels(name,264,22);
    const de=wrapPixels(pin.short_de??pin.name_de,264,15);
    const w=Math.max(234,Math.min(332,Math.max(...lines.map(s=>textWidth(s,22)),...de.map(s=>textWidth(s,15)))+58));
    const h=32+lines.length*25+de.length*18;
    const candidates=[];
    for(const radius of [65,110,175,250,330,430]){
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,dx=Math.cos(a)*radius,dy=Math.sin(a)*radius;
        let x=pin.x+dx+(dx>=0?10:-w-10),y=pin.y+dy-h/2;
        x=Math.min(FIELD.x+FIELD.width-w-16,Math.max(FIELD.x+16,x));
        y=Math.min(FIELD.y+FIELD.height-h-28,Math.max(FIELD.y+18,y));
        const box={x,y,w,h};
        let cost=Math.hypot(x+w/2-pin.x,y+h/2-pin.y)*.18;
        for(const other of selected)cost+=rectOverlap({...box,x:x-12,y:y-12,w:w+24,h:h+24},other.box)*8;
        for(const p of pins)if(distancePointRect(p,box)<31)cost+=25000;
        for(const o of obstacles)cost+=rectOverlap(box,o)*.35;
        cost+=(y<FIELD.y+30?15:0);
        candidates.push({box,cost});
      }
    }
    candidates.sort((a,b)=>a.cost-b.cost);
    const box=candidates[0].box;
    selected.push({pin,box,lines,de,cost:candidates[0].cost});
  }
  return selected;
}

function drawLabels(labels,language){
  const leaders=[],boxes=[];
  for(const {pin,box,lines,de}of labels){
    const {x,y,w,h}=box,tx=Math.max(x+12,Math.min(x+w-12,pin.x)),ty=Math.max(y+8,Math.min(y+h-8,pin.y));
    leaders.push(`<path d="M${fmt(pin.x)},${fmt(pin.y)}L${fmt(tx)},${fmt(ty)}" stroke="#061323" stroke-width="4.8" fill="none"/><path d="M${fmt(pin.x)},${fmt(pin.y)}L${fmt(tx)},${fmt(ty)}" stroke="#f6d897" stroke-width="2" fill="none"/>`);
    const color=pin.season_status_on_checked_date==='ended'?'#6c737b':PALETTE.crimson;
    boxes.push(`<g filter="url(#labelShadow)"><rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${h}" rx="10" fill="url(#label)" stroke="#d7a348" stroke-width="2"/><rect x="${fmt(x+4)}" y="${fmt(y+4)}" width="${fmt(w-8)}" height="${h-8}" rx="7" fill="none" stroke="#fff8e6" stroke-width="1"/></g><circle cx="${fmt(x+24)}" cy="${fmt(y+25)}" r="16" fill="${color}" stroke="#fff6df" stroke-width="1.4"/><text x="${fmt(x+24)}" y="${fmt(y+32)}" text-anchor="middle" font-size="21" font-weight="700" fill="#fff7de">${pin.number}</text>`);
    lines.forEach((s,i)=>boxes.push(`<text x="${fmt(x+48)}" y="${fmt(y+28+i*25)}" font-family="Noto Serif CJK JP,serif" font-size="22" font-weight="700" fill="#29231c">${xml(s)}</text>`));
    de.forEach((s,i)=>boxes.push(`<text x="${fmt(x+48)}" y="${fmt(y+31+lines.length*25+i*18)}" font-family="Noto Sans, sans-serif" font-size="15" fill="#493e30">${xml(s)}</text>`));
    if(pin.season_status_on_checked_date==='ended')boxes.push(`<text x="${fmt(x+w-9)}" y="${fmt(y+h-7)}" text-anchor="end" font-size="11" fill="#5b5b5b">${language==='ja'?'終了':'Ended'}</text>`);
  }
  return {leaders:leaders.join(''),boxes:boxes.join('')};
}

// Supplemental sights retain independent geographic anchors and never become
// numbered markets. Their smaller blue cards yield to every numbered marker.
function layoutSupplementalLabels(points,language,pins,primaryLabels,obstacles){
  const selected=[];
  for(const pin of points){
    const title=language==='ja'?pin.name_ja:(pin.name_en??pin.name_de);
    const lines=wrapPixels(title,255,17,'Noto Sans CJK JP'),de=wrapPixels(pin.name_de,255,13,'Noto Sans CJK JP');
    const w=Math.max(160,Math.max(...lines.map(s=>textWidth(s,17,'Noto Sans CJK JP')),...de.map(s=>textWidth(s,13,'Noto Sans CJK JP')))+24);
    const h=14+lines.length*21+de.length*17,candidates=[];
    for(const radius of [35,65,100,150,210,280,360])for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,dx=Math.cos(angle)*radius,dy=Math.sin(angle)*radius;
      const x=Math.max(FIELD.x+14,Math.min(FIELD.x+FIELD.width-w-14,pin.x+dx+(dx>=0?8:-w-8)));
      const y=Math.max(FIELD.y+14,Math.min(FIELD.y+FIELD.height-h-28,pin.y+dy-h/2));
      const box={x,y,w,h},padded={x:x-7,y:y-7,w:w+14,h:h+14};
      if([...primaryLabels,...selected].some(l=>rectOverlap(padded,l.box)>0))continue;
      if([...pins,...points].some(p=>distancePointRect(p,box)<(p.radius??4)+10))continue;
      let cost=Math.hypot(x+w/2-pin.x,y+h/2-pin.y)*.3;
      for(const obstacle of obstacles)cost+=rectOverlap(box,obstacle)*.6;
      candidates.push({box,cost});
    }
    candidates.sort((a,b)=>a.cost-b.cost);
    if(!candidates.length)throw new Error('No unobstructed supplemental label position: '+pin.id);
    selected.push({pin,box:candidates[0].box,lines,de,cost:candidates[0].cost});
  }
  return selected;
}
function drawSupplementalLabels(labels){
  const leaders=[],anchors=[],boxes=[];
  for(const {pin,box,lines,de}of labels){
    const {x,y,w,h}=box,tx=Math.max(x+8,Math.min(x+w-8,pin.x)),ty=Math.max(y+8,Math.min(y+h-8,pin.y));
    leaders.push(`<path d="M${fmt(pin.x)},${fmt(pin.y)}L${fmt(tx)},${fmt(ty)}" stroke="#071b2c" stroke-width="3.8" fill="none"/><path d="M${fmt(pin.x)},${fmt(pin.y)}L${fmt(tx)},${fmt(ty)}" stroke="#ead6a5" stroke-width="1.5" fill="none"/>`);
    anchors.push(`<circle cx="${fmt(pin.x)}" cy="${fmt(pin.y)}" r="3.5" fill="#ffedc5" stroke="#18374d" stroke-width="1.3"/>`);
    boxes.push(`<g filter="url(#labelShadow)"><rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${h}" rx="7" fill="#17394d" stroke="#d7ba79" stroke-width="1.4"/></g>`);
    lines.forEach((s,i)=>boxes.push(`<text x="${fmt(x+12)}" y="${fmt(y+21+i*21)}" font-family="Noto Sans CJK JP,sans-serif" font-size="17" fill="#fff1cd">${xml(s)}</text>`));
    de.forEach((s,i)=>boxes.push(`<text x="${fmt(x+12)}" y="${fmt(y+22+lines.length*21+i*17)}" font-family="Noto Sans CJK JP,sans-serif" font-size="13" fill="#dae7ed">${xml(s)}</text>`));
  }
  return {leaders:leaders.join(''),anchors:anchors.join(''),boxes:boxes.join('')};
}

function sizePins(pins){
  for(const p of pins){
    const nearest=pins.reduce((d,q)=>p===q?d:Math.min(d,Math.hypot(p.x-q.x,p.y-q.y)),Infinity);
    const compact=nearest<26.3;
    p.radius=compact?(nearest-2)/2:12;
    p.stroke_width=compact?1.2:2.3;
    p.halo_radius=compact?p.radius+.5:16;
    p.font_size=compact?9:15;
    p.text_offset_y=compact?3:5;
    if(p.radius<5)throw new Error('Venue pins are too close for readable exact-coordinate markers: '+p.id);
  }
}
function drawPins(pins){return pins.map(p=>`<circle cx="${fmt(p.x)}" cy="${fmt(p.y)}" r="${fmt(p.halo_radius)}" fill="#061629" opacity=".8"/><circle cx="${fmt(p.x)}" cy="${fmt(p.y)}" r="${fmt(p.radius)}" fill="${p.season_status_on_checked_date==='ended'?'#69717a':PALETTE.crimson}" stroke="#fff4d8" stroke-width="${p.stroke_width}"/><text x="${fmt(p.x)}" y="${fmt(p.y+p.text_offset_y)}" text-anchor="middle" font-size="${p.font_size}" font-weight="700" fill="#fff8e6">${p.number}</text>`).join('');}

function streetLabels(names,pins,labels){
  const selected=[],seen=new Set();
  for(const n of [...names].sort((a,b)=>b.priority-a.priority||length(b.line)-length(a.line))){
    if(seen.has(n.name)||selected.length>=12)continue;
    const p=midPoint(n.line),w=textWidth(n.name,14),box={x:p.x-w/2,y:p.y-9,w,h:20};
    if(box.x<FIELD.x+10||box.x+w>FIELD.x+FIELD.width-10||box.y<FIELD.y+12||box.y>FIELD.y+FIELD.height-25)continue;
    if(labels.some(l=>rectOverlap(box,l.box)>0)||pins.some(q=>distancePointRect(q,box)<34)||selected.some(q=>rectOverlap(box,q.box)>0))continue;
    let angle=p.angle;if(angle>90)angle-=180;if(angle<-90)angle+=180;
    selected.push({box,svg:`<text x="${fmt(p.x)}" y="${fmt(p.y)}" text-anchor="middle" transform="rotate(${fmt(angle)} ${fmt(p.x)} ${fmt(p.y)})" font-family="Noto Sans,sans-serif" font-size="14" font-weight="600" fill="#e6eced" stroke="#162c42" stroke-width="3.5" paint-order="stroke">${xml(n.name)}</text>`});seen.add(n.name);
  }
  return selected.map(x=>x.svg).join('');
}

export function renderMap(city,geometry,sprites={},language='ja',embedded=false){
  const cid=city.id??city.city,viewBounds=city.rendering?.viewport_bounds??geometry.bounds,sourceBounds=geometry.bounds;
  if(viewBounds.west<sourceBounds.west||viewBounds.east>sourceBounds.east||viewBounds.south<sourceBounds.south||viewBounds.north>sourceBounds.north)throw new Error('View extends beyond the fetched OSM geography: '+cid);
  const proj=makeProjection(viewBounds);
  city={...city,center_lat:(viewBounds.north+viewBounds.south)/2};
  const pins=city.venues.map(v=>{const [lon,lat]=pointOf(v),[x,y]=proj.project(lon,lat);if(!Number.isFinite(x)||!Number.isFinite(y))throw new Error('invalid venue '+v.id);return {...v,x,y,lat,lon};});
  const secondaryPins=city.venues.flatMap(v=>(v.secondary_anchors??[]).map((a,i)=>{const [lon,lat]=pointOf(a),[x,y]=proj.project(lon,lat);return {...a,id:(v.id??v.number)+'-secondary-'+(i+1),number:v.number,x,y,lat,lon};}));
  const supplementalPlaces=(city.supplemental_places??[]).map(p=>{const [lon,lat]=pointOf(p),[x,y]=proj.project(lon,lat);
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<FIELD.x||x>FIELD.x+FIELD.width||y<FIELD.y||y>FIELD.y+FIELD.height)throw new Error('Supplemental sight outside immutable OSM extent: '+cid+' '+p.id);
    return {...p,x,y,lat,lon};});
  sizePins([...pins,...secondaryPins]);
  for(const p of pins){if(p.x<FIELD.x||p.x>FIELD.x+FIELD.width||p.y<FIELD.y||p.y>FIELD.y+FIELD.height)throw new Error('venue outside immutable OSM extent: '+cid+' '+p.number);}
  const ground=drawGround(geometry.features,proj,city);
  const art=[],obstacles=[],usedSprites=new Set();
  const pine=getSprite(sprites,'snow-pines');
  if(pine){
    const occupied=new Set();
    for(const f of geometry.features)if(f.kind==='road'&&f.line){
      const l=f.line.map(p=>proj.project(...p));
      for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
        for(let n=0;n<=d;n+=7){const t=d?n/d:0,x=Math.floor((a[0]+(b[0]-a[0])*t)/8),y=Math.floor((a[1]+(b[1]-a[1])*t)/8);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)occupied.add((x+dx)+','+(y+dy));}
      }
    }
    const water=geometry.features.filter(f=>f.kind==='water'&&f.rings).map(f=>f.rings.map(r=>r.map(p=>proj.project(...p))));
    let treeCount=0;
    for(const f of geometry.features.filter(f=>f.kind==='park'&&f.rings)){
      const rings=f.rings.map(r=>r.map(p=>proj.project(...p))),b=boundsOf(rings.flat()),random=seeded(f.id+'trees');
      for(let y=Math.max(FIELD.y+50,b.y);y<Math.min(FIELD.y+FIELD.height,b.bottom)&&treeCount<130;y+=32){
        for(let x=Math.max(FIELD.x+15,b.x);x<Math.min(FIELD.x+FIELD.width-15,b.right)&&treeCount<130;x+=32){
          const xx=x+random()*11,yy=y+random()*11;
          if(!containsPoint(rings,xx,yy)||occupied.has(Math.floor(xx/8)+','+Math.floor(yy/8))||water.some(r=>containsPoint(r,xx,yy)))continue;
          if([...pins,...secondaryPins].some(p=>Math.hypot(xx-p.x,yy-p.y)<45))continue;
          const h=32+random()*13;art.push({y:yy,svg:spriteImage(pine,xx,yy,h*.95,h,embedded)});treeCount++;
        }
      }
    }
    if(treeCount)usedSprites.add(pine.id);
  }
  const assignments=[...(city.landmarks??sprites.cities?.[cid]?.landmarks??[]),...supplementalPlaces.filter(p=>p.sprite)];
  for(const landmark of assignments){
    const [lon,lat]=pointOf(landmark);if(!Number.isFinite(lon)||!Number.isFinite(lat))continue;
    const [x,y]=proj.project(lon,lat),w=landmark.w??landmark.width??135,h=landmark.h??landmark.height??145;
    const sprite=getSprite(sprites,landmark.sprite??landmark.sprite_id??landmark.id);
    if(sprite){usedSprites.add(sprite.id);art.push({y,svg:spriteImage(sprite,x,y,w,h,embedded)});obstacles.push({x:x-w/2,y:y-h,w,h});}
  }
  for(const pin of [...pins,...secondaryPins]){
    art.push({y:pin.y-2,svg:`<ellipse cx="${fmt(pin.x)}" cy="${fmt(pin.y+6)}" rx="64" ry="34" fill="url(#marketGlow)"/>`});
    const sprite=getSprite(sprites,pin.sprite??'market-huts')??getSprite(sprites,'duesseldorf-huts');
    if(sprite){usedSprites.add(sprite.id);const w=86,h=57;art.push({y:pin.y+15,svg:spriteImage(sprite,pin.x+20,pin.y+22,w,h,embedded)});}
  }
  const labels=layoutLabels(pins,language,[...obstacles,...secondaryPins.map(p=>({x:p.x-30,y:p.y-30,w:60,h:60})),...supplementalPlaces.map(p=>({x:p.x-18,y:p.y-18,w:36,h:36}))]),labelSvg=drawLabels(labels,language);
  const supplementalLabels=layoutSupplementalLabels(supplementalPlaces,language,[...pins,...secondaryPins],labels,obstacles),supplementalSvg=drawSupplementalLabels(supplementalLabels);
  const rng=seeded(cid+'snow'),snow=[];
  for(let i=0;i<230;i++){const x=18+rng()*1404,y=12+rng()*1068,r=.35+rng()*1.25;snow.push(`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r)}" fill="#d5e6f4" opacity="${fmt(.15+rng()*.52)}"/>`);}
  const title=language==='ja'?(city.name_ja??cid):(city.name_en??city.name_de??cid);
  const subtitle=language==='ja'?'クリスマスマーケット マップ 2026':'Christmas Markets · 2026';
  const titleDe=city.name_de??city.name_en??cid;
  const legend=city[`map_legend_${language}`]??(language==='ja'?'主要会場の位置関係':'Main market locations');
  const revisionDate=city.map_revision_date??'2026-12-05';
  const foot=language==='ja'?'地理：© OpenStreetMap contributors（ODbL）  |  AI生成イラスト素材＋編集制作':'Geography: © OpenStreetMap contributors (ODbL)  |  AI-generated illustrations + editorial composition';
  const foot2=language==='ja'?'会場の範囲・出入口・最新の営業状況は、記事内の公式案内をご確認ください。':'Venue areas, entrances and current opening information: see the official sources linked in the guide.';
  const metersPerPx=Math.cos(city.center_lat*Math.PI/180)/proj.scale;
  const desired=140*metersPerPx;
  const scaleMeters=[20,50,100,200,500,1000,2000,5000].filter(x=>x<=desired).at(-1)??20;
  const barW=scaleMeters/metersPerPx,barX=FIELD.x+22,barY=FIELD.y+FIELD.height-23;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1440" height="1100" viewBox="0 0 1440 1100" role="img" aria-labelledby="map-title map-desc">
<title id="map-title">${xml(title+' '+subtitle)}</title><desc id="map-desc">${xml(legend)}. ${xml(foot)}. Every numbered marker is calculated from its audited latitude and longitude.</desc>
${definitions()}${spriteDefinitions(sprites,embedded,usedSprites)}<rect width="1440" height="1100" fill="url(#sky)"/>
<rect x="14" y="14" width="1412" height="1072" rx="20" fill="none" stroke="#d7ad60" stroke-width="1.5"/><rect x="20" y="20" width="1400" height="1060" rx="16" fill="none" stroke="#d7ad60" stroke-opacity=".3"/>
<rect x="38" y="29" width="318" height="37" rx="5" fill="#ffebbf"/><rect x="51" y="39" width="29" height="7" fill="#202020"/><rect x="51" y="46" width="29" height="7" fill="#b32e34"/><rect x="51" y="53" width="29" height="7" fill="#e2ad33"/><text x="91" y="56" font-family="Georgia,serif" font-size="25" font-weight="700" fill="#241f1a">J-Connect Germany</text>
<text x="40" y="103" font-family="Noto Serif CJK JP,Georgia,serif" font-size="33" font-weight="700" fill="#ffedc5">${xml(title)}</text><text x="40" y="137" font-family="Noto Serif CJK JP,Georgia,serif" font-size="27" fill="#ffedc5">${xml(subtitle)}</text>
<text x="735" y="77" font-family="Georgia,serif" font-size="29" font-weight="700" fill="#edcb8c">${xml(titleDe+' · Weihnachtsmärkte')}</text><text x="736" y="111" font-family="Noto Sans CJK JP,sans-serif" font-size="16" fill="#e0e6e9">${xml(legend)}</text>
<text x="1370" y="56" font-family="Georgia,serif" font-size="23" fill="#fff0c8" text-anchor="middle">N</text><path d="M1370 69l-12 44 12-10 12 10z" fill="#f0d496"/><path d="M1370 69v34l12 10z" fill="#bb8d44"/>
<g id="geographic-base" clip-path="url(#mapClip)">${ground.svg}</g>
<g id="decorative-illustrations" clip-path="url(#mapClip)">${art.sort((a,b)=>a.y-b.y).map(x=>x.svg).join('')}</g>
<g id="venue-labels" clip-path="url(#mapClip)" font-family="Noto Sans CJK JP,Noto Sans,sans-serif">${streetLabels(ground.roadNames,[...pins,...secondaryPins,...supplementalPlaces],[...labels,...supplementalLabels])}${supplementalSvg.leaders}${labelSvg.leaders}${supplementalSvg.anchors}${drawPins([...pins,...secondaryPins])}${labelSvg.boxes}${supplementalSvg.boxes}</g>
<g id="atmosphere" pointer-events="none">${snow.join('')}</g>
<rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" rx="12" fill="none" stroke="#e7bc6c" stroke-width="1.5"/>
<rect x="${barX-10}" y="${barY-28}" width="${Math.max(98,barW+20)}" height="42" rx="5" fill="#081c2e" opacity=".9"/><path d="M${barX} ${barY-3}v6m0-3h${fmt(barW)}m0-3v6" stroke="#f7edce" stroke-width="2"/><text x="${fmt(barX+barW/2)}" y="${barY-11}" text-anchor="middle" font-size="12" font-family="Noto Sans,sans-serif" fill="#f7edce">${formatScale(scaleMeters)}</text>
<text x="40" y="1024" font-family="Noto Sans CJK JP,Noto Sans,sans-serif" font-size="15" fill="#edf0e9">${xml(foot)}</text><text x="40" y="1050" font-family="Noto Sans CJK JP,Noto Sans,sans-serif" font-size="14" fill="#b9cbd6">${xml(foot2)}</text><text x="1390" y="1070" text-anchor="end" font-family="Noto Sans,sans-serif" font-size="12" fill="#e4c990">${xml(revisionDate.replaceAll('-','.'))}</text>
</svg>`;
  const verification={city:cid,language,projection:'EPSG:3857',north_up:true,geographic_bounds:viewBounds,source_geographic_bounds:sourceBounds,uniform_scale_px_per_mercator_m:proj.scale,geography_source:geometry.source,
    viewport:FIELD,canvas:SIZE,rendering:city.rendering??{},
    legend_text:legend,revision_date:revisionDate,
    pins:pins.map(p=>({number:p.number,id:p.id,lat:p.lat,lon:p.lon,x:p.x,y:p.y,radius:p.radius,stroke_width:p.stroke_width,halo_radius:p.halo_radius,font_size:p.font_size})),secondary_pins:secondaryPins.map(p=>({number:p.number,id:p.id,lat:p.lat,lon:p.lon,x:p.x,y:p.y,radius:p.radius,stroke_width:p.stroke_width,halo_radius:p.halo_radius,font_size:p.font_size})),
    text_measurement_method:fontMeasure?'Skia font metrics / @napi-rs/canvas':'estimated (SVG inspection only)',
    labels:labels.map(l=>({number:l.pin.number,...l.box,cost:l.cost,title_text:language==='ja'?(l.pin.short_ja??l.pin.name_ja):(l.pin.short_en??l.pin.name_en??l.pin.name_de),place_text:l.pin.short_de??l.pin.name_de,title_lines:l.lines,place_lines:l.de,
      text_padding_left:48,text_padding_right:10,
      text_measurements:[...l.lines.map((s,i)=>({kind:'title',text:s,font_size:22,font_family:'Noto Serif CJK JP',font_weight:700,...textMetrics(s,22),max_width:l.box.w-58,baseline_y:l.box.y+28+i*25})),...l.de.map((s,i)=>({kind:'place',text:s,font_size:15,font_family:'Noto Sans',font_weight:400,...textMetrics(s,15),max_width:l.box.w-58,baseline_y:l.box.y+31+l.lines.length*25+i*18}))]})),
    labels_outside_field:labels.filter(l=>l.box.x<FIELD.x||l.box.y<FIELD.y||l.box.x+l.box.w>FIELD.x+FIELD.width||l.box.y+l.box.h>FIELD.y+FIELD.height).map(l=>l.pin.number),
    text_overflows:labels.filter(l=>l.lines.some(s=>textWidth(s,22)>l.box.w-58+.01)||l.de.some(s=>textWidth(s,15)>l.box.w-58+.01)).map(l=>l.pin.number),
    overlaps:labels.flatMap((a,i)=>labels.slice(i+1).filter(b=>rectOverlap(a.box,b.box)>0).map(b=>[a.pin.number,b.pin.number]))};
  if(supplementalLabels.length)verification.supplemental_places=supplementalLabels.map(l=>({id:l.pin.id,lat:l.pin.lat,lon:l.pin.lon,x:l.pin.x,y:l.pin.y,
    coordinate_sources:l.pin.coordinate_sources??[l.pin.coordinate_source],sprite:l.pin.sprite??null,box:l.box,
    title_text:language==='ja'?l.pin.name_ja:(l.pin.name_en??l.pin.name_de),place_text:l.pin.name_de,title_lines:l.lines,place_lines:l.de,
    text_padding_left:12,text_padding_right:12,
    text_measurements:[...l.lines.map((s,i)=>({kind:'title',text:s,font_size:17,font_family:'Noto Sans CJK JP',font_weight:400,...textMetrics(s,17,'Noto Sans CJK JP'),max_width:l.box.w-24,baseline_y:l.box.y+21+i*21})),
      ...l.de.map((s,i)=>({kind:'place',text:s,font_size:13,font_family:'Noto Sans CJK JP',font_weight:400,...textMetrics(s,13,'Noto Sans CJK JP'),max_width:l.box.w-24,baseline_y:l.box.y+22+l.lines.length*21+i*17}))]}));
  return {svg,verification};
}

async function main(){
  const args=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,arr)=>{if(v.startsWith('--'))a.push([v.slice(2),arr[i+1]?.startsWith('--')?true:(arr[i+1]??true)]);return a;},[]));
  if(!args.venues)throw new Error('--venues <audited JSON> is required');
  if(!args['svg-only']&&!fontMeasure)throw new Error('Raster generation requires @napi-rs/canvas for verified font measurements');
  const document=JSON.parse(fs.readFileSync(args.venues,'utf8'));
  const sprites=args.sprites&&fs.existsSync(args.sprites)?JSON.parse(fs.readFileSync(args.sprites,'utf8')):{};
  // librsvg's embedded raster loaders are portable for PNG. Extract the exact
  // recorded atlas cells once, without an extra output file or new dependency.
  if(!args['svg-only']){
    const sharp=require('sharp');
    for(const s of Object.values(sprites.sprites??{})){
      if(s.atlas&&s.crop&&fs.existsSync(s.atlas))s._pngData='data:image/png;base64,'+(await sharp(s.atlas).extract(s.crop).png().toBuffer()).toString('base64');
      else if(s.path&&fs.existsSync(s.path))s._pngData='data:image/png;base64,'+(await sharp(s.path).png().toBuffer()).toString('base64');
    }
  }
  let cities=document.cities;if(args.cities)cities=cities.filter(c=>String(args.cities).split(',').includes(c.id??c.city));
  const out=args.out??'assets/images/events/christmas-maps-2026';
  const sourceOut=args['source-out']??'../research/final-map-rendered';
  const verificationOut=args['verification-out']??'content/christmas-maps/verification';
  const geometryDir=args.geometry??'content/christmas-maps/geometry';
  fs.mkdirSync(out,{recursive:true});fs.mkdirSync(sourceOut,{recursive:true});fs.mkdirSync(verificationOut,{recursive:true});
  const manifests=[];
  for(const city of cities){
    const id=city.id??city.city,geometryPath=path.join(geometryDir,id+'.osm.json');
    const geometry=JSON.parse(fs.existsSync(geometryPath)?fs.readFileSync(geometryPath,'utf8'):gunzipSync(fs.readFileSync(geometryPath+'.gz')).toString('utf8'));
    for(const lang of String(args.languages??'ja,en').split(',')){
      const renderStarted=performance.now();
      const result=renderMap(city,geometry,sprites,lang,false),filename=`${id}-christmas-map-2026-${lang}`;
      fs.writeFileSync(path.join(sourceOut,filename+'.svg'),result.svg);
      fs.writeFileSync(path.join(verificationOut,filename+'.verification.json'),JSON.stringify(result.verification,null,2)+'\n');
      if(result.verification.overlaps.length)throw new Error(id+' '+lang+' has overlapping label boxes: '+JSON.stringify(result.verification.overlaps));
      if(result.verification.labels_outside_field.length)throw new Error(id+' '+lang+' has out-of-field labels');
      if(result.verification.text_overflows.length)throw new Error(id+' '+lang+' has overwide label text');
      if(!args['svg-only']){
        const sharp=require('sharp');
        const embedded=renderMap(city,geometry,sprites,lang,true).svg;
        let bytes,quality=88;
        do{bytes=await sharp(Buffer.from(embedded),{density:72,limitInputPixels:false}).resize(1440,1100).webp({quality,effort:4}).toBuffer();quality-=4;}while(bytes.length>750000&&quality>=50);
        if(bytes.length>750000)throw new Error(filename+' exceeds 750 KB');
        fs.writeFileSync(path.join(out,filename+'.webp'),bytes);
        result.verification.asset={path:path.join(out,filename+'.webp'),sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,width:1440,height:1100};
        fs.writeFileSync(path.join(verificationOut,filename+'.verification.json'),JSON.stringify(result.verification,null,2)+'\n');
        if(args.png)await sharp(Buffer.from(embedded),{density:72,limitInputPixels:false}).resize(1440,1100).png().toFile(path.join(out,filename+'.png'));
        manifests.push({city:id,language:lang,path:path.join(out,filename+'.webp'),bytes:bytes.length,width:1440,height:1100,pins:result.verification.pins.length,quality:quality+4});
        console.log(JSON.stringify({...manifests.at(-1),render_seconds:Number(((performance.now()-renderStarted)/1000).toFixed(1))}));
      }
    }
  }
  if(manifests.length)fs.writeFileSync(args['manifest-out']??path.join(verificationOut,'manifest.json'),JSON.stringify(manifests,null,2)+'\n');
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname))main().catch(e=>{console.error(e);process.exitCode=1;});
