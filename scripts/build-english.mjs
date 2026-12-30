import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, parseFragment, serialize } from 'parse5';
import { pwaTranslations } from './pwa.mjs';
import { travelAtlasTranslations } from './travel-atlases.mjs';
import { christmasAtlasTranslations } from './christmas-atlases.mjs';
import { headerEnglishLabels } from './header-navigation.mjs';
import { directoryTemplate } from './english-directory-templates.mjs';
import { englishSearchScript, buildEnglishSearchIndex } from './english-search.mjs';
import { localizeListingScript, localizePublicJobsPay } from './english-jobs.mjs';
import { buildEnglishScripts, englishScriptUrl, localizeScript } from './english-ui.mjs';
import { buildEnglishIllustrations, checkEnglishIllustrations, englishIllustrationUrl, englishIllustrationSrcset } from './english-illustrations.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const catalogDir = path.join(root, 'content/english');
const origin = 'https://j-connect-global.com';
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const filmAssets = new Map([
  ...['jc001-brand-film-v07-720p', 'jc004-christmas-in-germany-720p'].map(name =>
    ['/assets/video/' + name + '.mp4', '/assets/video/' + name + '-en.mp4']),
  ...['jc001-brand-film-poster', 'jc004-christmas-in-germany-poster'].map(name =>
    ['/assets/img/brand/' + name + '.webp', '/assets/img/brand/' + name + '-en.webp'])
]);
const attributes = new Set(['alt', 'title', 'aria-label', 'placeholder', 'data-label', 'data-share-title', 'data-share-text', 'data-query', 'data-learn-template']);
const shared = { ...readCatalog('shared'), ...christmasAtlasTranslations(), ...travelAtlasTranslations(), ...pwaTranslations };
const communityTaxonomy = readCatalog('../english-ui/community-taxonomy');
const routes = new Set();
const readerCatalogs = new Map();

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

// Public records are not editorial copy. Never submit their text to the
// translation catalogue, even if a record happens to match a UI phrase.
export function isGeneratedPublicRecord(source) {
  return /<html\b[^>]*\bdata-generated-public-detail="(?:community|jobs)"/.test(source);
}

const snapshotBlocks = /<!-- PUBLIC-SNAPSHOT:(home-community-mini|home-community-cards|home-jobs-mini|home-jobs-cards|community-list|jobs-list):start -->[\s\S]*?<!-- PUBLIC-SNAPSHOT:\1:end -->/g;
const recordLabels = {
  '勤務地':'Location', '雇用形態':'Employment type', '勤務形態':'Work arrangement',
  '言語':'Language', 'ビザ':'Visa', '職種':'Sector', '給与':'Pay'
};

const listingUpdateDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
});

export function localizePublicListingSummaries(source) {
  return source
    .replace(/(<!-- PUBLIC-SNAPSHOT:jobs-summary:start -->\s*)公開中の求人を(\d+)件表示しています。(\s*<!-- PUBLIC-SNAPSHOT:jobs-summary:end -->)/g,
      (_, opening, count, closing) => `${opening}Showing ${count} current ${count === '1' ? 'listing' : 'listings'}.${closing}`)
    .replace(/(<!-- PUBLIC-SNAPSHOT:community-summary:start -->\s*)(\d+)件の公開中の投稿を表示しています。(\s*<!-- PUBLIC-SNAPSHOT:community-summary:end -->)/g,
      (_, opening, count, closing) => `${opening}Showing ${count} public ${count === '1' ? 'post' : 'posts'}.${closing}`)
    .replace(/(<!-- PUBLIC-SNAPSHOT:jobs-updated:start -->\s*)データ最終更新: (\d{4}\.\d{2}\.\d{2}|不明)(\s*<!-- PUBLIC-SNAPSHOT:jobs-updated:end -->)/g,
      (_, opening, date, closing) => {
        const label = date === '不明'
          ? 'Unknown'
          : listingUpdateDate.format(new Date(date.replaceAll('.', '-') + 'T00:00:00Z'));
        return `${opening}Data last updated: ${label}${closing}`;
      });
}

