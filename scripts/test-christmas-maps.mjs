/** Validate article map selections and stored geographic artifacts; no rendering dependency. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const mapDir = 'assets/images/events/christmas-maps-2026';
const dataDir = 'content/christmas-maps';
const readJson = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const document = readJson(`${dataDir}/venues.json`);
const localizations = readJson(`${dataDir}/image-localizations.json`);
const cities = document.cities;
const expectedCities = ['aachen', 'berlin', 'cologne', 'dresden', 'duesseldorf', 'frankfurt', 'hamburg', 'munich', 'neuss', 'nuremberg', 'stuttgart'];
const approvedIllustrations = {
  aachen: '/assets/images/events/aachen-christmas-market-3d-winter-ja-20261206.webp',
  berlin: '/assets/images/events/berlin-christmas-market-3d-winter-ja-20261206.webp',
  frankfurt: '/assets/images/events/frankfurt-christmas-market-3d-winter-ja-20261206.webp',
  cologne: '/assets/images/events/cologne-christmas-market-3d-winter-20261205.webp',
  dresden: '/assets/images/events/dresden-christmas-market-3d-winter-ja-20261206.webp',
  duesseldorf: '/assets/images/events/duesseldorf-christmas-market-3d-winter-numbered-20261206.webp',
  stuttgart: '/assets/images/events/stuttgart-christmas-market-3d-winter-ja-20261206.webp',
  hamburg: '/assets/images/events/hamburg-christmas-market-3d-winter-ja-20261206.webp',
  nuremberg: '/assets/images/events/nuremberg-christmas-market-3d-winter-ja-20261207.webp',
  munich: '/assets/images/events/munich-christmas-market-3d-winter-ja-20261207.webp',
  neuss: '/assets/images/events/neuss-christmas-market-3d-winter-ja-20261207.webp'
};
const errors = [];
const check = (condition, message) => { if (!condition) errors.push(message); return Boolean(condition); };
const finite = value => typeof value === 'number' && Number.isFinite(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const normalize = value => String(value ?? '').normalize('NFC').replace(/\s/gu, '');
const urlPath = (city, language) => `/${mapDir}/${city}-christmas-map-2026-${language}.webp`;
const osmFeature = value => /^https:\/\/(?:www\.)?openstreetmap\.org\/(?:way|node|relation)\/\d+(?:[?#].*)?$/.test(value);
const httpsUrl = value => { try { return new URL(value).protocol === 'https:'; } catch { return false; } };

function coordinates(point, id) {
  const lat = point.lat ?? point.latitude, lon = point.lon ?? point.longitude;
  check(finite(lat) && finite(lon) && Math.abs(lat) < 85.051129 && Math.abs(lon) <= 180, `${id}: invalid geographic coordinate`);
  if (point.lat !== undefined && point.latitude !== undefined) check(Math.abs(point.lat - point.latitude) < 1e-10, `${id}: conflicting latitude aliases`);
  if (point.lon !== undefined && point.longitude !== undefined) check(Math.abs(point.lon - point.longitude) < 1e-10, `${id}: conflicting longitude aliases`);
  return { lat, lon };
}

function checkAnchor(point, id, { named = false, event = false } = {}) {
  coordinates(point, id);
  const sources = point.coordinate_sources ?? [point.coordinate_source].filter(Boolean);
  check(sources.length > 0 && sources.some(osmFeature), `${id}: missing checked OSM feature provenance`);
  if (named) for (const language of ['ja', 'en', 'de']) check(nonempty(point[`name_${language}`]), `${id}: missing ${language} venue name`);
  if (event) check(point.event_sources?.length > 0 && point.event_sources.every(httpsUrl), `${id}: missing official event sources`);
}

function rejectPending(value, location = 'venues') {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (/status$/i.test(key) && typeof child === 'string') {
      check(!/pending|unverified|unconfirmed|placeholder|todo/i.test(child), `${location}.${key}: unresolved source status ${child}`);
    }
    if (child && typeof child === 'object') rejectPending(child, `${location}.${key}`);
  }
}

function rasterDimensions(bytes, name) {
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) {
    assert.equal(bytes.toString('ascii', 12, 16), 'IHDR', `${name}: missing PNG dimensions`);
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  assert(bytes.length >= 30 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', `${name}: not a PNG/WebP raster`);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, `${name}: truncated WebP container`);
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const type = bytes.toString('ascii', offset, offset + 4), size = bytes.readUInt32LE(offset + 4), start = offset + 8;
    assert(start + size <= bytes.length, `${name}: truncated ${type} chunk`);
    if (type === 'VP8X' && size >= 10) return { width: bytes.readUIntLE(start + 4, 3) + 1, height: bytes.readUIntLE(start + 7, 3) + 1 };
    if (type === 'VP8 ' && size >= 10) {
      assert.equal(bytes.subarray(start + 3, start + 6).toString('hex'), '9d012a', `${name}: invalid VP8 frame`);
      return { width: bytes.readUInt16LE(start + 6) & 0x3fff, height: bytes.readUInt16LE(start + 8) & 0x3fff };
    }
    if (type === 'VP8L' && size >= 5) {
      assert.equal(bytes[start], 0x2f, `${name}: invalid VP8L frame`);
      const bits = bytes.readUInt32LE(start + 1);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    offset = start + size + size % 2;
  }
  throw new Error(`${name}: raster dimensions not found`);
}

function checkArticleMap(city, markdown) {
  const cid = city.id ?? city.city;
  const display = city.article_display_image;
  if (!display) {
    check(markdown.includes(urlPath(cid, 'ja')) && markdown.includes('OpenStreetMap contributors') && markdown.includes('https://www.openstreetmap.org/copyright'), `${cid}: article lacks map attribution or the selected coordinate map`);
    return;
  }

  // The explicitly approved artwork changes only the article selection;
  // all stored coordinate maps and their geographic evidence are checked below.
  try {
    assert.ok(Object.hasOwn(approvedIllustrations, cid), `${cid}: no approved article illustration`);
    assert.equal(display.kind, 'illustration', `${cid}: unexpected article display kind`);
    assert.equal(display.path, approvedIllustrations[cid], `${cid}: article must select the approved 3D illustration`);
    const bytes = fs.readFileSync(path.join(root, display.path));
    const dimensions = rasterDimensions(bytes, display.path);
    assert.deepEqual(dimensions, { width: display.width, height: display.height }, `${cid}: selected illustration dimensions differ from its metadata`);
    assert.deepEqual(dimensions, { width: 1440, height: 960 }, `${cid}: approved illustration dimensions changed`);
    assert.equal(bytes.length, display.bytes, `${cid}: selected illustration size differs from its metadata`);
    check(bytes.length <= 750000 && dimensions.width <= 1440, `${cid}: selected illustration exceeds 750 KB / 1440 px`);
    assert.match(display.sha256, /^[0-9a-f]{64}$/, `${cid}: missing selected illustration hash`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), display.sha256, `${cid}: selected illustration differs from the approved asset`);
    if (display.localized) {
      assert.deepEqual(Object.keys(display.localized), ['en'], `${cid}: the selected illustration must have one English edition`);
      const english = display.localized.en;
      assert.equal(localizations[display.path], english.path, `${cid}: article illustration localization differs from its metadata`);
      const englishBytes = fs.readFileSync(path.join(root, english.path));
      assert.deepEqual(rasterDimensions(englishBytes, english.path), { width: english.width, height: english.height }, `${cid}: English illustration dimensions differ from metadata`);
      assert.deepEqual({ width: english.width, height: english.height }, dimensions, `${cid}: localized illustrations must share dimensions`);
      assert.equal(englishBytes.length, english.bytes, `${cid}: English illustration size differs from metadata`);
      check(englishBytes.length <= 750000, `${cid}: English illustration exceeds 750 KB`);
      assert.equal(createHash('sha256').update(englishBytes).digest('hex'), english.sha256, `${cid}: English illustration differs from the approved asset`);
    }
    const images = [...markdown.matchAll(/^!\[[^\]\n]*\]\((\S+?)(?:\s+"([^"\n]*)")?\)\s*$/gm)];
    const selected = images.filter(match => match[1] === display.path);
    assert.equal(selected.length, 1, `${cid}: selected illustration must appear exactly once in the article`);
    const caption = selected[0][2] ?? '';
    check(caption.includes('AI生成の鳥瞰イラストマップ') && caption.includes('会場の位置は概略') && caption.includes('縮尺・道路・建物は実際と異なります'), `${cid}: illustration caption must disclose its approximate geography`);
    const routeHint = cid === 'cologne'
      ? '正確な経路は各会場の見出しにある地図アイコン'
      : '正確な経路は下表の地図リンクをご利用ください';
    check(caption.includes(routeHint), `${cid}: illustration caption must direct readers to the map links for accurate routes`);
  } catch (error) { errors.push(`${cid}: ${error.message}`); }
}

// Recover latitude/longitude from the saved pixel centers independently of the
// renderer: normalized Mercator uses atanh(sin(latitude)); inversion uses atan(sinh).
function inversePixel(pin, report, bounds) {
  const radius = 6378137, radians = Math.PI / 180;
  const west = radius * bounds.west * radians, east = radius * bounds.east * radians;
  const south = radius * Math.atanh(Math.sin(bounds.south * radians));
  const north = radius * Math.atanh(Math.sin(bounds.north * radians));
  const view = report.viewport, scale = report.uniform_scale_px_per_mercator_m;
  const x = (west + east) / 2 + (pin.x - view.x - view.width / 2) / scale;
  const y = (south + north) / 2 - (pin.y - view.y - view.height / 2) / scale;
  return { lon: x / radius / radians, lat: Math.atan(Math.sinh(y / radius)) / radians };
}

function within(box, view, padding = 0) {
  return box.x >= view.x + padding - 1e-6 && box.y >= view.y + padding - 1e-6 &&
    box.x + box.w <= view.x + view.width - padding + 1e-6 && box.y + box.h <= view.y + view.height - padding + 1e-6;
}

function checkPin(pin, source, report, id) {
  const expected = coordinates(source, id);
  check(finite(pin.x) && finite(pin.y), `${id}: invalid pixel position`);
  check(Math.abs(pin.lat - expected.lat) < 1e-10 && Math.abs(pin.lon - expected.lon) < 1e-10, `${id}: rendered coordinate differs from audited source`);
  const restored = inversePixel(pin, report, report.geographic_bounds);
  const deltaMeters = Math.hypot((restored.lon - expected.lon) * Math.cos(expected.lat * Math.PI / 180), restored.lat - expected.lat) * 111320;
  check(deltaMeters <= 0.1, `${id}: saved pixel position drifts ${deltaMeters.toFixed(3)} m from source`);
  const radius = Math.max((pin.radius ?? 12) + (pin.stroke_width ?? 2.3) / 2, pin.halo_radius ?? 16);
  check(within({ x: pin.x - radius, y: pin.y - radius, w: radius * 2, h: radius * 2 }, report.viewport), `${id}: numbered marker is clipped by map field`);
}

function checkMarkerDiscs(report, id) {
  const pins = [...report.pins, ...report.secondary_pins];
  for (const pin of pins) {
    const radius = pin.radius ?? 12, stroke = pin.stroke_width ?? 2.3, font = pin.font_size ?? 15;
    check(finite(radius) && radius > 0 && finite(stroke) && stroke >= 0, `${id} marker ${pin.number}: invalid disc geometry`);
    check(finite(font) && font >= 9 && font <= radius * 2, `${id} marker ${pin.number}: number is too small or cannot fit its disc`);
  }
  for (let i = 0; i < pins.length; i++) for (const b of pins.slice(i + 1)) {
    const a = pins[i], distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (distance < 24) check(finite(a.radius) && finite(b.radius), `${id} markers ${a.number}/${b.number}: close pair needs explicit rendered radii`);
    const paintedRadius = pin => (pin.radius ?? 12) + (pin.stroke_width ?? 2.3) / 2;
    check(distance + 0.02 >= paintedRadius(a) + paintedRadius(b), `${id}: numbered marker discs ${a.number}/${b.number} overlap`);
  }
}

function markerIdentity(pin) {
  return { id:pin.id, number:pin.number, lat:pin.lat, lon:pin.lon, x:pin.x, y:pin.y,
    radius:pin.radius ?? 12, stroke_width:pin.stroke_width ?? 2.3, halo_radius:pin.halo_radius ?? 16, font_size:pin.font_size ?? 15 };
}

function checkLabels(report, city, id) {
  const expectedNumbers = city.venues.map(venue => venue.number).sort((a,b) => a-b);
  assert.deepEqual(report.labels.map(label => label.number).sort((a,b) => a-b), expectedNumbers, `${id}: label numbers differ from venues`);
  for (const label of report.labels) {
    const tag = `${id} label ${label.number}`, venue = city.venues.find(venue => venue.number === label.number);
    const title = report.language === 'ja' ? (venue.short_ja ?? venue.name_ja) : (venue.short_en ?? venue.name_en ?? venue.name_de);
    const place = venue.short_de ?? venue.name_de;
    check(['x','y','w','h'].every(key => finite(label[key])) && label.w > 0 && label.h > 0, `${tag}: invalid label box`);
    check(within(label, report.viewport), `${tag}: label box is clipped`);
    for (const [kind, expected] of [['title', title], ['place', place]]) {
      const lines = label[`${kind}_lines`];
      check(Array.isArray(lines) && lines.length > 0 && lines.every(nonempty), `${tag}: blank ${kind} label`);
      check(label[`${kind}_text`] === expected && normalize(lines?.join('')) === normalize(expected), `${tag}: ${kind} text is missing, truncated or from another venue`);
      const measurements = (label.text_measurements ?? []).filter(item => item.kind === kind);
      assert.deepEqual(measurements.map(item => item.text), lines, `${tag}: ${kind} measurements do not cover the displayed lines`);
      for (const item of measurements) {
        check(finite(item.width) && finite(item.max_width) && item.width >= 0 && item.width <= item.max_width + 0.1 && item.max_width <= label.w - 6, `${tag}: measured text exceeds its available width`);
        check(finite(item.font_size) && item.font_size > 0 && nonempty(item.font_family), `${tag}: missing font measurements`);
        check(finite(item.baseline_y) && item.baseline_y - item.font_size >= label.y - 0.1 && item.baseline_y + item.font_size * 0.35 <= label.y + label.h + 0.1, `${tag}: text is clipped vertically`);
      }
    }
    for (const pin of [...report.pins, ...report.secondary_pins]) {
      const distance = Math.hypot(Math.max(label.x - pin.x, 0, pin.x - label.x - label.w), Math.max(label.y - pin.y, 0, pin.y - label.y - label.h));
      const paintedRadius = (pin.radius ?? 12) + (pin.stroke_width ?? 2.3) / 2;
      check(distance >= paintedRadius - 0.1, `${tag}: label obscures numbered marker ${pin.number}`);
    }
  }
  for (let i = 0; i < report.labels.length; i++) for (const b of report.labels.slice(i + 1)) {
    const a = report.labels[i];
    const overlaps = Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) + 1e-6 && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y) + 1e-6;
    check(!overlaps, `${id}: label boxes ${a.number}/${b.number} overlap`);
  }
  for (const field of ['overlaps', 'labels_outside_field', 'text_overflows']) check(Array.isArray(report[field]) && report[field].length === 0, `${id}: unresolved ${field}`);
  check(nonempty(report.text_measurement_method) && !/estimat/i.test(report.text_measurement_method), `${id}: final text layout was not measured with actual fonts`);
}

function checkSupplementalPlaces(report, city, id) {
  const expected=city.supplemental_places??[],placed=report.supplemental_places??[];
  assert.deepEqual(placed.map(p=>p.id).sort(),expected.map(p=>p.id).sort(),`${id}: supplemental sights are missing or duplicated`);
  for(const place of placed){
    const source=expected.find(p=>p.id===place.id),tag=`${id} supplemental ${place.id}`,box=place.box;
    check(!Number.isInteger(place.number),`${tag}: supplemental sight became a numbered venue`);
    checkPin({...place,radius:3.5,stroke_width:1.3,halo_radius:0},source,report,tag);
    assert.deepEqual(place.coordinate_sources,source.coordinate_sources??[source.coordinate_source],`${tag}: coordinate provenance differs from the checked source`);
    check(box&&['x','y','w','h'].every(k=>finite(box[k]))&&box.w>0&&box.h>0&&within(box,report.viewport),`${tag}: invalid or clipped label box`);
    for(const [kind,text]of [['title',report.language==='ja'?source.name_ja:(source.name_en??source.name_de)],['place',source.name_de]]){
      const lines=place[`${kind}_lines`],measurements=(place.text_measurements??[]).filter(m=>m.kind===kind);
      check(place[`${kind}_text`]===text&&Array.isArray(lines)&&lines.length>0&&normalize(lines.join(''))===normalize(text),`${tag}: missing or truncated ${kind} label`);
      assert.deepEqual(measurements.map(m=>m.text),lines,`${tag}: incomplete text measurements`);
      for(const m of measurements){
        check(finite(m.width)&&finite(m.max_width)&&m.width>=0&&m.width<=m.max_width+.1&&m.max_width<=box.w-24+.1,`${tag}: label text overflows horizontally`);
        check(finite(m.baseline_y)&&m.baseline_y-m.font_size>=box.y-.1&&m.baseline_y+m.font_size*.35<=box.y+box.h+.1,`${tag}: label text overflows vertically`);
      }
    }
    for(const other of [...report.labels,...placed.filter(p=>p!==place).map(p=>p.box)]){
      const overlaps=Math.min(box.x+box.w,other.x+other.w)>Math.max(box.x,other.x)&&Math.min(box.y+box.h,other.y+other.h)>Math.max(box.y,other.y);
      check(!overlaps,`${tag}: supplemental card overlaps another label`);
    }
    for(const pin of [...report.pins,...report.secondary_pins]){
      const distance=Math.hypot(Math.max(box.x-pin.x,0,pin.x-box.x-box.w),Math.max(box.y-pin.y,0,pin.y-box.y-box.h));
      check(distance>=(pin.radius??12)+(pin.stroke_width??2.3)/2-.1,`${tag}: supplemental card obscures numbered marker ${pin.number}`);
    }
  }
}

function checkDuesseldorfStops(city) {
  const expected = [
    ['duesseldorf-wheel-of-vision', 'attraction', 'Wheel of Vision', 51.227027358533, 6.7712849378586],
    ['duesseldorf-1', 'market', 'Roncalli’s Weihnachtspromenade', 51.226923, 6.771376],
    ['duesseldorf-2', 'market', 'Altstadt-Markt', 51.225808, 6.772028],
    ['duesseldorf-3', 'market', 'Märchen-Markt', 51.22633, 6.78037],
    ['duesseldorf-4', 'market', 'Kö-Bogen-Markt', 51.2276, 6.7834],
    ['duesseldorf-5', 'market', 'Schadow-Markt', 51.22664, 6.7835],
    ['duesseldorf-6', 'market', 'The Winter Village', 51.22528, 6.77929]
  ];
  assert.deepEqual(city.venues.map(venue => [venue.id, venue.kind, venue.name_de, venue.lat, venue.lon]), expected,
    'Düsseldorf: the seven article stops must retain their checked identities, kinds and coordinates');
  assert.deepEqual(city.venues.map(venue => venue.number), [1, 2, 3, 4, 5, 6, 7],
    'Düsseldorf: the Ferris wheel must be 1 and the six official markets 2–7');
  assert.equal(city.numbering?.scope, 'article_visit_stops', 'Düsseldorf: numbering must describe article stops, not seven official markets');
  assert.equal(city.numbering.official_market_count, 6, 'Düsseldorf: the organiser still has six market themes');
  assert.equal(city.venues.filter(venue => venue.kind === 'market').length, city.numbering.official_market_count);
  assert.deepEqual(city.numbering.numbered_attraction_ids, ['duesseldorf-wheel-of-vision']);
  assert.deepEqual((city.supplemental_places ?? []).map(place => place.id).sort(),
    ['duesseldorf-girardetbruecke', 'duesseldorf-koe-on-ice'],
    'Düsseldorf: ice skating and Girardetbrücke must remain unnumbered without a duplicate wheel');
  const wheel = city.venues[0];
  assert.equal(wheel.coordinate_evidence?.feature_url, 'https://www.openstreetmap.org/relation/7360802');
  assert.equal(wheel.coordinate_evidence?.point_inside, true);
  assert.ok(wheel.coordinate_sources.includes('https://www.visitduesseldorf.de/attraktionen/riesenrad-wheel-of-vision-7176a064d7'),
    'Düsseldorf: numbered wheel must retain its official attraction-coordinate evidence');
  assert.equal(city.map_legend_ja, '①観覧車／②〜⑦は主催者の6市場');
  assert.equal(city.map_legend_en, '1: Ferris wheel · 2–7: six market themes');
}

assert.deepEqual(cities.map(city => city.id ?? city.city).sort(), expectedCities, 'All eleven city maps must be present');
check(document.scope.individual_city_guides === cities.length, 'City scope count is stale');
check(document.numbered_count === cities.reduce((sum, city) => sum + city.venues.length + (city.supplementary_venues?.length ?? 0), 0), 'Audited venue count excludes or duplicates a supplementary venue');
check(Array.isArray(document.coordinate_audit_summary.pending_ids) && document.coordinate_audit_summary.pending_ids.length === 0, 'Coordinate audit still has pending entries');
check(/OpenStreetMap contributors/.test(document.license.geographic_database) && document.license.geographic_license_url === 'https://www.openstreetmap.org/copyright', 'Geographic attribution/license is missing');
rejectPending(document);
const localizedArticleMaps = cities.filter(city => city.article_display_image?.localized).map(city => city.article_display_image.path);
assert.deepEqual(Object.keys(localizations).sort(), [...cities.map(city => urlPath(city.id, 'ja')), ...localizedArticleMaps].sort(), 'English localization catalogue must cover every coordinate map and localized article illustration exactly once');
assert.deepEqual(cities.filter(city => city.article_display_image).map(city => city.id).sort(), Object.keys(approvedIllustrations).sort(), 'The approved article illustration selections must remain explicit');

let verifiedMaps = 0, checkedPins = 0, largestAsset = 0;
for (const city of cities) {
  const cid = city.id ?? city.city;
  const auditedVenues = [...city.venues, ...(city.supplementary_venues ?? [])];
  check(new Set(auditedVenues.map(venue => venue.number)).size === auditedVenues.length && auditedVenues.every(venue => Number.isInteger(venue.number) && venue.number > 0), `${cid}: duplicate/invalid venue numbers`);
  check(new Set(auditedVenues.map(venue => venue.id)).size === auditedVenues.length && auditedVenues.every(venue => nonempty(venue.id)), `${cid}: duplicate/missing audited venue IDs`);
  check(city.official_sources?.length > 0 && city.official_sources.every(httpsUrl), `${cid}: missing official 2026 sources`);
  for (const venue of auditedVenues) {
    checkAnchor(venue, `${cid} venue ${venue.number}`, { named: true, event: true });
    for (const [index, anchor] of (venue.secondary_anchors ?? []).entries()) checkAnchor(anchor, `${cid} venue ${venue.number} secondary ${index + 1}`);
  }
  for (const landmark of city.landmarks ?? []) {
    check(!Number.isInteger(landmark.number), `${cid}: decorative landmark silently became a numbered venue`);
    checkAnchor(landmark, `${cid} landmark ${landmark.name}`);
  }
  if (cid === 'duesseldorf') checkDuesseldorfStops(city);
  for(const place of city.supplemental_places??[])checkAnchor(place,`${cid} supplemental ${place.id}`,{named:true,event:true});
  const markdown = fs.readFileSync(path.join(root, city.article_path), 'utf8');
  checkArticleMap(city, markdown);
  check(localizations[urlPath(cid, 'ja')] === urlPath(cid, 'en'), `${cid}: incorrect English raster destination`);
  try {
    const geometry = JSON.parse(gunzipSync(fs.readFileSync(path.join(root, `${dataDir}/geometry/${cid}.osm.json.gz`))).toString('utf8'));
    check(geometry.city === cid && geometry.projection === 'EPSG:3857', `${cid}: geometry identity/projection mismatch`);
    check(geometry.source?.name === 'OpenStreetMap' && /OpenStreetMap contributors/.test(geometry.source.attribution) && /ODbL/.test(geometry.source.license), `${cid}: geometry lacks OSM attribution/license`);
    check(geometry.source.license_url === 'https://www.openstreetmap.org/copyright' && geometry.source.urls?.length > 0 && geometry.source.urls.every(httpsUrl) && Number.isFinite(Date.parse(geometry.source.retrieved_at)), `${cid}: incomplete geometry provenance`);
    check(/^[0-9a-f]{64}$/.test(geometry.source.derived_sha256) && geometry.source.derived_feature_count === geometry.features.length && geometry.features.length > 0, `${cid}: invalid geometry snapshot evidence`);
    check(!geometry.incomplete_relations?.length, `${cid}: incomplete geographic relation polygons`);
    const reports = [];
    for (const language of ['ja', 'en']) {
      const id = `${cid}/${language}`, assetPath = urlPath(cid, language), file = path.join(root, assetPath);
      const bytes = fs.readFileSync(file), dimensions = rasterDimensions(bytes, assetPath);
      largestAsset = Math.max(largestAsset, bytes.length);
      check(bytes.length <= 750000 && dimensions.width <= 1440, `${id}: published raster exceeds 750 KB / 1440 px`);
      assert.deepEqual(dimensions, { width: 1440, height: 1100 }, `${id}: final map canvas size is wrong`);
      const report = readJson(`${dataDir}/verification/${cid}-christmas-map-2026-${language}.verification.json`);
      assert.deepEqual(report.canvas, dimensions, `${id}: verification does not match the raster dimensions`);
      check(report.city === cid && report.language === language && report.projection === 'EPSG:3857' && report.north_up === true, `${id}: wrong map identity or orientation`);
      if (city[`map_legend_${language}`]) check(report.legend_text === city[`map_legend_${language}`] && report.revision_date === city.map_revision_date,
        `${id}: map legend/revision does not distinguish the numbered attraction from the six official markets`);
      check(finite(report.uniform_scale_px_per_mercator_m) && report.uniform_scale_px_per_mercator_m > 0, `${id}: invalid geographic scale`);
      const bounds = city.rendering?.viewport_bounds ?? geometry.bounds;
      assert.deepEqual(report.geographic_bounds, bounds, `${id}: render bounds differ from the approved geographic view`);
      check(['west','east','south','north'].every(key => finite(bounds[key])) && bounds.west < bounds.east && bounds.south < bounds.north &&
        bounds.west >= geometry.bounds.west - 1e-8 && bounds.east <= geometry.bounds.east + 1e-8 && bounds.south >= geometry.bounds.south - 1e-8 && bounds.north <= geometry.bounds.north + 1e-8,
        `${id}: map view extends beyond its fetched geographic data`);
      if (city.rendering?.viewport_bounds || report.source_geographic_bounds) assert.deepEqual(report.source_geographic_bounds, geometry.bounds, `${id}: original source extent was not preserved`);
      assert.deepEqual(report.geography_source, geometry.source, `${id}: render/source provenance differs`);
      check(nonempty(report.asset?.path) && report.asset.path.replace(/^\//, '') === assetPath.slice(1) && report.asset.sha256 === createHash('sha256').update(bytes).digest('hex') && report.asset.bytes === bytes.length && report.asset.width === dimensions.width && report.asset.height === dimensions.height, `${id}: verification is not bound to the exact published raster`);
      const view = report.viewport;
      check(view && ['x','y','width','height'].every(key => finite(view[key])) && view.width > 0 && view.height > 0 && within({x:view.x,y:view.y,w:view.width,h:view.height}, {x:0,y:0,...dimensions}), `${id}: invalid/clipped geographic field`);
      const radians = Math.PI / 180, radius = 6378137, scale = report.uniform_scale_px_per_mercator_m;
      const coveredWidth = radius * (bounds.east - bounds.west) * radians * scale;
      const coveredHeight = radius * (Math.atanh(Math.sin(bounds.north * radians)) - Math.atanh(Math.sin(bounds.south * radians))) * scale;
      check(coveredWidth >= view.width * 0.999 && coveredHeight >= view.height * 0.999 && coveredWidth <= view.width * 1.001 && coveredHeight <= view.height * 1.001,
        `${id}: geographic data does not fill the map field uniformly`);
      for (const x of [view.x, view.x + view.width]) for (const y of [view.y, view.y + view.height]) {
        const corner = inversePixel({x, y}, report, bounds), source = geometry.bounds;
        // Stored extent rounding can produce centimetres of error, but cannot
        // justify visually empty bands outside the downloaded geography.
        const tolerance = 5e-7;
        check(corner.lon >= source.west - tolerance && corner.lon <= source.east + tolerance && corner.lat >= source.south - tolerance && corner.lat <= source.north + tolerance,
          `${id}: visible map corner extends beyond fetched geographic data`);
      }
      assert.deepEqual(report.pins.map(pin => pin.number).sort((a,b) => a-b), city.venues.map(venue => venue.number).sort((a,b) => a-b), `${id}: map numbers differ from audited primary venues`);
      for (const pin of report.pins) {
        const venue = city.venues.find(venue => venue.number === pin.number);
        check(pin.id === venue.id, `${id}: venue number is attached to a different source ID`);
        checkPin(pin, venue, report, `${id} pin ${pin.number}`);
      }
      const secondary = city.venues.flatMap(venue => (venue.secondary_anchors ?? []).map(anchor => ({...anchor, number:venue.number})));
      check(report.secondary_pins.length === secondary.length, `${id}: secondary market areas missing or duplicated`);
      const unmatched = [...secondary];
      for (const pin of report.secondary_pins) {
        const index = unmatched.findIndex(anchor => anchor.number === pin.number && Math.abs((anchor.lat ?? anchor.latitude) - pin.lat) < 1e-10 && Math.abs((anchor.lon ?? anchor.longitude) - pin.lon) < 1e-10);
        if (check(index >= 0, `${id}: secondary pin has no exact audited anchor`)) checkPin(pin, unmatched.splice(index, 1)[0], report, `${id} secondary ${pin.number}`);
      }
      checkMarkerDiscs(report, id);
      checkLabels(report, city, id);
      checkSupplementalPlaces(report, city, id);
      reports.push(report);
      verifiedMaps++; checkedPins += report.pins.length + report.secondary_pins.length;
    }
    assert.deepEqual(reports[0].pins.map(markerIdentity), reports[1].pins.map(markerIdentity), `${cid}: language switch moved or resized primary markers`);
    assert.deepEqual(reports[0].secondary_pins.map(markerIdentity), reports[1].secondary_pins.map(markerIdentity), `${cid}: language switch moved or resized secondary markers`);
    const supplementalIdentity=p=>({id:p.id,lat:p.lat,lon:p.lon,x:p.x,y:p.y,sprite:p.sprite});
    assert.deepEqual((reports[0].supplemental_places??[]).map(supplementalIdentity),(reports[1].supplemental_places??[]).map(supplementalIdentity),`${cid}: language switch moved a supplemental sight`);
  } catch (error) { errors.push(`${cid}: ${error.message}`); }
}

if (errors.length) {
  console.error(`Christmas map contract failed (${errors.length}):\n- ${errors.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log(`Christmas map contract passed: ${verifiedMaps} stored localized coordinate rasters, ${Object.keys(approvedIllustrations).length} selected article illustrations, ${checkedPins} recorded marker placements, rendering drift from audited coordinates <= 0.1 m; no label overlap/clipping; largest coordinate asset ${largestAsset} bytes.`);
}
