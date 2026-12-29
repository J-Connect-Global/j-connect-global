import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compactPhotoCredit, loadArticlePhotoCredits } from './article-photo-credits.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const credits = loadArticlePhotoCredits(root);
const photos = new Set(credits.values());
const seen = new Set();
let articleCount = 0;
let photoCount = 0;
let editorialPhotoCount = 0;

for (const file of credits.keys()) {
  assert.ok(fs.existsSync(path.join(root, file)), `Missing credited photo: ${file}`);
}

for (const file of walk(path.join(root, 'germany', 'ja'))) {
  if (!file.endsWith('.html')) continue;
  const html = fs.readFileSync(file, 'utf8');
  const galleries = new Map();
  const article = readArticleBody(html).replace(/<div data-article-gallery="(?:[a-z0-9-]+:)?(\d+)"(?: data-gallery-asset="([a-z0-9-]+)")?>/g, (opening, index, name = 'cologne-venue-galleries') => {
    if (!galleries.has(name)) galleries.set(name, JSON.parse(fs.readFileSync(path.join(root, `assets/data/${name}-ja.json`), 'utf8')));
    const venueGalleries = galleries.get(name);
    assert.ok(venueGalleries[index], `Missing venue gallery: ${file} ${index}`);
    return opening + venueGalleries[index];
  });
  if (!article) continue;
  articleCount += 1;
  const label = path.relative(root, file);
  const hero = article.match(/<figure\b[^>]*class="[^"]*\barticle-hero-(?:media|figure)\b[^"]*"[^>]*>([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(hero, `${label}: missing article cover figure.`);
  const heroCaption = hero.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/)?.[1];
  assert.ok(heroCaption && /AI生成|生成AI|AI-generated|J-Connect|出典|Credit:|撮影[:：]|作者|Wikimedia|図解|イラスト|article-photo-credit--compact/.test(heroCaption),
    `${label}: cover image needs a visible source or creation credit.`);
  const images = [...article.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"[^>]*>/g)]
    .filter(([, src]) => credits.has(src));
  let creditedFigures = 0;
  for (const [, figure] of article.matchAll(/<figure\b[^>]*>([\s\S]*?)<\/figure>/g)) {
    const src = figure.match(/<img\b[^>]*?\ssrc="([^"]+)"/)?.[1];
    if (src?.endsWith('-editorial-photo.webp') || /-editorial-\d{3}\.webp$/.test(src || '')) {
      const editorialCaption = figure.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/)?.[1] || '';
      assert.match(editorialCaption, /<strong class="article-editorial-photo-credit">J-Connect編集部撮影<\/strong>/,
        `${label}: ${src} needs a visible editorial photography credit directly below the photo.`);
      assert.ok(fs.existsSync(path.join(root, src)), `${label}: missing editorial photograph ${src}.`);
      assert.doesNotMatch(editorialCaption, /未確認|未確定|とは断定していません|同定はしていない|特定していない/, `${label}: editorial photograph ${src} must describe confirmed subjects without unresolved editorial notes.`);
      editorialPhotoCount += 1;
    }
    const credit = credits.get(src);
    if (!credit) continue;
    const caption = figure.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/)?.[1];
    assert.ok(caption, `${label}: ${src} needs a caption immediately below the photo.`);
    const attribution = caption.match(/<span class="article-photo-credit( article-photo-credit--compact)?">([\s\S]*?)<\/span>/);
    assert.ok(attribution, `${label}: ${src} has no visible photo credit in its caption.`);
    verifyAttribution(attribution[2], credit, label, Boolean(attribution[1]));
    seen.add(credit);
    creditedFigures += 1;
    photoCount += 1;
  }
  assert.equal(creditedFigures, images.length, `${label}: a photo appears outside a credited figure.`);
}

// Collections provide a linked list of image sources and their license terms.
for (const relative of ['index.html', 'living/index.html', 'events/index.html', 'living/travel/index.html']) {
  const html = fs.readFileSync(path.join(root, 'germany/ja', relative), 'utf8');
  const attributions = [...html.matchAll(/<span class="article-photo-credit">([\s\S]*?)<\/span>/g)].map(match => match[1]);
  for (const [, src] of html.matchAll(/<img\b[^>]*?\ssrc="(\/assets\/images\/editorial\/[^"]+)"/g)) {
    const credit = credits.get(src);
    assert.ok(credit, `${relative}: missing photo register entry for ${src}`);
    const match = attributions.find(entry => entry.includes(`href="${escapeHtml(credit.source_url)}"`));
    assert.ok(match, `${relative}: no source listed for ${src}`);
    verifyAttribution(match, credit, relative);
    seen.add(credit);
  }
}

