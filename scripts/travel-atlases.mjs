import { readFileSync } from 'node:fs';

const atlases = JSON.parse(readFileSync(new URL('../content/travel-atlases.json', import.meta.url), 'utf8'));
const labels = {
  title: ['週末旅行先の番号付き位置図', 'Numbered map of weekend destinations'],
  index: ['地図から旅行先を選ぶ', 'Choose a destination from the map'],
  hint: ['地図と紹介欄の番号は共通です。番号を選ぶとその旅行先の写真と案内に移動します。', 'Map and guide numbers match. Select a number to jump to photos and visitor information.'],
  data: ['地図データ・おおよその位置', 'Map data · approximate destination locations']
};
export const getTravelAtlas = slug => atlases[slug];
export function travelAtlasTranslations() {
  const entries = [...Object.values(labels), ['地図データ・おおよその位置 ·', 'Map data · approximate destination locations ·']];
  for (const atlas of Object.values(atlases)) {
    entries.push(...atlas.groups);
    for (const stop of atlas.stops) entries.push(stop.name, [stop.number + ' ' + stop.name[0], stop.number + ' ' + stop.name[1]]);
  }
  return Object.fromEntries(entries);
}
export function renderTravelAtlas(atlas, escape) {
  if (!atlas.splitByGroup) return renderTravelAtlasPanel(atlas, escape);
  return `<div class="travel-atlas-by-duration">
  ${atlas.groups.map((group, i) => `<section class="travel-atlas-duration" aria-labelledby="travel-atlas-duration-${i + 1}">
    <h3 id="travel-atlas-duration-${i + 1}" class="travel-atlas-duration-heading">${escape(group[0])}</h3>
    ${renderTravelAtlasPanel(atlas, escape, i)}
  </section>`).join('\n')}
</div>`;
}

function renderTravelAtlasPanel(atlas, escape, groupIndex) {
  const { width, height, layers, groups, labels: countries, origin } = atlas;
  const split = groupIndex !== undefined;
  const stops = split ? atlas.stops.filter(stop => stop.group === groupIndex) : atlas.stops;
  const land = atlas.background ? `<image href="${escape(atlas.background)}" width="${width}" height="${height}"/>` : layers.map(({ path, focus }) => `<path class="christmas-atlas-land${focus ? ' christmas-atlas-land--focus' : ''}" d="${path}" fill-rule="evenodd"/>`).join('');
  const leaders = stops.filter(s => s.point.join() !== s.marker.join()).map(({ point: [x,y], marker: [mx,my] }) => `<path d="M${x},${y}L${mx},${my}"/><circle cx="${x}" cy="${y}" r="2.4"/>`).join('');
  const countryText = countries.map(([name, x, y]) => `<text x="${x}" y="${y}">${escape(name)}</text>`).join('');
  const [ox, oy, tx, ty] = origin;
  const originText = `<circle class="travel-atlas-origin" cx="${ox}" cy="${oy}" r="4.3"/><text class="travel-atlas-origin-label" x="${tx}" y="${ty}">Düsseldorf</text>`;
  const markers = stops.map(({number, anchor, name, marker: [x,y]}) => split
    ? `<a href="#${escape(anchor)}" aria-label="${escape(number + ' ' + name[0])}" transform="translate(${x} ${y})"><circle r="12"/><text>${number}</text></a>`
    : `<a href="#${escape(anchor)}" aria-label="${escape(number + ' ' + name[0])}"><circle cx="${x}" cy="${y}" r="12"/><text x="${x}" y="${y}" aria-hidden="true">${number}</text></a>`).join('');
  const links = items => items.map(s => `<li><a href="#${escape(s.anchor)}"><span class="christmas-atlas-number">${s.number}</span><span>${escape(s.name[0])}</span></a></li>`).join('');
  const index = split
    ? `<ol>${links(stops)}</ol>`
    : groups.map((group,i) => `<div class="christmas-atlas-index-region"><p><strong>${escape(group[0])}</strong></p><ol>${links(stops.filter(s => s.group === i))}</ol></div>`).join('');
  return `<div class="christmas-atlas-map-panel travel-atlas${stops.length > 10 ? ' travel-atlas--many' : ''}"${split ? ' data-travel-map-mode="illustrated-only"' : ''}>
  <figure class="christmas-atlas-map">
    <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" aria-label="${escape(split ? groups[groupIndex][0] : labels.title[0])}">
      ${split && groupIndex > 0 ? '<use href="#weekend-atlas-background" aria-hidden="true"/>' : `${split ? '<g id="weekend-atlas-background">' : ''}<g aria-hidden="true">${land}</g>
      <g class="travel-atlas-labels" aria-hidden="true">${countryText}</g>
      <g aria-hidden="true">${originText}</g>${split ? '</g>' : ''}`}
      <g class="christmas-atlas-map-leaders" aria-hidden="true">${leaders}</g>
      <g class="christmas-atlas-map-markers">${markers}</g>
    </svg>
    ${!split || groupIndex === 0 ? `<figcaption>${labels.data[0]} · <a href="https://www.naturalearthdata.com/">Natural Earth</a></figcaption>` : ''}
  </figure>
  <nav class="christmas-atlas-index" aria-label="${escape(split ? groups[groupIndex][0] : labels.index[0])}">${split ? '' : `<p>${labels.hint[0]}</p>`}${index}</nav>
</div>`;
}
