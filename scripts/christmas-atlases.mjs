import { readFileSync } from 'node:fs';

const readData = name => JSON.parse(readFileSync(new URL('../content/christmas-atlases/' + name + '.json', import.meta.url), 'utf8'));
const atlases = readData('markets');
const maps = readData('geometry');

const labels = {
  index: ['番号から行き先を選ぶ', 'Choose a destination by number'],
  map: ['クリスマスマーケットの位置を示す番号付き地図', 'Numbered Christmas market location map'],
  geography: ['地図データ', 'Map data'],
  mapHint: ['地図と都市一覧の番号は共通です。番号を選ぶと写真と会場案内へ移動します。', 'The map and index use the same numbers. Select a number to see photos and venue details.'],
  official: ['主催者・観光局', 'Official visitor information'],
  guide: ['J-Connectのガイド', 'J-Connect guide'],
  venue: ['都市・代表会場', 'Destination and main venue'],
  dates: ['2026年の会期', '2026 season dates'],
  notes: ['営業時間・注意点', 'Hours and exceptions'],
  archived: ['クリスマスシーズンの過去の写真', 'Photo from a previous Christmas season'],
  location: ['会場周辺の風景', 'View of the venue area'],
  nationalMapHint: ['番号は地域ごとに付けています。地図・索引・写真カード・日程表で同じ番号を使います。', 'Numbers are assigned by region and shared by the map, index, cards and timetable.'],
  readGuide: ['都市ガイドを読む', 'Read the city guide'],
  readOfficial: ['主催者の案内を見る', 'Visit the official guide'],
  references: ['体験・編集参考', 'Activities and editorial references']
};

const japanDate = (date, year) => {
  const [month, day] = date.split('-').map(Number);
  return (year ? year + '年' : '') + month + '月' + day + '日';
};
const englishDate = (date, year) => {
  const [month, day] = date.split('-').map(Number);
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(Date.UTC(2026, month - 1));
  return day + ' ' + monthName + (year ? ' ' + year : '');
};

function dateLabels(market) {
  const [start, end] = market.dates;
  const nextYear = end < start ? 2027 : '';
  return [japanDate(start) + '〜' + japanDate(end, nextYear), englishDate(start) + ' – ' + englishDate(end, nextYear)];
}

export function getChristmasAtlas(slug) {
  return atlases[slug];
}

export function christmasAtlasTranslations() {
  const entries = Object.values(labels);
  for (const { markets, regions = [] } of Object.values(atlases)) {
    entries.push(...regions.map(region => region.name));
    for (const market of markets) {
      entries.push(market.name, market.area, market.venue, market.highlight, market.access, market.note, dateLabels(market));
      if (market.photoAlt) entries.push(market.photoAlt);
      if (market.photoVenue) entries.push(market.photoVenue);
      entries.push([market.number + ' ' + market.name[0], market.number + ' ' + market.name[1]]);
    }
  }
  return Object.fromEntries(entries);
}

function markerCoordinates(market, map) {
  const [west, south, east, north, width, height] = map.bounds;
  const [longitude, latitude] = market.coordinates;
  const [dx, dy] = market.offset ?? [0, 0];
  const x = Math.round((longitude - west) / (east - west) * width);
  const y = Math.round((north - latitude) / (north - south) * height);
  return { x, y, markerX: x + dx, markerY: y + dy, offset: dx || dy };
}

function anchor(market) {
  return 'market-' + market.id;
}

export function renderChristmasAtlasMap(atlas, escape) {
  const map = maps[atlas.map];
  const [, , , , width, height] = map.bounds;
  const base = map.layers.map(layer =>
    `<path class="${layer.focus ? 'christmas-atlas-land christmas-atlas-land--focus' : 'christmas-atlas-land'}" d="${layer.path}"/>`
  ).join('');
  const points = atlas.markets.map(market => [market, markerCoordinates(market, map)]);
  const guides = points.filter(([, point]) => point.offset).map(([, { x, y, markerX, markerY }]) =>
    `<path d="M${x},${y}L${markerX},${markerY}"/><circle cx="${x}" cy="${y}" r="2.4"/>`
  ).join('');
  const markers = points.map(([market, { markerX, markerY }]) =>
    `<a href="#${anchor(market)}" aria-label="${escape(market.number + ' ' + market.name[0])}"><circle cx="${markerX}" cy="${markerY}" r="12"/><text x="${markerX}" y="${markerY}" aria-hidden="true">${market.number}</text></a>`
  ).join('');
  const indexItems = markets => markets.map(market =>
    `<li><a href="#${anchor(market)}"><span class="christmas-atlas-number">${market.number}</span><span>${escape(market.name[0])}</span></a></li>`
  ).join('');
  const index = atlas.regions
    ? atlas.regions.map(region => `<div class="christmas-atlas-index-region">
      <p><strong>${escape(region.name[0])}</strong></p><ol>${indexItems(atlas.markets.filter(market => market.region === region.id))}</ol>
    </div>`).join('')
    : `<ol>${indexItems(atlas.markets)}</ol>`;
  const hint = atlas.regions ? labels.nationalMapHint : labels.mapHint;
  return `<div class="christmas-atlas-map-panel">
  <figure class="christmas-atlas-map">
    <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" aria-label="${labels.map[0]}">
      <g aria-hidden="true">${base}</g>
      <g class="christmas-atlas-map-leaders" aria-hidden="true">${guides}</g>
      <g class="christmas-atlas-map-markers">${markers}</g>
    </svg>
    <figcaption>${labels.geography[0]} · <a href="https://www.naturalearthdata.com/">Natural Earth</a></figcaption>
  </figure>
  <nav class="christmas-atlas-index" aria-label="${labels.index[0]}"><p>${hint[0]}</p>${index}</nav>
</div>`;
}