function localizeCommunityImageLabels(block) {
  return block.replace(/(<img src="[^"]+" alt=")([^"]*) のイメージ"/g, '$1Image for $2"');
}

function translateCommunityLabel(label) {
  return Object.hasOwn(communityTaxonomy, label)
    ? communityTaxonomy[label].replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    : label;
}

function localizeHomeCommunityLabels(block, compact) {
  const formatDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", day: "numeric", month: "short", year: compact ? undefined : "numeric"
  });
  return localizeCommunityImageLabels(block)
    .replace(/(<span class="portal3-(?:community-meta|card-badges)"><em>)([^<]*)(<\/em>)/g,
      (_, opening, label, closing) => opening + translateCommunityLabel(label) + closing)
    .replace(/(<time class="home-community-posted" datetime="(\d{4}-\d{2}-\d{2})">)[^<]*(<\/time>)/g,
      (_, opening, date, closing) => opening + formatDate.format(new Date(date + "T00:00:00Z")) + closing);
}

function localizeCommunityListLabels(block) {
  // Change only the fixed markup emitted by communityListCards. Captured
  // record titles stay escaped and verbatim, including in the attributes.
  return localizeCommunityImageLabels(block)
    .replace(/(<a class="card-link" href="[^"]+" aria-label=")([^"]*)の詳細ページを開く"/g, '$1Open details for: $2"')
    .replace(/(<div class="placeholder-art" data-icon=")掲"/g, '$1C"')
    .replace(/(<span class="(?:category|subcategory)-badge">)([^<]*)(<\/span>)/g,
      (_, opening, label, closing) => opening + translateCommunityLabel(label) + closing)
    .replace(/(<div class="card-meta jc-result-meta">)<span>([^<]*)<\/span>/g, (_, opening, text) => {
      const location = text.split(' / ').filter(part => part && part !== '-').map(translateCommunityLabel).join(' / ');
      return location ? opening + '<span>' + location + '</span>' : opening;
    })
    .replace(/(<span class="community-reply-count" data-reply-count="(\d+)">)公開返信 \d+件<\/span>/g,
      (_match, tag, count) => `${tag}${count} public ${count === '1' ? 'reply' : 'replies'}</span>`)
    .replace(/(<span class="image-count">)写真 (\d+)(<\/span>)/g,
      (_, opening, count, closing) => opening + count + (count === '1' ? ' photo' : ' photos') + closing);
}

export function originalPublicSnapshots(source, rendered, rewriteUrl) {
  for (const [block] of source.matchAll(snapshotBlocks)) {
    if (!block.includes('data-public-snapshot-item=')) continue;
    const name = block.match(/PUBLIC-SNAPSHOT:([^:]+):start/)[1];
    const pattern = new RegExp('<!-- PUBLIC-SNAPSHOT:' + name + ':start -->[\\s\\S]*?<!-- PUBLIC-SNAPSHOT:' + name + ':end -->');
    // Only structural UI labels and links may be localised. Preserve the
    // complete escaped record markup, not a string-to-string translation map.
    let localizedBlock = block;
    if (name === 'jobs-list') {
      const dateLabels = {更新: 'Updated', 掲載: 'Posted', 作成: 'Created'};
      localizedBlock = localizePublicJobsPay(block).replace(
        /(<div class="jobs-card-date">)(更新|掲載|作成) (\d{4})\.(\d{2})\.(\d{2})(<\/div>)/g,
        (_, opening, label, year, month, day, closing) => `${opening}${dateLabels[label]} ${day}.${month}.${year}${closing}`
      );
    }
    if (name === 'community-list') localizedBlock = localizeCommunityListLabels(block);
    if (name === 'home-community-mini' || name === 'home-community-cards') localizedBlock = localizeHomeCommunityLabels(block, name === 'home-community-mini');
    const original = localizedBlock
      .replace(/href="([^"]+)"/g, (_, href) => 'href="' + rewriteUrl(href) + '"')
      .replace(/(<button\b[^>]*\bclass="[^"]*\bsave-button\b[^"]*"[^>]*\baria-label=")(保存する|保存を解除)(")/g,
        (_, before, label, after) => {
          const item = name === 'jobs-list' ? 'job' : 'post';
          return before + (label === '保存する' ? `Save ${item}` : `Remove from saved ${item}s`) + after;
        })
      .replace(/(<a\b[^>]*\bclass="[^"]*(?:detail-open-link|card-action)[^"]*"[^>]*>)詳細を見る(<\/a>)/g, '$1View details$2')
      .replace(/(<span class="jobs-card-meta-label">)([^<]*)(<\/span>)/g,
        (_, before, label, after) => before + (recordLabels[label] || label) + after);
    const snapshot = name === 'home-jobs-mini' || name === 'home-jobs-cards' ? localizePublicJobsPay(original) : original;
    if (!pattern.test(rendered)) throw new Error('Public snapshot missing: ' + name);
    rendered = rendered.replace(pattern, () => snapshot);
  }
  return rendered;
}

function registerPublicRecordRoutes(site = root) {
  for (const [file, prefix] of [['assets/data/community/posts.json','/germany/ja/community/posts/'],
                               ['assets/data/jobs/jobs.json','/germany/ja/jobs/']]) {
    const snapshot = path.join(site, file);
    if (!fs.existsSync(snapshot)) continue;
    for (const row of JSON.parse(fs.readFileSync(snapshot, 'utf8')).items || []) {
      const id = String(row.id || row.post_id || row.job_id || '');
      if (/^[\w-]+$/.test(id) && row.detail_url === prefix + id + '/') routes.add(row.detail_url);
    }
  }
}

function render(source, catalog, missing, home, publicRecord = false, fragment = false) {
  const listingLabels = {};
  let communityLinks = false;
  let communityListing = false;
  const tree = fragment ? parseFragment(source) : parse(localizePublicListingSummaries(source));
  const readerHeadings = new Map();
  const readerLinks = [];
  function readerCardCatalog(href) {
    const route = new URL(href, origin).pathname;
    if (!routes.has(route)) return {};
    if (!readerCatalogs.has(route)) {
      readerCatalogs.set(route, readCatalog(route.slice('/germany/ja/'.length, -1)));
    }
    return readerCatalogs.get(route);
  }
  function translate(text) {
    const key = text.trim();
    if (publicRecord) {
      const date = key.match(/^(投稿日|更新日|掲載日|作成日) (\d{4}-\d{2}-\d{2}|日付未設定)$/);
      if (date) return text.replace(key, () => ({投稿日:'Posted',更新日:'Updated',掲載日:'Listed',作成日:'Created'})[date[1]] + ' ' + (date[2] === '日付未設定' ? 'Date not specified' : date[2]));
    }
    if (key === '）') return text.replace('）', '.');
    if (key === '）。') return text.replace('）。', '.');
    if (key === '。') return text.replace('。', '.');
    if (key === '、') return text.replace('、', ', ');
    // Reviewed page-level entries can include dates, prices and punctuation
    // written without Japanese script. Never infer translations for such text.
    const reviewed = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
    if (!japanese.test(key)) return reviewed ? text.replace(key, () => reviewed) : text;
    const tocCount = key.match(/^目次（(\d+)項目）$/)?.[1];
    let result = reviewed ?? shared[key] ?? (tocCount ? `Contents (${tocCount} ${tocCount === '1' ? 'section' : 'sections'})` : undefined);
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
    if (typeof value === 'string') {
      if (publicRecord) return key === 'url' ? englishUrl(value) : value;
      return key === 'inLanguage' && value === 'ja' ? 'en' : translate(englishUrl(value));
    }
    if (Array.isArray(value)) return value.map(item => schema(item));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([field, item]) => [field, schema(item, field)]));
    }
    return value;
  }

  function visit(node, live = false, original = false, cardCatalog) {
    const attr = name => node.attrs?.find(entry => entry.name === name);
    if (attr('data-public-snapshot-item')) return;
    if (attr('data-nav-label')) {
      const label = node.childNodes[0];
      label.value = headerEnglishLabels.get(label.value);
      return;
    }
    const subnavLink = node.tagName === 'a' && node.parentNode?.attrs?.some(({name, value}) =>
      name === 'class' && value === 'header-subnav');
    if (subnavLink) {
      const label = node.childNodes[0];
      label.value = headerEnglishLabels.get(label.value);
    }
    const navLabel = attr('aria-label');
    if (node.tagName === 'nav' && /\bheader-(?:nav|subnav)\b/.test(attr('class')?.value || '')) {
      navLabel.value = headerEnglishLabels.get(navLabel.value);
    }
    if (/^h[2-6]$/.test(node.tagName || '') && attr('id')) readerHeadings.set(attr('id').value, node);
    if (attr('data-reader-heading')) {
      const label = node.childNodes[0];
      if (label && !Object.hasOwn(catalog, label.value) && !Object.hasOwn(shared, label.value)) {
        readerLinks.push([label, attr('href').value.slice(1)]);
        return;
      }
    }
    if (attr('data-reader-card') || (attr('class')?.value === 'life-card-link' && node.parentNode?.attrs?.some(a => a.name === 'data-living-card'))) cardCatalog = readerCardCatalog(attr('href').value);
    if (attr('data-reader-card-title') || attr('data-reader-card-label')) {
      const label = node.childNodes[0];
      if (label) {
        label.value = catalog[label.value] ?? cardCatalog?.[label.value] ?? translate(label.value);
      }
      return;
    }
    original ||= Boolean(attr('data-jconnect-original'));
    const englishMetadata = publicRecord && original && attr('data-english-meta');
    if (englishMetadata) {
      const field = node.tagName === 'title' ? node.childNodes[0] : attr('content');
      field.value = englishMetadata.value;
      node.attrs = node.attrs.filter(entry => entry !== englishMetadata);
    }
    if (node.tagName === 'script') {
      const guideMedia = attr('data-guide-media');
      if (guideMedia) guideMedia.value = englishIllustrationUrl(guideMedia.value);
      if (attr('data-english-job-list')) {
        const data = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/jobs/jobs.json'), 'utf8'));
        const jobs = {};
        for (const row of data.items || []) {
          if (!/^[\w-]+$/.test(row.id) || !routes.has('/germany/ja/jobs/' + row.id + '/')) continue;
          jobs[row.id] = true;
        }
        const js = node.childNodes[0];
        js.value = 'const reviewedVacancies = ' + JSON.stringify(jobs).replaceAll('<','\\u003c') + ';\n' +
          localizeListingScript(js.value, s => s === 'ja-JP' ? 'en-GB' : translate(englishUrl(s)), readCatalog('../english-ui/job-list-fragments'));
        return;
      }
      if (attr('data-english-community-form')) {
        const protectedData = new Set(['SUBCATEGORY_OPTIONS','CATEGORY_ICONS','COMMUNITY_LOCATION_CONFIG','POST_TYPES','SUBCATEGORIES']);
        const unchangedLogic = new Set(['getDisplayCategoryRaw','normalizeExplicitPostType','knownPostType','inferPostType','knownSubcategory','inferSubcategory','isFree','isUrgent','isJapaneseOk','getSubmissionCity','updateRegionFromCity']);
        const protectedValues = new Set(['ドイツ','オンライン','その他','質問','すべて','レッスン','レッスン 教えます']);
        const js = node.childNodes[0];
        js.value = localizeListingScript(js.value, s => protectedValues.has(s) ? s : s === 'ja-JP' ? 'en-GB' : translate(englishUrl(s)),
          readCatalog('../english-ui/community-post-fragments'), n =>
            n.type === 'VariableDeclarator' && protectedData.has(n.id.name) ||
            n.type === 'FunctionDeclaration' && unchangedLogic.has(n.id.name));
        return;
      }
      if (attr('data-edition-search')) {
        const script = node.childNodes[0];
        script.value = englishSearchScript(script.value, englishUrl);
        return;
      }
      if (attr('data-english-localize')) {
        const script = node.childNodes[0];
        script.value = localizeScript(script.value, value => translate(englishUrl(value)),
          attr('data-directory-templates') ? directoryTemplate : undefined);
        return;
      }
      const alternative = attr('data-english-src');
      if (alternative) {
        alternative.name = 'src';
        node.childNodes = [];
        return;
      }
      const src = attr('src');
      if (src) {
        if (src.value === '/assets/js/community-edition-links.js') {
          communityLinks = true;
          communityListing = Boolean(attr('data-community-listing'));
        }
        src.value = englishScriptUrl(src.value);
      }
      if (attr('type')?.value === 'application/ld+json') {
        const text = node.childNodes[0];
        text.value = JSON.stringify(schema(JSON.parse(text.value))).replaceAll('<', '\\u003c');
      }
      return;
    }
    if (node.tagName === 'style') return;
    live ||= ['homeCommunityMini', 'homeCommunityCards', 'homeJobsMini', 'homeJobsCards'].includes(attr('id')?.value);
    function copy(value) {
      if (original) return value;
      const translated = translate(value);
      if (live && translated !== value) listingLabels[value.trim()] = translated.trim();
      return translated;
    }
    if (node.nodeName === '#text') {
      const summary = node.parentNode?.tagName === 'p' && node.parentNode.parentNode?.attrs?.some(a => a.value === 'life-card-copy');
      node.value = (summary && cardCatalog?.[node.value]) || copy(node.value);
    }
    const isSwitch = attr('data-edition') !== undefined;
    if (attr('data-events-card') && attr('data-search')) {
      // Preserve the original summary before translating the card's visible text.
      const summary = node.childNodes.find(child => child.tagName === 'p');
      const search = attr('data-search');
      const japaneseSummary = summary?.childNodes.map(child => child.value || '').join('');
      if (japaneseSummary) search.value = japaneseSummary + ' ' + search.value;
    }
    if (attr('data-learn-article-card') || attr('data-learn-route-card') || attr('data-resource-article-card')) {
      const english = [];
      for (const name of ['data-title', 'data-summary', 'data-category']) {
        const field = attr(name);
        if (field) {
          field.value = copy(field.value);
          english.push(field.value);
        }
      }
      const tags = attr('data-tags');
      if (tags) english.push(...tags.value.split(/\s+/).map(tag => catalog[tag] ?? shared[tag] ?? tag));
      const search = attr('data-search');
      if (search) search.value += ' ' + english.join(' ');
    }
    if (attr('data-conversation-id') && attr('data-source') && attr('data-search')) {
      const source = attr('data-source');
      const search = attr('data-search');
      if (routes.has(source.value)) {
        const key = source.value.slice('/germany/ja/'.length, -1);
        const passages = {...catalog, ...readCatalog(key)};
        // Replace rather than duplicate the Japanese search text. The English
        // library indexes German and reviewed English without inflating the
        // initial HTML shell with every original and translated sentence.
        let words = ' ' + search.value + ' ';
        for (const [original, translation] of Object.entries(passages).sort((a, b) => b[0].length - a[0].length)) {
          if (japanese.test(original)) words = words.replaceAll(' ' + original + ' ', ' ' + translation + ' ');
        }
        search.value = words.trim();
        source.value = englishUrl(source.value);
      }
    }
    for (const item of node.attrs || []) {
      if (attributes.has(item.name)) item.value = copy(item.value);
      if (item.name === 'data-icon' && catalog[item.value]) item.value = copy(item.value);
      if (['href', 'action', 'data-share-url'].includes(item.name) && !isSwitch && !attr('hreflang')) item.value = englishUrl(item.value);
      if (['href', 'src', 'poster'].includes(item.name)) {
        item.value = filmAssets.get(item.value) || englishIllustrationUrl(item.value);
      }
      if (item.name === 'srcset') item.value = englishIllustrationSrcset(item.value);
      if (node.tagName === 'html' && item.name === 'lang') item.value = 'en';
      if (node.tagName === 'meta' && item.name === 'content') {
        if (attr('property')?.value === 'og:locale') item.value = 'en_GB';
        else if (attr('name')?.value === 'robots') item.value = 'noindex,follow';
        else if (attr('http-equiv')?.value.toLowerCase() === 'refresh') {
          item.value = item.value.replace(/(\burl\s*=\s*)(\/[^\s]+)$/i, (_, prefix, url) => prefix + englishUrl(url));
        } else if (!original) item.value = translate(englishUrl(item.value));
      }
    }
    if (isSwitch) {
      attr('href').value = attr('href').value.replace('/germany/en/', '/germany/ja/');
      attr('lang').value = 'ja';
      node.childNodes[0].value = '日本語';
      return;
    }
    for (const child of node.childNodes || []) visit(child, live, original, cardCatalog);
  }
  visit(tree);
  // Japanese prose often has no spaces around inline links and emphasis.
  // Join their translated word boundaries without altering punctuation or markup.
  const inline = new Set(['a', 'strong', 'em', 'b', 'i']);
  const word = /[\p{Script=Latin}\p{Nd}]/u;
  function spaceInlineWords(node) {
    if (node.attrs?.some(attr => ['data-jconnect-original','data-public-snapshot-item'].includes(attr.name))) return;
    let previous;
    function scan(child) {
      if (child.attrs?.some(attr => attr.name === 'data-jconnect-original')) { previous = undefined; return; }
      if (child.nodeName === '#text' && child.value) {
        const last = previous?.value.slice(-1);
        const first = child.value[0];
        if (last && ((word.test(last) && (word.test(first) || first === '(')) || (/[.!?,;:)]/.test(last) && /\p{Script=Latin}/u.test(first)))) {
          child.value = ' ' + child.value;
        }
        previous = child;
      } else if (inline.has(child.tagName)) {
        child.childNodes.forEach(scan);
      } else {
        previous = undefined;
      }
    }
    if (['p', 'li', 'td', 'th', 'figcaption', 'dt', 'dd'].includes(node.tagName)) node.childNodes.forEach(scan);
    for (const child of node.childNodes || []) spaceInlineWords(child);
  }
  spaceInlineWords(tree);
  function readerHeadingText(node) {
    if (node.attrs?.some(({ name, value }) =>
      (name === 'aria-hidden' && value === 'true') ||
      (name === 'class' && value.split(' ').includes('article-heading-map')))) return '';
    return node.value ?? (node.childNodes || []).map(readerHeadingText).join('');
  }
  for (const [label, id] of readerLinks) {
    const heading = readerHeadings.get(id);
    label.value = heading ? readerHeadingText(heading).trim() : translate(label.value);
  }
  if (fragment) return serialize(tree);
  let html = originalPublicSnapshots(source, serialize(tree), englishUrl);
  if (communityLinks) {
    const data = JSON.stringify(communityEditionLinks(communityListing)).replaceAll('<', '\\u003c');
    html = html.replace('</head>', () => `<script type="application/json" id="community-edition-links">${data}</script>\n</head>`);
  }
  if (home) {
    Object.assign(listingLabels, readCatalog('../english-ui/home-listing-states'));
    const data = JSON.stringify({labels: listingLabels, communityTaxonomy, routes: [...routes]}).replaceAll('<', '\\u003c');
    html = html.replace('</body>', () => `<script type="application/json" id="edition-listing-labels">${data}</script>\n<script src="/assets/js/english-home-listings.js" defer></script>\n</body>`);
  }
  if (routes.has('/germany/ja/search/')) {
    html = html.replace('</body>', '<script src="/assets/js/english-search-form.js"></script>\n</body>');
  }
  return html + '\n';
}

