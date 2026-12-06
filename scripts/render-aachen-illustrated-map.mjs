#!/usr/bin/env node
/**
 * Reproduce the Aachen scenic overview from committed artwork and audited names.
 * The scene is an illustrative overview, not an OSM projection or measured map.
 * Geographic coordinates are read for provenance and are never changed.
 *
 * Optional editing-runtime dependencies: sharp, @napi-rs/canvas and Noto fonts.
 * Normal site builds consume the committed images and do not run this script.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const size = { width: 1440, height: 960 };
const limit = 750000;
const date = '2026-12-06';
const artworkPath = 'content/christmas-maps/artwork/aachen-winter-art-20261206.webp';
const reportPath = 'docs/content-reviews/2026-12-06-aachen-illustrated-map.json';
const serif = 'Noto Serif CJK JP';
const sans = 'Noto Sans CJK JP';
const placements = [
  { number: 1, point: { x: 677, y: 192 }, box: { x: 864, y: 115, width: 330, height: 88 }, edge: { x: 864, y: 159 } },
  { number: 2, point: { x: 734, y: 470 }, box: { x: 910, y: 400, width: 330, height: 88 }, edge: { x: 910, y: 444 } },
  { number: 3, point: { x: 778, y: 739 }, box: { x: 490, y: 816, width: 345, height: 88 }, edge: { x: 778, y: 816 } }
];
const protectedLandmarks = [
  { id: 'rathaus', x: 575, y: 205, width: 250, height: 160 },
  { id: 'dom', x: 580, y: 480, width: 310, height: 190 },
  { id: 'elisenbrunnen', x: 1000, y: 690, width: 340, height: 110 }
];
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const hash = value => createHash('sha256').update(value).digest('hex');
const rounded = value => Math.round(value * 100) / 100;
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
const inside = box => box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height;

function labelShape(box, fill = 'url(#cream)', stroke = '#bd954a') {
  const { x, y, width: w, height: h } = box;
  const corners = `${x + 12},${y} ${x + w - 12},${y} ${x + w},${y + 12} ${x + w},${y + h - 12} ${x + w - 12},${y + h} ${x + 12},${y + h} ${x},${y + h - 12} ${x},${y + 12}`;
  return `<polygon points="${corners}" fill="${fill}" stroke="${stroke}" stroke-width="2.3"/>`;
}

function pin(point, number) {
  const { x, y } = point;
  return `<g filter="url(#shadow)"><path d="M${x} ${y} C${x - 5} ${y - 12} ${x - 23} ${y - 21} ${x - 23} ${y - 35} A23 23 0 1 1 ${x + 23} ${y - 35} C${x + 23} ${y - 21} ${x + 5} ${y - 12} ${x} ${y}Z" fill="url(#crimson)" stroke="#fff8df" stroke-width="2.4"/><text x="${x}" y="${y - 26}" text-anchor="middle" font-family="${serif}" font-weight="700" font-size="29" fill="#fff9e9">${number}</text></g>`;
}

function compose(city, language, canvasContext) {
  const boxes = [];
  const measurements = [];
  const addBox = (id, box, role) => { boxes.push({ id, role, ...box }); return box; };
  const text = (value, { x, y, fontSize, fill = '#292017', weight = 700, family = serif, anchor = 'start', maximumWidth, record = true }) => {
    canvasContext.font = `${weight} ${fontSize}px "${family}"`;
    const metric = canvasContext.measureText(value);
    if (maximumWidth && metric.width > maximumWidth + 0.1) throw new Error(`Text overflow (${language}): ${value}`);
    if (record) measurements.push({ text: value, x, baseline_y: y, font_family: family, font_weight: weight, font_size: fontSize, text_anchor: anchor, width: rounded(metric.width), ascent: rounded(metric.actualBoundingBoxAscent), descent: rounded(metric.actualBoundingBoxDescent), maximum_width: maximumWidth ?? null });
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-weight="${weight}" font-size="${fontSize}" fill="${fill}">${xml(value)}</text>`;
  };
  const elements = [`<defs>
    <linearGradient id="cream" x2="0" y2="1"><stop stop-color="#fff9e9"/><stop offset="1" stop-color="#f6e8bf"/></linearGradient>
    <linearGradient id="titleGold" x2="0.2" y2="1"><stop stop-color="#fff8d3"/><stop offset="0.45" stop-color="#fff1b1"/><stop offset="1" stop-color="#dfb95d"/></linearGradient>
    <linearGradient id="crimson" x2="0.7" y2="1"><stop stop-color="#c51f29"/><stop offset="1" stop-color="#8d111b"/></linearGradient>
    <filter id="shadow" x="-20%" y="-30%" width="145%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#071423" flood-opacity=".85"/></filter>
    <filter id="titleShadow" x="-15%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#04101d" flood-opacity=".9"/></filter>
  </defs>`];

  // Place leader lines beneath all labels and pins, with a dark outline for contrast.
  for (const { point, edge } of placements) elements.push(`<path d="M${point.x},${point.y} L${edge.x},${edge.y}" fill="none" stroke="#172332" stroke-width="4.5"/><path d="M${point.x},${point.y} L${edge.x},${edge.y}" fill="none" stroke="#f0d596" stroke-width="2"/>`);

  const brand = addBox('brand', { x: 26, y: 26, width: 406, height: 54 }, 'brand');
  elements.push(`<g filter="url(#shadow)">${labelShape(brand)}<path d="M43 40h36v8H43z" fill="#171717"/><path d="M43 48h36v8H43z" fill="#b71b26"/><path d="M43 56h36v8H43z" fill="#e6b834"/>${text('J-Connect Germany', { x: 90, y: 62, fontSize: 26, maximumWidth: 326 })}</g>`);

  addBox('title', { x: 24, y: 94, width: 438, height: 163 }, 'title');
  const title = language === 'ja'
    ? [
        text('ドイツ・アーヘン', { x: 240, y: 126, fontSize: 31, fill: '#fff9e6', anchor: 'middle', maximumWidth: 420 }),
        text('クリスマスマーケット', { x: 240, y: 182, fontSize: 38, fill: 'url(#titleGold)', anchor: 'middle', maximumWidth: 435 }),
        text('ガイド', { x: 240, y: 246, fontSize: 57, fill: 'url(#titleGold)', anchor: 'middle', maximumWidth: 420 })
      ]
    : [
        text('Aachen', { x: 240, y: 132, fontSize: 45, fill: '#fff9e6', anchor: 'middle', maximumWidth: 420 }),
        text('Christmas', { x: 240, y: 191, fontSize: 54, fill: 'url(#titleGold)', anchor: 'middle', maximumWidth: 420 }),
        text('Market Guide', { x: 240, y: 246, fontSize: 47, fill: 'url(#titleGold)', anchor: 'middle', maximumWidth: 420 })
      ];
  elements.push(`<g filter="url(#titleShadow)">${title.join('')}</g>`);
  const ribbon = addBox('german-ribbon', { x: 27, y: 276, width: 429, height: 43 }, 'subtitle');
  elements.push(`<g filter="url(#shadow)"><path d="M27 276H456L444 297L456 319H27L39 297Z" fill="url(#crimson)" stroke="#e9c986" stroke-width="1.7"/>${text('Aachener Weihnachtsmarkt', { x: ribbon.x + ribbon.width / 2, y: 305, fontSize: 23, fill: '#fff8e4', anchor: 'middle', maximumWidth: 390 })}</g>`);

  const pins = [];
  for (const placement of placements) {
    const venue = city.venues.find(item => item.number === placement.number);
    if (!venue) throw new Error(`Missing audited venue ${placement.number}`);
    const { box, point, number } = placement;
    const titleText = language === 'ja' ? venue.name_ja : venue.name_en;
    const placeText = venue.name_de;
    const bothNames = titleText !== placeText;
    addBox(`market-${number}`, box, 'market');
    const mainSize = language === 'ja' ? 30 : 29;
    elements.push(`<g filter="url(#shadow)">${labelShape(box)}<path d="M${box.x + 14} ${box.y + 5}H${box.x + box.width - 14}M${box.x + 14} ${box.y + box.height - 5}H${box.x + box.width - 14}" stroke="#dcc180" stroke-width="1"/>${text(titleText, { x: box.x + box.width / 2, y: box.y + (bothNames ? 38 : 54), fontSize: mainSize, anchor: 'middle', maximumWidth: box.width - 28 })}${bothNames ? text(placeText, { x: box.x + box.width / 2, y: box.y + 68, fontSize: 21, weight: 600, anchor: 'middle', maximumWidth: box.width - 28 }) : ''}</g>`);
    elements.push(pin(point, number));
    pins.push({ number, id: venue.id, source_latitude: venue.lat ?? venue.latitude, source_longitude: venue.lon ?? venue.longitude, source_coordinate_role: venue.coordinate_role, illustration_anchor: { ...point, normalized_x: rounded(point.x / size.width * 10000) / 10000, normalized_y: rounded(point.y / size.height * 10000) / 10000 }, marker_box: { x: point.x - 26, y: point.y - 61, width: 52, height: 64 }, label_box: box, leader_endpoint: placement.edge, placement_method: 'Manually reviewed scenic square position; not a projected geographic coordinate.' });
  }

  const buildings = [
    { source: 'Aachener Rathaus', label: language === 'ja' ? '市庁舎' : 'Town Hall', box: { x: 437, y: 334, width: 128, height: 31 } },
    { source: 'Aachener Dom', label: language === 'ja' ? '大聖堂' : 'Cathedral', box: { x: 457, y: 611, width: 114, height: 31 } },
    { source: 'Elisenbrunnen', label: 'Elisenbrunnen', box: { x: 1066, y: 854, width: 318, height: 48 } }
  ];
  for (const building of buildings) {
    if (!city.landmarks.some(item => item.name === building.source)) throw new Error(`Missing landmark ${building.source}`);
    const { box } = building;
    addBox(`landmark-${building.source}`, box, 'landmark');
    elements.push(`<g filter="url(#shadow)"><rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="7" fill="#102a3c" fill-opacity=".94" stroke="#d7b674" stroke-width="1.5"/>${text(building.label, { x: box.x + box.width / 2, y: box.y + (box.height === 48 ? 32 : 22), fontSize: box.height === 48 ? 24 : 18, fill: '#fff1cb', anchor: 'middle', maximumWidth: box.width - 14 })}</g>`);
  }

  addBox('north', { x: 1382, y: 25, width: 32, height: 68 }, 'compass');
  elements.push(`<g filter="url(#titleShadow)">${text('N', { x: 1398, y: 44, fontSize: 23, fill: '#fff5d5', anchor: 'middle', maximumWidth: 30 })}<path d="M1398 53L1385 90L1398 81L1411 90Z" fill="#fff5d5"/><path d="M1398 53V81L1411 90Z" fill="#c3a46b"/></g>`);
  const disclosureBox = addBox('disclosure', { x: 1055, y: 926, width: 356, height: 27 }, 'disclosure');
  const disclosure = language === 'ja' ? 'AIイラスト・位置は概略です' : 'AI illustration · Approximate locations';
  elements.push(`<rect x="${disclosureBox.x}" y="${disclosureBox.y}" width="${disclosureBox.width}" height="${disclosureBox.height}" rx="13.5" fill="#fff5d9" fill-opacity=".98" stroke="#c5a468" stroke-width="1"/>${text(disclosure, { x: disclosureBox.x + disclosureBox.width / 2, y: 945, fontSize: language === 'ja' ? 16 : 15, anchor: 'middle', family: sans, weight: 600, maximumWidth: disclosureBox.width - 20 })}`);

  const errors = [];
  for (const box of boxes) if (!inside(box)) errors.push(`Outside canvas: ${box.id}`);
  for (let i = 0; i < boxes.length; i++) for (const other of boxes.slice(i + 1)) if (overlap(boxes[i], other) > 0) errors.push(`Overlapping labels: ${boxes[i].id}/${other.id}`);
  for (const item of pins) {
    if (!inside(item.marker_box)) errors.push(`Outside pin: ${item.number}`);
    for (const box of boxes) if (overlap(item.marker_box, box) > 0) errors.push(`Pin ${item.number} overlaps label ${box.id}`);
  }
  for (const box of boxes.filter(item => item.role === 'market')) for (const protectedBox of protectedLandmarks) if (overlap(box, protectedBox) > 0) errors.push(`Market label ${box.id} obscures ${protectedBox.id}`);
  if (errors.length) throw new Error(errors.join('\n'));
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="960" viewBox="0 0 1440 960">${elements.join('')}</svg>`, boxes, measurements, pins, checks: { all_boxes_inside_canvas: true, label_box_overlaps: [], pin_label_overlaps: [], market_labels_obscuring_landmarks: [], text_overflows: [] } };
}

async function encode(sharp, input, overlays = []) {
  for (const quality of [92, 90, 88, 86, 84, 82, 80]) {
    const output = await sharp(input).resize(size.width, size.height, { fit: 'fill' }).composite(overlays).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
    if (output.length <= limit) return { output, quality };
  }
  throw new Error('Cannot encode the artwork within the 750,000-byte limit.');
}

async function main() {
  let sharp, createCanvas;
  try { sharp = require('sharp'); ({ createCanvas } = require('@napi-rs/canvas')); }
  catch { throw new Error('Rendering requires optional sharp and @napi-rs/canvas packages in the editing runtime (NODE_PATH) and installed Noto fonts.'); }
  const arguments_ = process.argv.slice(2);
  const initializeIndex = arguments_.indexOf('--initialize-artwork');
  if (initializeIndex >= 0) {
    const sourcePath = arguments_[initializeIndex + 1];
    if (!sourcePath) throw new Error('--initialize-artwork requires the path of the original generated PNG.');
    const original = await fs.readFile(sourcePath);
    const sourceMetadata = await sharp(original).metadata();
    if (sourceMetadata.width / sourceMetadata.height !== 1.5) throw new Error('The original illustration must have a 3:2 aspect ratio.');
    const { output } = await encode(sharp, original);
    await fs.mkdir(path.join(root, path.dirname(artworkPath)), { recursive: true });
    await fs.writeFile(path.join(root, artworkPath), output);
  }
  const artwork = await fs.readFile(path.join(root, artworkPath));
  const baseMetadata = await sharp(artwork).metadata();
  if (baseMetadata.width !== size.width || baseMetadata.height !== size.height || artwork.length > limit) throw new Error('Committed artwork dimensions or size are invalid.');
  const allVenues = JSON.parse(await fs.readFile(path.join(root, 'content/christmas-maps/venues.json'), 'utf8'));
  const city = allVenues.cities.find(item => (item.id ?? item.city) === 'aachen');
  if (!city || city.venues.length !== 3) throw new Error('Expected the three audited Aachen market areas.');
  const cityCoordinates = city.venues.map(item => ({ number: item.number, id: item.id, latitude: item.lat ?? item.latitude, longitude: item.lon ?? item.longitude }));
  const canvasContext = createCanvas(1, 1).getContext('2d');
  const report = {
    schema_version: 1, city: 'aachen', article_id: 'E022', reviewed_on: date,
    kind: 'scenic_illustrated_overview', canvas: size,
    geographic_accuracy: 'Approximate scene topology only. The labelled image is not an EPSG projection, scale map, site survey, current-weather image, or official stall plan.',
    source_artwork: { path: artworkPath, sha256: hash(artwork), bytes: artwork.length, ...size, artwork_type: 'Original AI-generated J-Connect seasonal illustration; no generated text is used.' },
    reference_style_images: [
      'assets/images/events/cologne-christmas-market-3d-winter-20261205.webp',
      'assets/images/events/duesseldorf-christmas-market-3d-winter-numbered-20261206.webp'
    ],
    venue_source: 'content/christmas-maps/venues.json', unchanged_source_coordinates: cityCoordinates,
    coordinate_source_sha256: hash(JSON.stringify(cityCoordinates)),
    composition_layers: ['Committed text-free scenic artwork', 'Deterministic SVG labels, title, leader lines and three numbered pins'],
    manual_topology_review: [
      'Markt is north of Rathaus; Katschhof is between Rathaus and Dom; Münsterplatz is south/southeast of Dom.',
      'Elisenbrunnen is southeast of Dom and recognisable by the low central rotunda and lateral colonnades.',
      'The Dom has a western tower, central octagonal dome and eastern Gothic glazed choir rather than Cologne-style twin towers.',
      'No Rhine, Ferris wheel, skating rink or adjacent main station has been copied from the comparison cities.'
    ],
    font_measurement: 'Skia via @napi-rs/canvas; SVG is rasterised with the installed Noto Serif CJK JP and Noto Sans CJK JP fonts.',
    languages: {}
  };
  for (const language of ['ja', 'en']) {
    const composed = compose(city, language, canvasContext);
    const encoded = await encode(sharp, artwork, [{ input: Buffer.from(composed.svg) }]);
    const outputPath = `assets/images/events/aachen-christmas-market-3d-winter-${language}-20261206.webp`;
    await fs.mkdir(path.join(root, path.dirname(outputPath)), { recursive: true });
    await fs.writeFile(path.join(root, outputPath), encoded.output);
    report.languages[language] = { asset: { path: outputPath, sha256: hash(encoded.output), bytes: encoded.output.length, ...size, webp_quality: encoded.quality }, pins: composed.pins, label_boxes: composed.boxes, text_measurements: composed.measurements, layout_checks: composed.checks };
  }
  const geometry = language => JSON.stringify(report.languages[language].pins.map(item => ({ number: item.number, point: item.illustration_anchor, box: item.label_box })));
  if (geometry('ja') !== geometry('en')) throw new Error('Japanese and English pin/label geometry differs.');
  report.shared_layout_check = 'Japanese and English pin anchors and label boxes are identical.';
  await fs.mkdir(path.join(root, path.dirname(reportPath)), { recursive: true });
  await fs.writeFile(path.join(root, reportPath), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ artwork: report.source_artwork, outputs: Object.values(report.languages).map(item => item.asset), report: reportPath }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
