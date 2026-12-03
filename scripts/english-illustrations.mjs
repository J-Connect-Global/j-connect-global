import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = 'assets/images/living/';
const maps = fs.readdirSync(path.join(root, directory)).filter(name => name.endsWith('-route-overview.svg'));
const labels = JSON.parse(fs.readFileSync(path.join(root, 'content/english-ui/map-labels.json'), 'utf8'));
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

export function englishIllustrationUrl(value) {
  const prefix = 'https://j-connect-global.com';
  const relative = value.startsWith(prefix + '/') ? value.slice(prefix.length) : value;
  if (!relative.startsWith('/' + directory)) return value;
  if (!maps.includes(relative.slice(directory.length + 1))) return value;
  return value.replace('/assets/images/living/', '/assets/images/en/living/');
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
  for (const name of maps) {
    const original = '/' + directory + name;
    const svg = fs.readFileSync(path.join(root, original), 'utf8');
    const translated = svg.replace('<svg ', '<svg lang="en" xml:lang="en" ')
      .replace(/>([^<>]+)</gu, (_, content) => '>' + mapLabel(content) + '<');
    const output = path.join(root, englishIllustrationUrl(original));
    fs.mkdirSync(path.dirname(output), {recursive: true});
    fs.writeFileSync(output, translated);
  }
}