const catalogs = walk(catalogDir).filter(f => f.endsWith('.json') && f !== path.join(catalogDir, 'shared.json'));
for (const file of catalogs) {
  const slug = path.relative(catalogDir, file).split(path.sep).join('/').slice(0, -5);
  routes.add('/germany/ja/' + (slug === 'index' ? '' : slug + '/'));
}

registerPublicRecordRoutes();

function communityEditionLinks(listing = false) {
  const snapshot = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/community/posts.json'), 'utf8'));
  const posts = Object.fromEntries((snapshot.items || []).flatMap(post => {
    const id = String(post.post_id || post.id || '');
    const detail = '/germany/ja/community/posts/' + encodeURIComponent(id) + '/';
    return id && post.detail_url === detail && routes.has(detail) ? [[id, englishUrl(detail)]] : [];
  }));
  const originals = listing ? Object.fromEntries((snapshot.items || []).flatMap(post => {
    const id = String(post.post_id || post.id || '');
    if (!Object.hasOwn(posts, id)) return [];
    const fields = Object.fromEntries(['title', 'body', 'price'].map(field => [field, {source: post[field] ?? ''}]));
    fields.snapshot = Object.fromEntries(['price', 'category1', 'category2', 'country', 'region', 'city', 'status', 'last_modified_at'].map(field => [field, String(post[field] ?? '')]));
    return [[id, fields]];
  })) : {};
  return {
    posts,
    labels: {...communityTaxonomy, ...(listing ? readCatalog('../english-ui/community-listing') : {})},
    ...(listing ? {originals} : {}),
    lookup: routes.has('/germany/ja/community/post/') ? '/germany/en/community/post/' : '',
    manage: routes.has('/germany/ja/community/manage/')
  };
}