export function renderChristmasAtlasCards(atlas, { escape, imageAttributes, photoCredit, viewToggle }) {
  const national = atlas.map === 'germany';
  const cardsId = 'christmas-atlas-cards';
  const cards = atlas.markets.map(market => {
    const id = anchor(market);
    const caption = market.photoVenue?.[0] || (market.locationPhoto ? labels.location[0] : labels.archived[0]);
    const credit = photoCredit(market.photo);
    const area = `<p class="christmas-atlas-card-area">${escape(market.area[0])}</p>`;
    const guideUrl = market.guide
      ? `/germany/ja/${market.guide}/${market.guideFragment ? `#${market.guideFragment}` : ''}`
      : '';
    const label = `<span class="christmas-atlas-number" aria-hidden="true">${market.number}</span><span>${escape(market.name[0])}</span>`;
    const heading = national
      ? `<a class="christmas-atlas-stretched-link" href="${escape(guideUrl || market.official)}">${label}</a>`
      : label;
    const title = `<h3 id="${id}-heading">${heading}</h3>`;
    return `<section class="christmas-atlas-card${national ? ' christmas-atlas-card--linked' : ''}" id="${id}" aria-labelledby="${id}-heading">${market.oldAnchor ? `
  <span id="${escape(market.oldAnchor)}" class="christmas-atlas-legacy-anchor"></span>` : ''}
  <figure class="christmas-atlas-card-photo">
    <img ${imageAttributes(market.photo, market.photoAlt?.[0] || market.name[0], 'christmas-atlas-photo')}>
    <figcaption>${credit
      ? `<details><summary>${caption}</summary><div>${credit}</div></details>`
      : '<strong class="article-editorial-photo-credit">J-Connect編集部撮影</strong>'}</figcaption>
  </figure>
  <div class="christmas-atlas-card-body">
    <header>
      ${(national ? [title, area] : [area, title]).join('\n      ')}
    </header>
    <p class="christmas-atlas-venue">${escape(market.venue[0])}</p>
    <p class="christmas-atlas-dates">${dateLabels(market)[0]}</p>
    <p><strong>${escape(market.highlight[0])}</strong></p>
    <p>${escape(market.access[0])}</p>
    ${national
      ? `<p class="christmas-atlas-card-links christmas-atlas-card-cta" aria-hidden="true">${(guideUrl ? labels.readGuide : labels.readOfficial)[0]} <span>›</span></p>`
      : `<div class="christmas-atlas-card-links">${guideUrl ? `<a href="${escape(guideUrl)}">${labels.guide[0]}</a>` : ''}<a href="${escape(market.official)}">${labels.official[0]}</a></div>`}
  </div>
</section>`;
  }).join('\n');
  const controls = national ? viewToggle(cardsId, { defaultMode: 'grid', compact: false, hidden: true }) + '\n' : '';
  return `${controls}<div class="christmas-atlas-cards"${national ? ` id="${cardsId}"` : ''}>\n${cards}\n</div>`;
}

export function renderChristmasAtlasDates(atlas, escape) {
  const rows = atlas.markets.map(market => `<tr>
  <th scope="row"><a href="#${anchor(market)}"><span class="christmas-atlas-number">${market.number}</span> <span>${escape(market.name[0])}</span></a><span class="christmas-atlas-table-venue">${escape(market.venue[0])}</span></th>
  <td>${dateLabels(market)[0]}</td>
  <td>${escape(market.note[0])}</td>
</tr>`).join('\n');
  return `${atlas.map === 'germany' ? '<span id="2026年の10会場を日程から選ぶ" class="christmas-atlas-legacy-anchor"></span>' : ''}
<div class="christmas-atlas-table article-info-block" role="region" aria-label="${labels.dates[0]}" tabindex="0">
  <table>
    <thead><tr><th scope="col">${labels.venue[0]}</th><th scope="col">${labels.dates[0]}</th><th scope="col">${labels.notes[0]}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</div>`;
}