// A catalogue can use a resized derivative even when only the original is registered.
for (const section of ['living', 'events']) {
  for (const language of ['ja', 'en']) {
    const relative = `germany/${language}/${section}/index.html`;
    const html = fs.readFileSync(path.join(root, relative), 'utf8');
    const entries = [...html.matchAll(/<span class="article-photo-credit">([\s\S]*?)<\/span>/g)].map(match => match[1]);
    for (const [, src] of html.matchAll(/<img class="article-card-image" src="([^"]+)"/g)) {
      const credit = credits.get(src) || credits.get(src.replace(/-480w\.webp$/, '.webp'));
      if (!credit) continue;
      const match = entries.find(entry => entry.includes(`href="${escapeHtml(credit.source_url)}"`) &&
        entry.includes(`href="${escapeHtml(credit.license_url)}"`) &&
        (language === 'en' || entry.includes(escapeHtml(credit.author))));
      assert.ok(match, `${relative}: missing catalogue photo source or licence for ${src}`);
      if (language === 'ja') verifyAttribution(match, credit, relative);
      seen.add(credit);
    }
  }
}

function verifyAttribution(attribution, credit, label, compact = false) {
  // Official press pages can provide both the photograph and its permission terms.
  const links = [...attribution.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)]
    .map(([, href, text]) => [href, text]);
  const hasLink = (url, text) => links.some(([href, label]) => href === escapeHtml(url) && label === escapeHtml(text));
  if (compact) {
    const { sourceLabel, edits } = compactPhotoCredit(credit);
    assert.ok(hasLink(credit.source_url, sourceLabel), `${label}: incorrect compact photo source credit.`);
    if (edits) {
      assert.ok(hasLink(credit.license_url, credit.license), `${label}: incorrect compact photo license link.`);
      assert.ok(attribution.endsWith(` · ${escapeHtml(edits)}`), `${label}: missing compact photo modification disclosure.`);
    }
    return;
  }
  assert.ok(hasLink(credit.source_url, credit.source_name), `${label}: incorrect photo source link.`);
  assert.ok(hasLink(credit.license_url, credit.license), `${label}: incorrect photo license link.`);
  const author = credit.author_url
    ? `<a href="${escapeHtml(credit.author_url)}">${escapeHtml(credit.author)}</a>`
    : escapeHtml(credit.author);
  if (credit.author_url) {
    assert.ok(hasLink(credit.author_url, credit.author), `${label}: incorrect photo author link.`);
  }
  if (credit.credit_format === 'author-license-source') {
    assert.ok(attribution.startsWith(`${author} / <a`) && attribution.includes('</a> (via <a'),
      `${label}: incorrect author-requested photo credit format.`);
  } else {
    assert.ok(attribution.includes(`作者：${author}`), `${label}: missing photo author.`);
  }
  assert.ok(attribution.includes(`加工：${escapeHtml(credit.modifications)}`), `${label}: missing photo modification disclosure.`);
}

assert.ok(articleCount > 0, 'No generated articles were checked.');
const missingPlacements = [...photos].filter(credit => !credit.archived && !seen.has(credit));
assert.deepEqual(missingPlacements.map(credit => credit.files[0]), [], 'Registered photos without a credited placement.');
console.log(`Photo credits passed: ${articleCount} articles checked, ${photoCount} credited placements, ${seen.size} distinct external photos, ${editorialPhotoCount} editorial photos.`);

// A guide can contain nested article cards and may use a different sidebar.
function readArticleBody(html) {
  const opening = /<article\b[^>]*class="[^"]*\barticle-content-shell\b[^"]*"[^>]*>/i.exec(html);
  if (!opening) return '';
  const start = opening.index + opening[0].length;
  const tags = /<\/?article\b[^>]*>/gi;
  tags.lastIndex = start;
  let depth = 1;
  for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
    depth += tag[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(start, tag.index);
  }
  throw new Error('Article wrapper is missing its closing tag.');
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