// These pages take their layout from the listing hub. Pair each generated record by its own URL.
export function buildEnglishDetails(siteDir, outputPaths) {
  registerPublicRecordRoutes(siteDir);
  for (const relative of outputPaths) routes.add('/' + relative.replace(/index\.html$/, ''));
  for (const relative of outputPaths) {
    const route = '/' + relative.replace(/index\.html$/, '');
    const file = path.join(siteDir, relative);
    let source = fs.readFileSync(file, 'utf8');
    source = source.replace(/\s*<a class="edition-link"[^>]*>[^<]*<\/a>/g, '');
    if (routes.has(route)) {
      const url = englishUrl(route);
      source = source.replace('<div class="header-actions">', `<div class="header-actions"><a class="edition-link" data-edition href="${url}" lang="en">English</a>`);
      if (!source.includes('/assets/js/edition-link.js')) {
        source = source.replace('</head>', '<link rel="stylesheet" href="/assets/css/edition-link.css"><script defer src="/assets/js/edition-link.js"></script></head>');
      }
      const missing = new Set();
      if (!isGeneratedPublicRecord(source)) throw new Error('Expected generated public record: ' + route);
      const html = render(source, readCatalog('../english-ui/public-record'), missing, false, true);
      if (missing.size) throw new Error(route + ': untranslated public detail content: ' + JSON.stringify([...missing]));
      const dest = path.join(siteDir, url, 'index.html');
      fs.mkdirSync(path.dirname(dest), {recursive: true});
      fs.writeFileSync(dest, html);
    }
    fs.writeFileSync(file, source);
  }
  buildEnglishSearchIndex(siteDir, englishUrl);
}

