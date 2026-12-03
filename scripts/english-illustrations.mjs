import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = 'assets/images/living/';
const maps = fs.readdirSync(path.join(root, directory)).filter(name => name.endsWith('-route-overview.svg'));
const labels = JSON.parse(fs.readFileSync(path.join(root, 'content/english-ui/map-labels.json'), 'utf8'));
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const catalogue = Object.assign({}, ...fs.readdirSync(path.join(root, 'content/english-ui'))
  .filter(name => /^illustration-labels-\d+\.json$/.test(name))
  .map(name => JSON.parse(fs.readFileSync(path.join(root, 'content/english-ui', name), 'utf8'))));
const originals = new Set([...maps.map(name => directory + name), ...Object.keys(catalogue)]);

export function englishIllustrationUrl(value) {
  const prefix = 'https://j-connect-global.com';
  const relative = value.startsWith(prefix + '/') ? value.slice(prefix.length) : value;
  const pathname = relative.split(/[?#]/, 1)[0];
  if (!originals.has(pathname.slice(1))) return value;
  return value.replace('/assets/images/', '/assets/images/en/');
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
  for (const file of originals) {
    const original = '/' + file;
    const svg = fs.readFileSync(path.join(root, original), 'utf8');
    const entries = catalogue[file];
    const used = new Set();
    const translated = svg.replace('<svg ', '<svg lang="en" xml:lang="en" ')
      .replace(/>([^<>]+)</gu, (_, content) => {
        if (!entries) return '>' + mapLabel(content) + '<';
        if (!japanese.test(content) && !Object.hasOwn(entries, content)) return '>' + content + '<';
        if (!Object.hasOwn(entries, content)) throw new Error('Untranslated illustration label in ' + file + ': ' + content);
        const english = entries[content];
        if (!english || japanese.test(english) || /[<>]|&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(english)) {
          throw new Error('Invalid English illustration label in ' + file + ': ' + english);
        }
        used.add(content);
        return '>' + english + '<';
      }).replace(/\baria-label="([^"]*)"/gu, (attribute, content) => {
        if (!japanese.test(content)) return attribute;
        const english = entries ? entries[content] : mapLabel(content);
        if (!english || japanese.test(english) || english.includes('"')) throw new Error('Untranslated illustration aria-label in ' + file + ': ' + content);
        used.add(content);
        return 'aria-label="' + english + '"';
      });
    if (entries) for (const key of Object.keys(entries)) {
      if (!used.has(key)) throw new Error('Stale illustration label in ' + file + ': ' + key);
    }
    const output = path.join(root, englishIllustrationUrl(original));
    fs.mkdirSync(path.dirname(output), {recursive: true});
    fs.writeFileSync(output, translated);
  }
}

export function checkEnglishIllustrations(siteDir) {
  const found = new Set();
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (file.endsWith('.html')) {
        for (const [, url] of fs.readFileSync(file, 'utf8').matchAll(/\b(?:src|href)="(?:https:\/\/j-connect-global\.com)?(\/assets\/images\/[^"?#]+\.svg)(?:[^" ]*)"/g)) {
          found.add(url);
        }
      }
    }
  }
  walk(path.join(siteDir, 'germany/en'));
  const untranslated = [];
  for (const url of found) {
    const file = path.join(siteDir, url);
    if (!fs.existsSync(file)) continue; // Existing link validation reports absent files.
    const svg = fs.readFileSync(file, 'utf8');
    if ([...svg.matchAll(/>([^<>]+)</gu)].some(([, value]) => japanese.test(value)) ||
        [...svg.matchAll(/\baria-label="([^"]*)"/gu)].some(([, value]) => japanese.test(value))) untranslated.push(url);
  }
  console.log(`English SVG illustration coverage: ${found.size - untranslated.length}/${found.size}`);
  if (untranslated.length) throw new Error('Untranslated illustrations:\n' + untranslated.sort().join('\n'));
}
