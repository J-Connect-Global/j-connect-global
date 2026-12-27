import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(new URL('../content/carnival/' + file + '.json', import.meta.url), 'utf8'));
const records = read('guides');
const spotPhotos = read('spot-photos');
const {maps: sheets} = read('parades');
export const carnivalGuide = slug => records[slug];

const titles = {
  "nrw": [
    "7都市の会場マップ",
    "番号を選ぶと、各都市の開催日と見どころに移動します。"
  ],
  "cologne": [
    "バラの月曜日｜例年のルート",
    "主催者が案内する通常のコースです。2月8日の最新情報は出発前にご確認ください。③ラーテナウ広場は11月の開幕日の関連スポットです。"
  ],
  "duesseldorf": [
    "2月8日（月）バラの月曜日",
    "①から出発し、ケーニヒスアレーの東側から旧市街へ。西側に戻った後、⑤で楽隊と徒歩のグループが解散します。"
  ],
  "kids": [
    "2月6日（土）子どもパレード",
    "ブルク広場から③と④を通って②へ。水路の東側を北上し、コルネリウス広場で解散します。"
  ],
  "beuel": [
    "ボンと周辺地区の4会場",
    "木曜は①ボイエル、日曜は②バート・ゴーデスベルクへ。月曜の中心街のルートは次の地図でご覧ください。"
  ],
  "bonn": [
    "2月8日（月）バラの月曜日",
    "トーマス・マン通りを出発。③ミュンスター広場や④旧市庁舎前を通り、ドロテーン通りで解散します。"
  ],
  "muenster": [
    "2月8日（月）バラの月曜日の新ルート",
    "①宮殿前の通りから②エギディー通り、③ルドゲリ通り、④市庁舎前を経て、宮殿前に戻ります。"
  ],
  "dortmund": [
    "バラの月曜日｜主催者の案内ルート",
    "赤線は山車のルートです。紫の破線は徒歩のグループと王子・王女の山車が②フリーデンス広場へ向かう区間です。③と④は別の催しの会場です。"
  ],
  "aachen": [
    "月曜のパレード｜2026年の参考ルート",
    "2027年2月8日のルートは未確定です。日曜の子どもパレードとは経路が異なります。"
  ],
  "moenchengladbach": [
    "火曜のパレード｜2026年の参考ルート",
    "2027年2月9日のルートは未確定です。④アプタイ市庁舎は木曜の行事の会場です。"
  ]
};

// Use the exact Web Mercator bounds of each basemap.de raster.
function point([lat,lon], {w,h,bbox:[left,bottom,right,top]}) {
  const x = 6378137 * Math.PI * lon / 180;
  const y = 6378137 * Math.log(Math.tan(Math.PI/4 + lat*Math.PI/360));
  return [Math.round(w*(x-left)/(right-left)), Math.round(h*(top-y)/(top-bottom))];
}

function renderSheet(id, record, escape) {
  const sheet = sheets[id];
  const {w,h,line,branch,pins,source} = sheet;
  const [title,description] = titles[id];
  const path = (points,extra='')=>{
    if (!points) return '';
    const d = 'M'+points.map(p=>point(p,sheet).join(',')).join(' L');
    return `<path class="ks-casing" d="${d}"/><path class="ks-line${extra}" d="${d}"/>`;
  };
  const labels = pins.map(n => {
    const [x,y] = point(record.points[n-1],sheet);
    const name = escape(record.labels[n-1][2]);
    return `<a href="#ks-${n}" aria-label="${n} · ${name}" data-x="${x}" data-y="${y}" data-name="${name}" transform="translate(${x} ${y})"><circle r="28" fill="#112e55" stroke="white" stroke-width="4"/><text fill="white" font-size="33" y="11" text-anchor="middle">${n}</text></a>`;
  }).join('');
  const key = pins.map(n=>`<a href="#ks-${n}"><span>${n}</span>${escape(record.labels[n-1][2])}</a>`).join('');
  return `<div class="ks-chart${w<h?' ks-portrait':''}">
    <div class="ks-title"><span>${escape(record.city)}</span><strong>${title}</strong></div>
    <div class="ks-layout">
      <div class="ks-map" style="aspect-ratio:${w}/${h}" data-sheet="${id}">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" tabindex="0" role="group" aria-label="${title}">
          <image href="/assets/images/events/karneval-2027/maps/${id}.webp" width="${w}" height="${h}"/>
          <g fill="none" stroke-linecap="round" stroke-linejoin="round">${path(line)}${path(branch,' ks-branch')}</g>
          <g class="ks-marks"></g>${labels}
        </svg>
        <div class="ks-tools" hidden>
          <button type="button" class="ks-plus" aria-label="地図を拡大">+</button>
          <button type="button" class="ks-minus" aria-label="地図を縮小">−</button>
          <button type="button" class="ks-home" aria-label="全体を表示">全体</button>
        </div>
      </div>
      <div class="ks-notes">
        ${line?'<div class="ks-direction"><i></i><span>パレードの進行方向</span></div>':''}
        <p>${description}</p>
        <div class="ks-key">${key}</div>
        ${source?`<a class="ks-source" href="${escape(source)}">経路の出典を見る</a>`:''}
      </div>
    </div>
  </div>`;
}

