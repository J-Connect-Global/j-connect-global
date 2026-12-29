import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontMatter } from './sync-content-frontmatter.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const livingDir = path.join(root, 'content', 'living');
const routeData = JSON.parse(read('data/tourism-route-overviews.json'));
const livingRegistry = JSON.parse(read('content/registry/living.json'));
const routeSlugs = new Set(routeData.routes.map((route) => route.slug));
const routesBySlug = new Map(routeData.routes.map((route) => [route.slug, route]));

for (const route of routeData.routes) {
  const illustrationAsset = route.illustration?.asset || '';
  assert(/^\/assets\/(?:img|images)\/[a-z0-9._/-]+\.webp$/i.test(illustrationAsset), `${route.slug}: missing generated illustrated map reference`);
  const illustrationFile = path.join(root, normalizeRepoPath(illustrationAsset));
  assert(fs.existsSync(illustrationFile), `${route.slug}: generated illustrated background is missing`);
  assert(fs.statSync(illustrationFile).size <= 750000, `${route.slug}: illustrated background exceeds 750 KB`);
  assert(route.geography.orientation === 'north-up', `${route.slug}: verified geographic route must be north-up`);
  assert(/^https:\/\//.test(route.geography.source || ''), `${route.slug}: verified geographic route must cite an HTTPS source`);
  assert(/^\d{4}-\d{2}-\d{2}$/.test(route.geography.verified_at || ''), `${route.slug}: missing geography verification date`);
  if (route.asset) {
    assert(route.asset === illustrationAsset, `${route.slug}: external route asset must be the supplied illustrated map`);
    assert(Number.isInteger(route.asset_dimensions?.width) && Number.isInteger(route.asset_dimensions?.height), `${route.slug}: external route asset dimensions are missing`);
    for (const width of [480, 768]) {
      const responsiveAsset = route.asset.replace(/\.webp$/i, `-${width}w.webp`);
      assert(fs.existsSync(path.join(root, normalizeRepoPath(responsiveAsset))), `${route.slug}: responsive ${width}px route map is missing`);
    }
  }
  for (const node of route.nodes) {
    assert(Number.isFinite(node.latitude) && Number.isFinite(node.longitude), `${route.slug}: ${node.id} lacks verified coordinates`);
    assert(/^https:\/\/www\.openstreetmap\.org\/(?:node|way|relation)\/\d+$/.test(node.source || ''), `${route.slug}: ${node.id} lacks a direct OpenStreetMap object source`);
  }
}

const articles = fs.readdirSync(livingDir)
  .filter((name) => name.endsWith('.md'))
  .map((name) => {
    const markdown = fs.readFileSync(path.join(livingDir, name), 'utf8');
    return { name, markdown, meta: parseFrontMatter(markdown), body: stripFrontmatter(markdown) };
  })
  .filter((article) => article.meta.category === '観光');

const countryGuides = articles.filter(article => article.meta.guide_scope === 'country');
const cityGuides = articles.filter(article => article.meta.guide_scope !== 'country');
assert(cityGuides.length === routeData.routes.length, `City tourism content (${cityGuides.length}) and route data (${routeData.routes.length}) must match`);
assert(cityGuides.length === 22, `The reviewed city baseline contains 22 tourism articles; found ${cityGuides.length}`);

const registrySlugs = new Set(livingRegistry.filter((item) => item.category === '観光').map((item) => item.slug));
const contentSlugs = new Set(articles.map((article) => article.meta.slug));
assertSameSet(contentSlugs, registrySlugs, 'tourism content and living registry');
assertSameSet(new Set(cityGuides.map(article => article.meta.slug)), routeSlugs, 'city tourism content and route data');

const travelHubExpectations = new Map([
  ['area', articles.length],
  ['weekend', 17],
  ['family', 3],
  ['relax', 3]
]);
const sitemap = read('sitemap.xml');
for (const [slug, expectedCards] of travelHubExpectations) {
  const url = `/germany/ja/living/travel/${slug}/`;
  const html = read(`germany/ja/living/travel/${slug}/index.html`);
  assert(count(html, 'data-travel-hub-card') === expectedCards, `${slug} travel hub must render ${expectedCards} registry-driven cards`);
  assert(!/準備中|このPRでは構造だけ/.test(html), `${slug} travel hub still exposes placeholder copy`);
  assert(/<meta name="robots" content="index, follow">/.test(html), `${slug} travel hub must be indexable after receiving substantive content`);
  assert(!/fonts\.(?:googleapis|gstatic)\.com/.test(html), `${slug} travel hub must not load third-party web fonts`);
  assert(sitemap.includes(`<loc>https://j-connect-global.com${url}</loc>`), `${slug} travel hub is missing from sitemap`);
}

for (const article of articles) {
  const { slug } = article.meta;
  const isCountry = article.meta.guide_scope === 'country';
  const externalRouteAsset = routesBySlug.get(slug)?.asset || '';
  if (isCountry) {
    const countryMap = `/assets/images/living/${slug.replace(/-travel-guide$/, '')}-route-overview.svg`;
    assert(article.body.includes(countryMap), `${slug}: country overview map missing`);
    assert(fs.existsSync(path.join(root, normalizeRepoPath(countryMap))), `${slug}: country overview map asset missing`);
    assert(article.body.includes('地図データ：Natural Earth') && article.body.includes('https://www.google.com/maps/search/'), `${slug}: country overview source or destination map links missing`);
    const countrySvg = read(normalizeRepoPath(countryMap));
    assert(/<title\b[^>]*>[^<]+<\/title>/i.test(countrySvg) && /<desc\b[^>]*>[^<]+<\/desc>/i.test(countrySvg), `${slug}: country map must have accessible title and description`);
    assert(countrySvg.includes('Natural Earth') && /<path data-country-outline="true" d="[^"]{100,}"/.test(countrySvg), `${slug}: country map must include a sourced geographic outline`);
    assert(!/<script\b|<foreignObject\b|\b(?:href|xlink:href)=["']https?:|data:image|base64/i.test(countrySvg), `${slug}: country map contains prohibited active or external content`);
    const editorialPhotos = new Set([...article.markdown.matchAll(/\/assets\/images\/living\/[^\s)"\n]*editorial[^\s)"\n]*\.webp/g)].map(match => match[0]));
    assert(editorialPhotos.size === 0 || editorialPhotos.size >= 10, `${slug}: expected at least ten distinct editorial photographs, found ${editorialPhotos.size}`);
    assert(article.body.indexOf(countryMap) / article.body.length <= 0.25, `${slug}: country overview must be near the start`);
  }
  const atlas = slug === 'duesseldorf-weekend-trips';
  const route = routesBySlug.get(slug);
  const routeSrc = externalRouteAsset || `/assets/images/living/routes/${slug}-route-overview.svg`;
  if (atlas) {
    assert(count(article.body, ':::travel-atlas-map') === 1, `${slug}: expected one numbered atlas`);
    assert(article.body.indexOf(':::travel-atlas-map') / article.body.length <= 0.25, `${slug}: numbered overview must be near the start`);
  } else if (!isCountry) {
    const routeMatches = article.body.match(new RegExp(escapeRegExp(routeSrc), 'g')) || [];
    assert(routeMatches.length === 1, `${slug}: expected one route overview in Markdown`);
    assert(article.body.indexOf(routeSrc) / article.body.length <= 0.25, `${slug}: route overview must be within the first 25% of the body`);
    assert(article.body.includes(`![${route.alt}](${routeSrc} "${route.caption || routeData.caption}")`), `${slug}: route overview alt text or disclosure caption is stale`);

    if (externalRouteAsset) {
      assert(fs.existsSync(path.join(root, normalizeRepoPath(routeSrc))), `${slug}: replacement WebP is missing`);
    } else {
      for (const suffix of ['-route-overview.svg', '-route-overview-mobile.svg']) {
        const relative = `assets/images/living/routes/${slug}${suffix}`;
        const svg = read(relative);
        assert(/<svg\b[^>]*\bwidth="\d+"[^>]*\bheight="\d+"[^>]*\bviewBox="0 0 \d+ \d+"/i.test(svg), `${relative}: missing safe intrinsic dimensions/viewBox`);
        assert(/<title\b[^>]*>[^<]+<\/title>/i.test(svg), `${relative}: missing title`);
        assert(/<desc\b[^>]*>[^<]+<\/desc>/i.test(svg), `${relative}: missing desc`);
        assert(!/<script\b|<foreignObject\b|\b(?:href|xlink:href)=["']https?:|data:image|base64/i.test(svg), `${relative}: contains prohibited active or external content`);
        assert(svg.includes(`<image href="${route.illustration.asset}"`), `${relative}: generated background is not embedded`);
        assert(svg.includes('AI背景') && svg.includes('OSM地点確認'), `${relative}: AI/OSM disclosure is missing`);
      }
    }

  }

  const headings = [...article.body.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim());
  assert(headings.filter((heading) => heading === 'まとめ').length === 1, `${slug}: expected exactly one まとめ heading`);
  assert(headings.at(-1) === 'まとめ', `${slug}: まとめ must be the final h2`);
  assert(!headings.some((heading) => /失敗|ミス/.test(heading)), `${slug}: blame-oriented heading remains`);
  assert(!headings.includes('関連記事'), `${slug}: standalone related articles heading remains`);
  assert(article.body.includes('/germany/ja/living/germany-train-travel-guide/#'), `${slug}: missing contextual train guide anchor`);
  assert(article.body.includes('/germany/ja/learn-german/travel-german-phrases/#'), `${slug}: missing contextual travel German anchor`);
  assert((article.body.match(/\]\(\/germany\/ja\//g) || []).length >= 3, `${slug}: expected at least three contextual internal links`);
  assert((article.body.match(/\*\*確認手順\*\*/g) || []).length >= 2, `${slug}: expected at least two major official verification procedures`);

  const htmlRel = `germany/ja/living/${slug}/index.html`;
  const html = read(htmlRel);
  if (atlas) {
    assert(html.includes('class="christmas-atlas-map-panel travel-atlas'), `${slug}: rendered numbered map missing`);
    assert(count(html, 'data-travel-map-mode="illustrated-only"') === 3, `${slug}: expected one numbered map per trip duration`);
    assert(html.includes('data-guide-media=""'), `${slug}: Google map switch must be disabled`);
    assert(count(html, 'data-gallery-asset="duesseldorf-weekend-trips-venue-galleries"') === 33, `${slug}: expected 33 destination galleries`);
  } else if (isCountry) {
    assert(html.includes(`src="/assets/images/living/${slug.replace(/-travel-guide$/, '')}-route-overview.svg"`), `${slug}: rendered country overview is absent`);
  } else if (externalRouteAsset) {
    assert(new RegExp(`<img src="${escapeRegExp(routeSrc)}"[^>]*width="${route.asset_dimensions.width}"[^>]*height="${route.asset_dimensions.height}"[^>]*loading="lazy"[^>]*decoding="async"`).test(html), `${slug}: generated HTML lacks WebP intrinsic dimensions or loading attributes`);
    assert(html.includes(routeSrc.replace(/\.webp$/i, '-480w.webp')), `${slug}: generated HTML lacks the 480px route map`);
    assert(html.includes(routeSrc.replace(/\.webp$/i, '-768w.webp')), `${slug}: generated HTML lacks the 768px route map`);
  } else {
    assert(html.includes(`<source media="(max-width: 600px)" srcset="/assets/images/living/routes/${slug}-route-overview-mobile.svg">`), `${slug}: generated HTML does not use mobile SVG source`);
    assert(new RegExp(`<img src="${escapeRegExp(routeSrc)}"[^>]*width="820"[^>]*height="520"`).test(html), `${slug}: generated HTML lacks SVG intrinsic dimensions`);
  }
  assert(count(html, 'class="article-sidebar-card article-sidebar-toc"') === 1, `${slug}: desktop sidebar TOC count is not one`);
  assert(count(html, 'class="article-mobile-toc"') === 1, `${slug}: mobile collapsible TOC count is not one`);
  const articleBody = html.match(/<div class="article-body">([\s\S]*?)<\/article>/)?.[1] || '';
  assert(!/article-(?:sidebar|mobile)-toc/.test(articleBody), `${slug}: duplicate TOC found in central article column`);
  // Iran is a non-travel cultural guide: keep its exact map heading and verify
  // both the source and rendered article distinguish orientation from a route.
  if (slug === 'iran-culture-guide') {
    assert(headings.includes('地図で都市・遺跡の位置関係を知る'), `${slug}: cultural map heading missing`);
    assert(html.includes('href="#地図で都市-遺跡の位置関係を知る"'), `${slug}: cultural map heading missing from TOC`);
    assert(articleBody.includes('<h2 id="地図で都市-遺跡の位置関係を知る">地図で都市・遺跡の位置関係を知る</h2>'), `${slug}: cultural map heading target missing`);
    assert(article.body.includes('番号は旅行の順路ではなく、渡航・現地移動を勧めるものでもありません。'), `${slug}: map must disavow an itinerary or travel recommendation`);
    assert(articleBody.includes('番号は旅行の順路ではなく、渡航・現地移動を勧めるものでもありません。'), `${slug}: rendered map must disavow an itinerary or travel recommendation`);
  } else {
    assert(html.includes('href="#位置関係と基本ルート"'), `${slug}: route heading missing from TOC`);
  }
  assert(html.includes('href="#まとめ"'), `${slug}: summary heading missing from TOC`);
  const summaryIndex = html.indexOf('id="まとめ"');
  const officialIndex = html.indexOf('class="related-section official-source-section"');
  const relatedIndex = html.indexOf('<h3>関連記事</h3>');
  assert(summaryIndex >= 0 && officialIndex > summaryIndex, `${slug}: generated official sources must follow the summary`);
  assert(relatedIndex < 0 || relatedIndex > officialIndex, `${slug}: related articles must follow official sources`);
}

const css = read('assets/css/jconnect-ui.css');
assert(/\.related-section ul,[\s\S]*?\.official-source-section ul[\s\S]*?padding-inline-start:/m.test(css), 'Related/official lists need explicit inline padding');
assert(/\.related-section li \+ li,[\s\S]*?\.official-source-section li \+ li[\s\S]*?margin-top:/m.test(css), 'Related/official list items need explicit spacing');

for (const relative of ['content/living/germany-train-travel-guide.md', 'content/learn-german/travel-german-phrases.md']) {
  assert(fs.existsSync(path.join(root, relative)), `Missing shared guide: ${relative}`);
}

const rasterRouteCount = routeData.routes.filter((route) => route.asset).length;
const svgRouteCount = routeData.routes.length - rasterRouteCount;
console.log(`Tourism usability validation passed for ${articles.length} articles, ${svgRouteCount * 2} responsive SVG composites, ${rasterRouteCount} responsive WebP route ${rasterRouteCount === 1 ? 'map' : 'maps'}, and ${cityGuides.length} illustrated backgrounds, ${countryGuides.length} country guides.`);

function read(relative) {
  return fs.readFileSync(path.join(root, relative), 'utf8');
}

function normalizeRepoPath(value) {
  return String(value || '').replace(/^\/+/, '').replaceAll('/', path.sep);
}

function stripFrontmatter(markdown) {
  return String(markdown).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

function assertSameSet(left, right, label) {
  const missing = [...left].filter((value) => !right.has(value));
  const extra = [...right].filter((value) => !left.has(value));
  assert(!missing.length && !extra.length, `${label} differ; missing=${missing.join(',') || '-'} extra=${extra.join(',') || '-'}`);
}

function count(value, token) {
  return value.split(token).length - 1;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
