import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(new URL('../content/carnival/' + file + '.json', import.meta.url), 'utf8'));
const records = read('guides');
const rivers = read('geography');
export const carnivalGuide = slug => records[slug];

// Local equirectangular projection. Only the captions are displaced, never the positions.
function project(points){
 const mean=points.reduce((s,p)=>s+p[0],0)/points.length;
 const f=Math.cos(mean*Math.PI/180);
 const xs=points.map(p=>p[1]*f),ys=points.map(p=>p[0]);
 const west=Math.min(...xs),east=Math.max(...xs),south=Math.min(...ys),north=Math.max(...ys);
 const scale=Math.min(570/(east-west),336/(north-south));
 return ([lat,lon])=>[Math.round(420+(lon*f-(west+east)/2)*scale),Math.round(286- (lat-(north+south)/2)*scale)];
}

function renderArt(record,escape) {
  const pos = project(record.points);
  const region = record.id === 'nrw';
  const geometry = region ? Object.entries(rivers).map(([id,line]) => {
    const d = 'M' + line.map(pos).join('L');
    return id==='nrw' ? '<path d="'+d+'Z" fill="#227992" fill-opacity=".41" stroke="#fdde91" stroke-width="2.4"/>'
      : '<path d="'+d+'" stroke="#8feaff" fill="none" stroke-width="'+(id==='rhine'?6:3)+'" stroke-linecap="round" stroke-linejoin="round"/>';
  }).join('') : '';
  const leads=[], shapes=[];
  record.points.forEach((point,i)=>{
    const [x,y] = pos(point);
    const [cx,cy,label] = record.labels[i];
    const w=Math.max(138,Math.round(label.length*13.8+63));
    const dx=Math.abs(cx-x)>w/2?Math.sign(x-cx)*(w/2-24):0;
    leads.push(`<path d="M${x},${y} L${cx+dx},${cy}" stroke="#16223b" stroke-width="6"/><path d="M${x},${y} L${cx+dx},${cy}" stroke="#ffe8a6" stroke-width="3"/><circle cx="${x}" cy="${y}" r="6" fill="#e32044" stroke="#fff4c2" stroke-width="3"/>`);
    shapes.push(`<a href="#ks-${i+1}" aria-label="${i+1} · ${escape(point[2])}" transform="translate(${cx-w/2} ${cy})">
      <rect x="0" y="-25" width="${w}" height="54" rx="25" fill="#301b2c" opacity=".8"/>
      <rect class="ks-plaque" x="0" y="-28" width="${w}" height="52" rx="26" fill="#fff5d8" stroke="#edba64" stroke-width="3"/>
      <circle cx="24" cy="-2" r="22" fill="#b21139" stroke="#ffcf83" stroke-width="2"/>
      <text x="24" y="6" fill="white" font-size="25">${i+1}</text>
      <text x="${w/2+21}" y="6" fill="#152143" font-size="23" textLength="${w-62}" lengthAdjust="spacingAndGlyphs">${escape(label)}</text>
    </a>`);
  });
  return `<div class="ks-art">
    <svg class="ks-map" viewBox="0 0 840 560" xmlns="http://www.w3.org/2000/svg" aria-label="番号で見るカーニバルの見どころ">
      <g aria-hidden="true">
        <defs><radialGradient id="ks-vignette"><stop stop-color="#081630" stop-opacity=".73"/><stop offset="1" stop-color="#172456" stop-opacity=".2"/></radialGradient></defs>
        <rect width="840" height="560" fill="url(#ks-vignette)"/>
        ${geometry}
        <g transform="translate(788 45)" fill="#fff4d2"><path d="M0 -10 L12 23 0 16 -12 23Z"/><text y="-15" font-size="17">N</text></g>
        <path d="M22 22H72L63 43 72 63H22L31 43Z M409 22H459L450 43 459 63H409L420 43Z" fill="#b51138" stroke="#ebbf65" stroke-width="2"/>
        <rect x="44" y="12" width="393" height="48" rx="5" fill="#122746" stroke="#ffdf91" stroke-width="2"/>
        <text x="241" y="44" font-size="24" fill="#fff2c2" textLength="359" lengthAdjust="spacingAndGlyphs">${escape(record.city)} · KARNEVAL 2027</text>
        ${leads.join('')}
      </g>
      ${shapes.join('')}
    </svg>
  </div>`;
}

export function renderCarnival(record, {escape, imageAttributes, photoCredit}) {
  const region=record.id==='nrw';
  const maps=p=>'https://www.google.com/maps/search/?api=1&amp;query='+p[0]+'%2C'+p[1];
  const options=record.points.map((p,i)=>`<option value="${p[0]},${p[1]}">${i+1} · ${escape(p[2])}</option>`).join('');
  const cards=record.points.map((p,i)=>{
    const n=i+1;
    const badge=`<span class="ks-number">${n}</span>`;
    const card=record.cards?.[i];
    const title=`<strong>${escape(p[3])}</strong>`;
    const links=card?`<a href="/germany/ja/events/${card.slug}/" class="ks-read">都市ガイドを読む</a>`:'';
    const photo=card?`<figure><img ${imageAttributes(card.image,card.alt,'ks-photo')}><figcaption><details><summary>写真の出典</summary>${photoCredit(card.image)}</details></figcaption></figure>`:'';
    return `<section class="ks-point" id="ks-${n}" tabindex="-1">${photo}
    <div class="ks-copy"><div class="ks-name">${badge}${title}</div>
    <div class="ks-meta"><span>${escape(p[2])}</span><b>${escape(p[5])}</b></div>
    <p>${escape(p[6])}</p>
    <div class="ks-links">${links}<a href="${maps(p)}" aria-label="Google Maps · ${escape(p[2])}">Google マップ</a></div></div></section>`;
  }).join('\n');
  const attribution=region?` · © GeoBasis-DE / BKG (2021) · <a href="https://gdz.bkg.bund.de/index.php/default/verwaltungsgebiete-1-5-000-000-stand-01-01-vg5000-01-01.html">VG5000, vereinfacht</a> · <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a> · <a href="https://www.naturalearthdata.com/">Natural Earth</a>`:'';
  return `<div class="cologne-market-map ks-panel" data-cologne-map>
    <div class="cologne-map-switches" data-map-switches role="tablist" aria-label="会場マップの表示切り替え" hidden>
      <button type="button" role="tab" id="cologne-map-illustration-tab" aria-controls="cologne-map-illustration" aria-selected="true">イラストマップ</button>
      <button type="button" role="tab" id="cologne-map-google-tab" aria-controls="cologne-map-google" aria-selected="false" tabindex="-1">Google マップ</button>
    </div>
    <div id="cologne-map-illustration" role="tabpanel" aria-labelledby="cologne-map-illustration-tab">
      ${renderArt(record,escape)}
      <small><span>番号を選ぶと詳細へ移動します。点は位置の目安です。背景はAI生成のイメージで、行列の経路や実際の街並みとは異なります。</span>${attribution}</small>
    </div>
    <div id="cologne-map-google" class="cologne-map-google" role="tabpanel" aria-labelledby="cologne-map-google-tab" hidden>
      <label><span>表示する地点</span> <select data-ks-select>${options}</select></label>
      <div data-ks-frame></div>
      <a data-ks-link href="${maps(record.points[0])}">選んだ地点をGoogle マップで開く</a>
    </div>
  </div>
  <div class="ks-places ${region?'ks-cities':''}">${cards}</div>`;
}