function renderSpotPhotos(record, index, {escape, imageAttributes, photoCredit}) {
  const spot = record.points[index][2];
  const pair = spotPhotos[record.id][spot];
  if (pair?.length !== 2) throw new Error('Missing photo pair for ' + record.id + ' / ' + spot);
  const pictures = pair.map(({src, label, alt, panorama, focusTop})=>{
    const thumb = panorama ? src : src.replace(/\.webp$/, '-480w.webp');
    if (!photoCredit(src) || !photoCredit(thumb)) throw new Error('Missing photo credit for ' + src);
    return `<a class="article-inline-image-zoom ks-snap" href="${escape(src)}" target="_blank" rel="noopener noreferrer">
      <img ${imageAttributes(thumb, alt, 'ks-preview' + (focusTop ? ' ks-top' : panorama ? ' ks-panorama' : ''))}>
      <span>${escape(label)}</span>
    </a>`;
  }).join('');
  const sources = pair.map(({src, alt})=>`<div><strong>${escape(alt)}</strong>${photoCredit(src)}</div>`).join('');
  return `<figure class="ks-pair"><div class="ks-duo">${pictures}</div>
    <figcaption><details><summary>写真の出典</summary>${sources}</details></figcaption></figure>`;
}

export function renderCarnival(record, {escape, imageAttributes, photoCredit}) {
  const region=record.id==='nrw';
  const maps=p=>'https://www.google.com/maps/search/?api=1&amp;query='+p[0]+'%2C'+p[1];
  const cards=record.points.map((p,i)=>{
    const n=i+1;
    const badge=`<span class="ks-number">${n}</span>`;
    const card=record.cards?.[i];
    const title=`<strong>${escape(p[3])}</strong>`;
    const links=card?`<a href="/germany/ja/events/${card.slug}/" class="ks-read">都市ガイドを読む</a>`:'';
    const photo=card?`<figure><img ${imageAttributes(card.image,card.alt,'ks-photo')}><figcaption><details><summary>写真の出典</summary>${photoCredit(card.image)}</details></figcaption></figure>`:renderSpotPhotos(record, i, {escape, imageAttributes, photoCredit});
    return `<section class="ks-point" id="ks-${n}" tabindex="-1">${photo}
    <div class="ks-copy"><div class="ks-name">${badge}${title}</div>
    <div class="ks-meta"><span>${escape(p[2])}</span><b>${escape(p[5])}</b></div>
    <p>${escape(p[6])}</p>
    <div class="ks-links">${links}<a href="${maps(p)}" aria-label="Google Maps · ${escape(p[2])}">Google マップ</a></div></div></section>`;
  }).join('\n');
  const ids = {duesseldorf:['duesseldorf','kids'], bonn:['beuel','bonn']}[record.id] || [record.id];
  return `<div class="ks-panel">
    ${ids.map(id=>renderSheet(id,record,escape)).join('\n')}
    <small>拡大した地図はドラッグか矢印キーで動かせます。番号を選ぶと各スポットの説明に移動します。</small>
    ${region?'':'<small>公表された経路と街路データを基に編集部が作図しました。広場や交差点の通り方は目安です。</small>'}
    <small>© GeoBasis-DE / <a href="https://www.bkg.bund.de/">BKG</a> (2026) · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <span>${region?'地図を切り出し、地点を追記。':'地図を切り出し、地点と経路を追記。'}</span>${region?'':' · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://github.com/J-Connect-Global/j-connect-global/blob/main/content/carnival/parades.json">経路データ</a> (ODbL)'}</small>
  </div>
  ${region?'':'<p class="ks-photo-tip">過去のカーニバルや会場の写真は、タップすると拡大できます。仮装や山車の写真には、市内の別の場所で撮影したものもあります。</p>'}
  <div class="ks-places ${region?'ks-cities':''}">${cards}</div>`;
}
