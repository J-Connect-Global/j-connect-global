import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = 'assets/images/living/';
const maps = fs.readdirSync(path.join(root, directory)).filter(name => name.endsWith('-route-overview.svg'));
const labels = JSON.parse(fs.readFileSync(path.join(root, 'content/english-ui/map-labels.json'), 'utf8'));
const catalogueDir = path.join(root, 'content/english-ui');
const diagramByUrl = new Map();
for (const filename of fs.readdirSync(catalogueDir).filter(name => /^illustration-labels-\d+\.json$/.test(name))) {
  const catalogue = JSON.parse(fs.readFileSync(path.join(catalogueDir, filename), 'utf8'));
  for (const [file, entries] of Object.entries(catalogue)) {
    const url = '/' + file;
    if (diagramByUrl.has(url)) throw new Error('Duplicate illustration catalogue: ' + url);
    diagramByUrl.set(url, entries);
  }
}
const sources = new Set(maps.map(name => '/' + directory + name));
for (const [url, translations] of [...diagramByUrl]) {
  sources.add(url);
  const mobile = url.replace(/\.svg$/, '-mobile.svg');
  if (fs.existsSync(path.join(root, mobile))) {
    sources.add(mobile);
    diagramByUrl.set(mobile, translations);
  }
}
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

export function englishIllustrationUrl(value) {
  const prefix = 'https://j-connect-global.com';
  const relative = value.startsWith(prefix + '/') ? value.slice(prefix.length) : value;
  const pathname = relative.split(/[?#]/, 1)[0];
  return sources.has(pathname) ? value.replace(/\/assets\/(images|img)\//, '/assets/$1/en/') : value;
}

function mapLabel(text) {
  if (labels[text]) return labels[text];
  if (!japanese.test(text)) return text;
  const title = text.match(/^(.+)の主要観光地$/u);
  if (title) return 'Destinations in ' + mapLabel(title[1]);
  const distance = text.match(/^約(\d+ km)$/u);
  if (distance) return '≈' + distance[1];
  const description = text.match(/^(.+)と周辺国、北を上にした地図。(.+)。地図データ Natural Earth。$/u);
  if (description) {
    const destinations = description[2].split('、').map(item => {
      const [, number, place] = item.match(/^(\d+) (.+)$/u);
      return number + '. ' + mapLabel(place);
    });
    return 'North-up map of ' + mapLabel(description[1]) + ' and neighbouring countries. ' +
      destinations.join(', ') + '. Map data: Natural Earth.';
  }
  throw new Error('Untranslated map label: ' + text);
}

export function buildEnglishIllustrations() {
  const usedByCatalogue = new Map();
  for (const original of sources) {
    const name = path.basename(original);
    const svg = fs.readFileSync(path.join(root, original), 'utf8');
    const diagram = diagramByUrl.get(original);
    function translate(content) {
      if (!japanese.test(content) && !(diagram && Object.hasOwn(diagram, content))) return content;
      if (diagram) {
        if (!usedByCatalogue.has(diagram)) usedByCatalogue.set(diagram, new Set());
        usedByCatalogue.get(diagram).add(content);
      }
      const label = diagram ? diagram[content] : mapLabel(content);
      if (!label || japanese.test(label)) throw new Error('Untranslated illustration text in ' + name + ': ' + content);
      return label.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    }
    let translated = svg.replace(/<svg\b[^>]*>/u, tag => tag.replace(/\s+(?:xml:)?lang="[^"]*"/gu, '').replace('<svg', '<svg lang="en" xml:lang="en"'))
      .replace(/>([^<>]+)</gu, (_, content) => '>' + translate(content) + '<')
      .replace(/aria-label="([^"]+)"/gu, (_, content) => 'aria-label="' + translate(content) + '"');
    // Keep the longer English sea label clear of the Marrakesh marker.
    if (name === 'morocco-route-overview.svg') {
      translated = translated.replace(/<text (?=[^>]+>Atlantic Ocean<)/, '<text transform="translate(-32 0)" ');
    }
    if (name === 'berlin-weekend-route.svg') {
      translated = translated.replace('<text x="34" y="8">Hackescher Markt',
        '<text x="-28" y="8" text-anchor="end">Hackescher Markt');
    }
    const output = path.join(root, englishIllustrationUrl(original));
    fs.mkdirSync(path.dirname(output), {recursive: true});
    fs.writeFileSync(output, translated);
  }
  for (const [url, entries] of diagramByUrl) {
    for (const key of Object.keys(entries)) {
      if (!usedByCatalogue.get(entries)?.has(key)) throw new Error('Stale illustration label in ' + url + ': ' + key);
    }
  }
}

export function checkEnglishIllustrations(siteDir) {
  const found = new Set();
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (file.endsWith('.html')) {
        const html = fs.readFileSync(file, 'utf8');
        for (const [, value] of html.matchAll(/\b(?:src|srcset|href)="([^"]+)"/g)) {
          for (const [, url] of value.matchAll(/(?:^|,\s*)(?:https:\/\/j-connect-global\.com)?(\/assets\/(?:images|img)\/[^"?#,\s]+\.svg)(?=$|[,\s?#])/g)) found.add(url);
        }
      }
    }
  }
  walk(path.join(siteDir, 'germany/en'));
  const untranslated = [];
  for (const url of found) {
    const file = path.join(siteDir, url);
    if (!fs.existsSync(file)) throw new Error('Missing English illustration: ' + url);
    const svg = fs.readFileSync(file, 'utf8');
    if ([...svg.matchAll(/>([^<>]+)</gu)].some(([, value]) => japanese.test(value)) ||
        [...svg.matchAll(/\baria-label="([^"]*)"/gu)].some(([, value]) => japanese.test(value))) untranslated.push(url);
  }
  console.log(`English SVG illustration coverage: ${found.size - untranslated.length}/${found.size}`);
  if (untranslated.length) throw new Error('Untranslated illustrations:\n' + untranslated.sort().join('\n'));
}