function main() {
  // Inventory is also usable against the final Pages artifact, including generated detail routes.
  const inventory = process.argv.includes('--inventory');
  const fullCoverage = process.argv.includes('--check-coverage');
  if (!inventory && !fullCoverage && !process.argv.includes('--missing')) {
    buildEnglishScripts(root, englishUrl);
    buildEnglishIllustrations();
  }
  const sourceRoot = process.argv.includes('--site-dir')
    ? path.resolve(process.argv[process.argv.indexOf('--site-dir') + 1]) : root;
  registerPublicRecordRoutes(sourceRoot);
  const expected = walk(path.join(sourceRoot, 'germany/ja')).filter(file => file.endsWith('/index.html'))
    .map(file => '/' + path.relative(sourceRoot, path.dirname(file)).split(path.sep).join('/') + '/');
  if (fullCoverage) {
    const absent = expected.filter(route => !routes.has(route) || !fs.existsSync(path.join(sourceRoot, englishUrl(route), 'index.html')));
    console.log(`English route coverage: ${expected.length - absent.length}/${expected.length}`);
    if (absent.length) {
      console.error(absent.join('\n'));
      process.exitCode = 1;
    }
    checkEnglishIllustrations(sourceRoot);
  }
  for (const route of expected.filter(route => inventory || routes.has(route))) {
    const key = route.slice('/germany/ja/'.length, -1) || 'index';
    const missing = new Set();
    const source = fs.readFileSync(path.join(sourceRoot, route, 'index.html'), 'utf8');
    const publicRecord = isGeneratedPublicRecord(source);
    const catalog = publicRecord ? readCatalog('../english-ui/public-record') : routes.has(route) ? readCatalog(key) : {};
    // The combined Living list reuses the event and column cards' reviewed translations.
    const pageCatalog = key === 'living' ? { ...readCatalog('events'), ...catalog } : catalog;
    if (key === 'living' || key === 'events') {
      // Source and licence strings are also used by the linked article pages.
      for (const [, href] of source.matchAll(/href="(\/germany\/ja\/(?:living|events)\/[^"]+?\/)"/g)) {
        if (!routes.has(href)) continue;
        const article = readCatalog(href.slice('/germany/ja/'.length, -1));
        for (const [original, translation] of Object.entries(article)) {
          if (original.startsWith('／ ') || original.includes('利用条件：') || original.includes('加工：')) {
            pageCatalog[original] ??= translation;
          }
        }
      }
    }
    const result = render(source, pageCatalog, missing, key === 'index', publicRecord);
    const galleryName = source.match(/data-gallery-asset="([a-z0-9-]+)"/)?.[1];
    const galleryAsset = galleryName && path.join(sourceRoot, 'assets/data', galleryName);
    const galleries = galleryAsset
      ? JSON.parse(fs.readFileSync(galleryAsset + '-ja.json', 'utf8')).map(gallery => render(gallery, catalog, missing, false, false, true))
      : null;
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
    const dest = path.join(sourceRoot, route.replace('/ja/', '/en/'), 'index.html');
    if (!process.argv.includes('--missing') && !fullCoverage) {
      fs.mkdirSync(path.dirname(dest), {recursive: true});
      fs.writeFileSync(dest, result);
      if (galleries) fs.writeFileSync(galleryAsset + '-en.json', JSON.stringify(galleries, null, 2) + '\n');
    }
  }
  if (!inventory && !fullCoverage && !process.argv.includes('--missing')) buildEnglishSearchIndex(sourceRoot, englishUrl);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
