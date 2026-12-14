import fs from 'node:fs';
import path from 'node:path';
import { parse, serialize } from 'parse5';

const origin = 'https://j-connect-global.com';
const japaneseRoot = '/germany/ja/';
const englishRoot = '/germany/en/';
const attr = (node, name) => node.attrs?.find(entry => entry.name === name)?.value;

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : entry.name === 'index.html' ? [file] : [];
  });
}

function readPage(file) {
  const tree = parse(fs.readFileSync(file, 'utf8'));
  const html = tree.childNodes.find(node => node.tagName === 'html');
  const head = html?.childNodes.find(node => node.tagName === 'head');
  const canonical = head?.childNodes.find(node => node.tagName === 'link' && attr(node, 'rel') === 'canonical');
  const robotsTags = head?.childNodes.filter(node => node.tagName === 'meta' && attr(node, 'name')?.toLowerCase() === 'robots') || [];
  if (!head || !canonical || robotsTags.length !== 1) throw new Error(`Edition metadata requires exactly one robots tag and a canonical: ${file}`);
  const [robots] = robotsTags;
  return { tree, html, head, canonical, robots, file };
}

function indexable(page) {
  const tokens = attr(page.robots, 'content').toLowerCase().split(/[\s,]+/);
  return tokens.includes('index') && tokens.includes('follow') && !tokens.includes('noindex') && !tokens.includes('nofollow');
}

function setAlternates(page, ja, en) {
  page.head.childNodes = page.head.childNodes.filter(node => !(node.tagName === 'link' && attr(node, 'rel') === 'alternate' && attr(node, 'hreflang')));
  for (const [lang, href] of [['ja', ja], ['en', en], ['x-default', ja]]) {
    page.head.childNodes.push({ nodeName: 'link', tagName: 'link', namespaceURI: 'http://www.w3.org/1999/xhtml',
      attrs: [{ name: 'rel', value: 'alternate' }, { name: 'hreflang', value: lang }, { name: 'href', value: href }],
      childNodes: [], parentNode: page.head });
  }
}

// The committed source stays in preview mode. Only a deliberately enabled,
// complete Pages artifact is allowed to expose English canonical sitemap URLs.
export function publishEnglishEdition({ siteDir, catalogDir, enabled }) {
  if (!enabled) return { enabled: false };
  const jaDir = path.join(siteDir, japaneseRoot);
  const sitemapFile = path.join(siteDir, 'sitemap.xml');
  const sitemap = fs.readFileSync(sitemapFile, 'utf8');
  const entries = [...sitemap.matchAll(/<url>\s*([\s\S]*?)<\/url>/g)];
  const indexed = new Map(entries.map(([block, inner]) => [inner.match(/<loc>\s*([^<]+?)\s*<\/loc>/)?.[1], block]));
  if ([...indexed.keys()].some(url => !url?.startsWith(origin + japaneseRoot))) throw new Error('Japanese sitemap must be the source of the English release.');

  const pairs = [];
  const missing = [];
  for (const source of walk(jaDir)) {
    const relative = path.relative(jaDir, source).split(path.sep).join('/');
    const key = relative === 'index.html' ? 'index' : relative.slice(0, -'/index.html'.length);
    const target = path.join(siteDir, englishRoot, relative);
    // Generated public records deliberately use the poster's original text and
    // therefore do not need a per-record translation catalogue.
    const originalRecord = /<html\b[^>]*\bdata-generated-public-detail="(?:community|jobs)"/.test(fs.readFileSync(source, 'utf8'));
    if ((!originalRecord && !fs.existsSync(path.join(catalogDir, `${key}.json`))) || !fs.existsSync(target)) {
      missing.push(japaneseRoot + relative.replace(/index\.html$/, ''));
      continue;
    }
    const ja = origin + japaneseRoot + relative.replace(/index\.html$/, '');
    const en = origin + englishRoot + relative.replace(/index\.html$/, '');
    pairs.push({ ja, en, source: readPage(source), target: readPage(target) });
  }
  if (missing.length) throw new Error(`English publication blocked: ${missing.length} untranslated route(s): ${missing.join(', ')}`);
  const byJa = new Map(pairs.map(pair => [pair.ja, pair]));
  if (!pairs.length || !indexed.has(origin + japaneseRoot)) throw new Error('English publication requires the Japanese homepage.');

  // Validate all metadata before making any change. Never index utility,
  // sample, private, expired, or otherwise excluded Japanese routes in English.
  for (const pair of pairs) {
    if (attr(pair.source.html, 'lang') !== 'ja' || attr(pair.target.html, 'lang') !== 'en') throw new Error(`Invalid paired language: ${pair.ja}`);
    if (indexed.has(pair.ja)) {
      if (!indexable(pair.source) || attr(pair.source.canonical, 'href') !== pair.ja || attr(pair.target.canonical, 'href') !== pair.en) {
        throw new Error(`Invalid indexed edition pair: ${pair.ja}`);
      }
    } else if (!attr(pair.target.robots, 'content').toLowerCase().split(/[\s,]+/).includes('noindex')) {
      throw new Error(`Excluded English page must explicitly remain noindex: ${pair.en}`);
    }
  }
  for (const ja of indexed.keys()) if (!byJa.has(ja)) throw new Error(`Sitemap lacks a verified edition pair: ${ja}`);

  const redirectFile = path.join(siteDir, 'index.html');
  const redirect = fs.readFileSync(redirectFile, 'utf8');
  if (!redirect.includes('</main>')) throw new Error('English release requires the root redirect fallback.');

  const additional = [];
  for (const [ja, block] of indexed) {
    const pair = byJa.get(ja);
    pair.target.robots.attrs.find(entry => entry.name === 'content').value = 'index, follow';
    setAlternates(pair.source, ja, pair.en);
    setAlternates(pair.target, ja, pair.en);
    for (const page of [pair.source, pair.target]) fs.writeFileSync(page.file, serialize(page.tree) + '\n');
    additional.push(block.replace(ja, pair.en));
  }
  fs.writeFileSync(sitemapFile, sitemap.replace('</urlset>', `${additional.join('\n')}\n</urlset>`));
  const fallback = '<p lang="en"><a href="/germany/en/">Open the English edition of J-Connect Germany</a></p>';
  fs.writeFileSync(redirectFile, redirect.replace('</main>', fallback + '\n  </main>'));
  return { enabled: true, routes: pairs.length, indexed: indexed.size };
}
