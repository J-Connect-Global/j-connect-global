import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, serialize } from 'parse5';

const root = fileURLToPath(new URL('../', import.meta.url));
const catalogDir = path.join(root, 'content/english');
const origin = 'https://j-connect-global.com';
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const attributes = new Set(['alt', 'title', 'aria-label', 'placeholder', 'data-share-title', 'data-share-text']);
const shared = readCatalog('shared');
const routes = new Set();

function readCatalog(name) {
  return JSON.parse(fs.readFileSync(path.join(catalogDir, name + '.json'), 'utf8'));
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

function englishUrl(value) {
  if (!value.startsWith('/') && !value.startsWith(origin + '/')) return value;
  const url = new URL(value, origin);
  if (url.origin !== origin || !routes.has(url.pathname)) return value;
  url.pathname = url.pathname.replace('/germany/ja/', '/germany/en/');
  return value.startsWith('/') ? url.pathname + url.search + url.hash : url.href;
}

function render(source, catalog, missing) {
  const tree = parse(source);
  function translate(text) {
    const key = text.trim();
    if (key === '）' && text.trim() === '）') return text.replace('）', '.');
    if (!japanese.test(key)) return text;
    let result = catalog[key] ?? shared[key];
    if (!result) {
      const match = key.match(/^(.+?)( \| J-Connect Germany| のイメージ)$/);
      if (match && catalog[match[1]]) {
        result = catalog[match[1]] + (match[2].startsWith(' |') ? match[2] : ' — cover image');
      }
    }
    if (!result) {
      missing.add(key);
      return text;
    }
    return text.replace(key, () => result);
  }

  function schema(value, key) {
    if (typeof value === 'string') return key === 'inLanguage' && value === 'ja' ? 'en' : translate(englishUrl(value));
    if (Array.isArray(value)) return value.map(item => schema(item));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([field, item]) => [field, schema(item, field)]));
    }
    return value;
  }

  function visit(node) {
    const attr = name => node.attrs?.find(entry => entry.name === name);
    if (node.tagName === 'script') {
      if (attr('type')?.value === 'application/ld+json') {
        const text = node.childNodes[0];
        text.value = JSON.stringify(schema(JSON.parse(text.value))).replaceAll('<', '\\u003c');
      }
      return;
    }
    if (node.tagName === 'style') return;
    if (node.nodeName === '#text') node.value = translate(node.value);
    const isSwitch = attr('data-edition') !== undefined;
    for (const item of node.attrs || []) {
      if (attributes.has(item.name)) item.value = translate(item.value);
      if (['href', 'action', 'data-share-url'].includes(item.name) && !isSwitch && !attr('hreflang')) item.value = englishUrl(item.value);
      if (node.tagName === 'html' && item.name === 'lang') item.value = 'en';
      if (node.tagName === 'meta' && item.name === 'content') {
        if (attr('property')?.value === 'og:locale') item.value = 'en_GB';
        else if (attr('name')?.value === 'robots') item.value = 'noindex,follow';
        else item.value = translate(englishUrl(item.value));
      }
    }
    if (isSwitch) {
      attr('href').value = attr('href').value.replace('/germany/en/', '/germany/ja/');
      attr('lang').value = attr('hreflang').value = 'ja';
      node.childNodes[0].value = '日本語';
      return;
    }
    for (const child of node.childNodes || []) visit(child);
  }
  visit(tree);
  return serialize(tree) + '\n';
}

const catalogs = walk(catalogDir).filter(f => f.endsWith('.json') && f !== path.join(catalogDir, 'shared.json'));
for (const file of catalogs) {
  const slug = path.relative(catalogDir, file).split(path.sep).join('/').slice(0, -5);
  routes.add('/germany/ja/' + (slug === 'index' ? '' : slug + '/'));
}

// Inventory is also usable against the final Pages artifact, including generated detail routes.
const inventory = process.argv.includes('--inventory');
const fullCoverage = process.argv.includes('--check-coverage');
const sourceRoot = process.argv.includes('--site-dir')
  ? path.resolve(process.argv[process.argv.indexOf('--site-dir') + 1]) : root;
const expected = walk(path.join(sourceRoot, 'germany/ja')).filter(file => file.endsWith('/index.html'))
  .map(file => '/' + path.relative(sourceRoot, path.dirname(file)).split(path.sep).join('/') + '/');
if (fullCoverage) {
  const absent = expected.filter(route => !routes.has(route));
  console.log(`English route coverage: ${expected.length - absent.length}/${expected.length}`);
  if (absent.length) {
    console.error(absent.join('\n'));
    process.exitCode = 1;
  }
}
for (const route of (inventory ? expected : routes)) {
  const key = route.slice('/germany/ja/'.length, -1) || 'index';
  const missing = new Set();
  const source = fs.readFileSync(path.join(sourceRoot, route, 'index.html'), 'utf8');
  const result = render(source, routes.has(route) ? readCatalog(key) : {}, missing);
  if (inventory) {
    console.log(JSON.stringify({key, missing: [...missing]}));
    continue;
  }
  if (missing.size) {
    if (process.argv.includes('--missing')) console.log(JSON.stringify({key, missing: [...missing]}));
    else console.error(key + ': ' + missing.size + ' untranslated passages. Run with --missing to inspect.');
    process.exitCode = 1;
    continue;
  }
  const dest = path.join(root, route.replace('/ja/', '/en/'), 'index.html');
  if (!process.argv.includes('--missing') && !fullCoverage) {
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, result);
  }
}
