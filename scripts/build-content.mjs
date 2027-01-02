import { carnivalGuide, renderCarnival } from './carnival-guides.mjs';
import { getTravelAtlas, renderTravelAtlas } from './travel-atlases.mjs';
import fs from 'node:fs';
import { imageInfo } from './image-asset-budget.mjs';
import { headerNavigation, headerNewsLabels, headerNewsTopic, isTravelUrl } from './header-navigation.mjs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseFragment } from 'parse5';
import { frontMatterComparableFields } from './sync-content-frontmatter.mjs';
import {
  SITE_IDENTITY,
  SERVICE_NAME,
  PARENT_BRAND_NAME,
  SITE_ORIGIN,
  PRIMARY_JA_PATH
} from './site-identity.mjs';
import { renderPublicListSnapshots } from './render-public-list-snapshots.mjs';
import { compactPhotoCredit, loadArticlePhotoCredits } from './article-photo-credits.mjs';
import { getChristmasAtlas, renderChristmasAtlasMap, renderChristmasAtlasCards, renderChristmasAtlasDates } from './christmas-atlases.mjs';
import { getHomeEventBadge, getHomeEventDateInfo, readEventSchedule } from './home-event-dates.mjs';
import { dialogueJapaneseExample, spokenGermanExample } from './german-spoken-examples.mjs';
import { renderConversationLibrary, CONVERSATION_LIBRARY_URL } from './render-conversation-library.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const articlePhotoCredits = loadArticlePhotoCredits(root);
const conversationVariants = readJson('content/learn-german/conversation-variants.json');
const renderedVariantSets = {};
const SITE_NAME = SERVICE_NAME;
const PAGE_REGISTRY_PATH = 'content/registry/pages.json';
const DEFAULT_IMAGE = '/assets/img/placeholders/jconnect-default-card.webp';
const COLOGNE_RATINGS = [
  { symbol: '△', label: '好み次第' },
  { symbol: '○', label: 'おすすめ' },
  { symbol: '◎', label: '特におすすめ' }
];
const COLOGNE_MARKET_GUIDE = 'cologne-christmas-markets-2026-guide';
const CHRISTMAS_FOOD_GUIDE = 'christmas-market-food-guide';
const christmasCities = new Map(readJson('content/christmas-maps/venues.json').cities.map(city => [city.article_slug, city]));
const christmasSchedules = readJson('content/christmas-maps/schedule-exceptions.json');
const christmasVideos = readJson('content/christmas-maps/market-videos.json');
const EVENT_NOTICE = '開催日・会場・プログラムは年により異なるため、参加前に主催者や自治体、交通機関などの公式情報を確認してください。';
const COMPACT_CHRISTMAS_GUIDES = new Set([
  'cologne-christmas-markets-2026-guide',
  'christmas-markets-duesseldorf',
  'aachen-christmas-market-2026-guide',
  'berlin-christmas-markets-2026-guide',
  'hamburg-christmas-markets-2026-guide',
  'stuttgart-christmas-market-2026-guide',
  'frankfurt-christmas-market-2026-guide',
  'dresden-striezelmarkt-2026-guide',
  'nuremberg-christkindlesmarkt-2026-guide',
  'munich-christmas-markets-2026-guide',
  'neuss-christmas-markets-2026-guide'
]);
const CHRISTMAS_GUIDE_SECTION_ALIASES = new Map([
  ['germany-new-year-2026-27', new Map([
    [
      "デュッセルドルフ｜ライン川の両岸から街の花火を見る",
      "デュッセルドルフ-旧市街で乾杯する前に-帰りの一本を選ぶ"
    ],
    [
      "ケルン｜大聖堂を背景に見るならドイツ地区の上段へ",
      "ケルン-ホーエンツォレルン橋を歩いて渡るなら18時前に"
    ],
    [
      "ベルリン｜ブランデンブルク門の公式花火は西側の会場から",
      "ベルリン-夜はチケット-元日の昼は予約なしで門へ"
    ],
    [
      "ハンブルク｜エルベ川の北岸で港の花火と汽笛を楽しむ",
      "ハンブルク-港で汽笛を聞いたら-帰りは地下鉄へ"
    ]
  ])],
  [COLOGNE_MARKET_GUIDE, new Map([
    ['⑨ HEAVENUE（Friesenplatz）：ピンクの照明とドラァグショー', ['9-追加会場-heavenue', '地図外の追加スポット-heavenue']],
    ['2026年の開催日程・営業時間早見表', '12月24日以降-年末年始に開いている会場'],
    ['会場マップと徒歩アクセス', '会場比較-雰囲気-写真映え-子連れ'],
    ['屋外スケートの時間・料金', ['スケートリンク-観覧車-体験', 'スケート-3-ホイマルクト']],
    ['大観覧車と子どもの乗り物', '観覧車-4-チョコレート博物館前']
  ])],
  ['christmas-markets-duesseldorf', new Map([
    ['会場マップと徒歩アクセス', '会場マップと番号一覧'],
    ['2026年の開催日程・営業時間早見表', '2026年の日程-営業時間-アクセス']
  ])],
  ['frankfurt-christmas-market-2026-guide', new Map([
    ['会場マップと徒歩アクセス', '会場マップと番号一覧'],
    ['2026年の開催日程・営業時間早見表', '2026年の開催情報']
  ])],
  ['aachen-christmas-market-2026-guide', new Map([
    ['会場マップと徒歩アクセス', '会場マップと番号一覧'],
    ['2026年の開催日程・営業時間早見表', '2026年の開催情報']
  ])],
  ['berlin-christmas-markets-2026-guide', new Map([
    ['会場マップと公共交通アクセス', '会場マップと番号一覧'],
    ['2026年の開催日程・営業時間・入場料', '2026年の開催情報'],
    ['① ジャンダルメンマルクト（Gendarmenmarkt）：白いテントの工芸市', 'ジャンダルメンマルクト-白いテントと-劇場前の舞台'],
    ['② シャルロッテンブルク宮殿前（Schloss Charlottenburg）：宮殿の光と小さな遊園地', 'シャルロッテンブルク宮殿-王妃の宮殿の前で'],
    ['③ 赤の市庁舎前（Rotes Rathaus / Neptunbrunnen）：観覧車と空飛ぶサンタ', '赤の市庁舎-観覧車と-空を飛ぶサンタクロース'],
    ['④ 記念教会前（Breitscheidplatz）：西の街歩きと、記憶を受け継ぐ広場', '記念教会の広場-にぎわいと-追悼の場'],
    ['⑤ ルチア・クリスマス市（Kulturbrauerei）：レンガの中庭で北欧の冬を', 'ルチア市-北欧の光の聖人に寄せて']
  ])]
]);
// Keep published venue bookmarks when Burgplatz becomes the first numbered stop.
// Coordinate queries identify the same place independently of its display number.
const DUESSELDORF_VENUE_ALIASES = new Map([
  ['51.227027358533,6.7712849378586', '観覧車-ブルク広場-burgplatz-のwheel-of-vision'],
  ['51.226923,6.771376', '1-ロンカリの川沿いマーケット-roncalli-s-weihnachtspromenade-川辺の灯りとサーカスの世界'],
  ['51.225808,6.772028', '2-旧市街マーケット-altstadt-markt-市庁舎とフリンガー通りの冬景色'],
  ['51.22633,6.78037', '3-メルヘンマーケット-märchen-markt-お話と甘い香りを楽しむ広場'],
  ['51.2276,6.7834', '4-ケーボーゲンのマーケット-kö-bogen-markt-街の建築と手仕事-子どもの体験'],
  ['51.22664,6.7835', '5-シャドー通りマーケット-schadow-markt-買い物の通りで見つける小さな贈り物'],
  ['51.22528,6.77929', '6-ウィンター-ヴィレッジ-the-winter-village-ケーニヒスアレーの光と食をゆっくり']
]);
const CHRISTMAS_FILM = {
  video: '/assets/video/jc004-christmas-in-germany-720p.mp4',
  poster: '/assets/img/brand/jc004-christmas-in-germany-poster.webp'
};
// Only publish the shared player when both final media files are included.
const christmasFilmAvailable = Object.values(CHRISTMAS_FILM).every(file => fs.existsSync(path.join(root, file)));

function isChristmasFilmArticle(item) {
  return christmasFilmAvailable && item.published && /クリスマス|アドベント|シュトレン|シュトーレン|聖ニコラウス|バルバラの枝|グリューワイン|レープクーヘン|三賢王|Weihnachten/i.test(item.title);
}

function renderChristmasFilmTrigger() {
  return `<a class="jc-film-trigger" data-video-dialog="jc004-christmas-film-dialog" aria-controls="jc004-christmas-film-dialog" href="${CHRISTMAS_FILM.video}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path class="home-film-play" d="m10 7.5 6 4.5-6 4.5z"/></svg><span>クリスマス特集</span><small>40秒</small><span aria-hidden="true">›</span></a>`;
}

function renderChristmasFilmDialog() {
  return `<dialog class="home-film-dialog" id="jc004-christmas-film-dialog" aria-labelledby="jc004-christmas-film-title">
  <div class="home-film-dialog-heading"><h2 id="jc004-christmas-film-title">ドイツのクリスマス特集</h2><button type="button" class="home-film-close" aria-label="動画を閉じる">×</button></div>
  <video controls playsinline preload="none" width="1280" height="720" poster="${CHRISTMAS_FILM.poster}" aria-label="ドイツのクリスマス特集（40秒）"><source src="${CHRISTMAS_FILM.video}" type="video/mp4"></video>
  <p>ドイツの暮らしを、もっと豊かに。 <span>40秒 · AI生成映像</span></p>
</dialog>`;
}

function renderArticleChristmasFilm(item) {
  return isChristmasFilmArticle(item) ? `<div class="article-film-action">${renderChristmasFilmTrigger()}</div>` : '';
}

const THEME_INIT_SCRIPT = `  <script data-jconnect-theme-init>
  (function () {
    try {
      var saved = localStorage.getItem('jconnect-theme');
      var theme = saved === 'dark' || saved === 'light'
        ? saved
        : 'light';
      document.documentElement.dataset.theme = theme;
      document.documentElement.style.colorScheme = theme;
    } catch (error) {
      document.documentElement.dataset.theme = 'light';
      document.documentElement.style.colorScheme = 'light';
    }
  })();
  </script>`;
let trackedFileSet;
const contentImageDimensions = new Map();
const articleImageDirs = {
  living: '/assets/img/living',
  events: '/assets/img/events',
  'learn-german': '/assets/img/learn-german'
};
const pillarLabels = {
  home: 'ホーム',
  community: '交流・掲示板',
  living: '生活・手続き',
  jobs: '仕事・求人',
  events: 'ニュース・イベント',
  'learn-german': 'ドイツ語・学び',
  utility: `${SITE_NAME}について`,
  legacy: '旧ページ'
};

const contentTypes = {
  living: {
    label: '生活・手続き',
    hubUrl: '/germany/ja/living/',
    hubPath: 'germany/ja/living/index.html',
    registryPath: 'content/registry/living.json',
    publicBase: 'germany/ja/living',
    gridMarker: 'living-grid',
    homeMarker: 'home-living',
    homeLimit: 3,
    homeSectionLimit: 5,
    cardText: '記事を読む',
    backText: '生活・手続き一覧へ戻る'
  },
  events: {
    label: 'ニュース・イベント',
    hubUrl: '/germany/ja/events/',
    hubPath: 'germany/ja/events/index.html',
    registryPath: 'content/registry/events.json',
    publicBase: 'germany/ja/events',
    gridMarker: 'events-grid',
    homeMarker: 'home-events',
    homeLimit: 3,
    cardText: 'イベント記事を読む',
    backText: 'ニュース・イベント一覧へ戻る'
  },
  'learn-german': {
    label: 'ドイツ語・学び',
    hubUrl: '/germany/ja/learn-german/',
    hubPath: 'germany/ja/learn-german/index.html',
    registryPath: 'content/registry/learn-german.json',
    publicBase: 'germany/ja/learn-german',
    gridMarker: 'learn-german-grid',
    homeMarker: 'home-learn-german',
    homeLimit: 5,
    cardText: '記事を読む',
    backText: 'ドイツ語・学びへ戻る'
  }
};

function articleHubConfig(type, item) {
  if (type !== 'living' || item.category !== '観光') return contentTypes[type];
  return { ...contentTypes.living, label: '観光・旅行', hubUrl: '/germany/ja/living/travel/', backText: '観光・旅行一覧へ戻る' };
}

const travelHubConfigs = [
  {
    slug: 'area',
    title: '地域・街別',
    lead: 'ドイツ国内から欧州、世界各地まで。街や国を選んで、次の旅のヒントを見つけましょう。'
  },
  {
    slug: 'weekend',
    title: '週末・日帰り旅行',
    lead: 'デュッセルドルフ・NRWを起点に、日帰りから週末の小旅行まで。',
    articleSlugs: [
      'duesseldorf-weekend-trips', 'aachen-day-trip', 'rhine-river-relax-guide', 'bremen-weekend-trip',
      'hamburg-weekend-trip', 'berlin-weekend-trip', 'munich-weekend-trip',
      'amsterdam-weekend-trip', 'brussels-weekend-trip', 'strasbourg-weekend-trip',
      'paris-weekend-trip', 'london-weekend-trip', 'copenhagen-weekend-trip',
      'prague-weekend-trip', 'krakow-weekend-trip', 'warsaw-weekend-trip',
      'bad-wildungen-weekend-trip'
    ]
  },
  {
    slug: 'family',
    title: '家族・子連れ',
    lead: '家族で楽しめる街歩きや自然のスポットを探しましょう。',
    articleSlugs: ['duesseldorf-family-trip', 'cologne-family-trip', 'nrw-nature-relax-guide']
  },
  {
    slug: 'relax',
    title: 'リラックス・自然',
    lead: 'ライン川や森、公園、湖へ。ゆっくり景色を楽しめる旅先をご紹介します。',
    articleSlugs: ['rhine-river-relax-guide', 'nrw-nature-relax-guide', 'bad-wildungen-weekend-trip']
  }
];

const learnGermanContentTypes = new Set(['phrase', 'route', 'resource']);
const learnGermanMetadataFields = ['situation', 'goal', 'level', 'skill', 'duration'];
const learnGermanResourceFields = ['resource_skills', 'resource_format', 'resource_level', 'resource_price_type'];
const learnGermanLabels = {
  content_type: {
    phrase: '実用フレーズ',
    route: '学習ルート',
    resource: '教材・リソース'
  },
  situation: {
    phone: '電話',
    appointment: '予約',
    medical: '病院・薬局',
    pharmacy: '薬局',
    administration: '役所',
    anmeldung: 'Anmeldung',
    housing: '住まい',
    landlord: '大家',
    kita: 'Kita',
    school: '学校',
    work: '職場',
    'business-email': 'ビジネスメール',
    bank: '銀行',
    insurance: '保険',
    shopping: '買い物',
    parenting: '子育て'
  },
  goal: {
    'new-arrival': 'ドイツに来たばかり',
    'daily-life': '生活で使う',
    employment: '仕事',
    'housing-contract': '賃貸契約',
    healthcare: '医療・健康保険',
    parenting: '子育て',
    'school-kita': '学校・Kita'
  },
  skill: {
    speaking: '話す',
    listening: '聞く',
    reading: '読む',
    writing: '書く'
  },
  duration: {
    '5min': '5分',
    '15min': '15分',
    '30min': '30分'
  },
  resource_skills: {
    speaking: '話す',
    listening: '聞く',
    reading: '読む',
    writing: '書く'
  },
  resource_format: {
    app: 'アプリ',
    video: '動画',
    website: 'サイト',
    course: '講座',
    exam: '試験対策'
  },
  resource_level: {
    A1: 'A1',
    A2: 'A2',
    B1: 'B1',
    B2plus: 'B2以上'
  },
  resource_price_type: {
    free: '無料',
    freemium: '一部無料',
    paid: '有料'
  }
};

function main() {
  // Source of truth: registries and Markdown generate committed HTML, sitemap,
  // and search index. Do not hand-edit generated article output as primary data.
  const datasets = Object.fromEntries(
    Object.keys(contentTypes).map((type) => [type, loadContentType(type)])
  );
  const allItems = Object.values(datasets).flatMap((items) => items);
  const pages = loadPagesRegistry();
  const conversations = [];

  for (const [type, items] of Object.entries(datasets)) {
    for (const item of items.filter((entry) => entry.published)) {
      writeArticlePage(type, item, allItems, conversations);
    }
    updateHub(type, items, datasets.events);
  }

  const libraryPage = pages.find(page => page.url === CONVERSATION_LIBRARY_URL);
  const renderedConversationIds = new Set(conversations.map(entry => entry.id));
  for (const id of Object.keys(conversationVariants)) {
    if (!renderedConversationIds.has(id)) throw new Error(`Unmatched conversation variant: ${id}`);
  }
  writeText('assets/data/learn-german/conversation-variants.json', JSON.stringify(renderedVariantSets) + '\n');
  writeText(outputPathFromUrl(libraryPage.url), renderConversationLibrary(conversations, libraryPage, {
    themeInit: THEME_INIT_SCRIPT, header: renderHeader('learn-german', libraryPage.url), footer: renderFooter(),
    siteName: SITE_NAME, origin: SITE_ORIGIN, escape: escapeAttribute
  }));
  updateTravelHubs(datasets.living, pages);
  updateHome(datasets);
  updateSearchIndex(allItems, pages);
  updateSitemap(allItems, pages);
  const publicSnapshots = renderPublicListSnapshots();

  console.log(`Content build complete: ${allItems.filter((item) => item.published).length} published article pages processed; ${publicSnapshots.community.length} Community and ${publicSnapshots.jobs.length} Jobs snapshot items rendered.`);
}

function loadContentType(type) {
  const config = contentTypes[type];
  const registry = readJson(config.registryPath);

  return registry.map((entry, index) => {
    const markdownRel = trimLeadingSlash(entry.markdown_path || `/content/${type}/${entry.slug}.md`);
    const markdownPath = path.join(root, markdownRel);
    const markdown = fs.existsSync(markdownPath) ? readText(markdownRel) : '';
    const frontMatter = parseFrontMatter(markdown).data;
    const source = { ...entry };
    for (const field of frontMatterComparableFields) {
      if (Object.prototype.hasOwnProperty.call(frontMatter, field)) source[field] = frontMatter[field];
    }
    const merged = normalizeItem(type, { ...source, __frontmatter: frontMatter }, index);

    return {
      ...merged,
      markdown,
      markdownRel
    };
  });
}

function loadPagesRegistry() {
  if (!fs.existsSync(path.join(root, PAGE_REGISTRY_PATH))) return [];
  const pages = readJson(PAGE_REGISTRY_PATH);
  if (!Array.isArray(pages)) {
    throw new Error(`${PAGE_REGISTRY_PATH} must contain a JSON array.`);
  }
  return pages.map((page) => ({
    ...page,
    url: normalizePageUrl(page.url),
    canonical_url: normalizePageUrl(page.canonical_url || page.url),
    tags: toArray(page.tags)
  }));
}

function normalizeItem(type, item, index) {
  const tags = toArray(item.tags?.length ? item.tags : item.chips);
  const slug = String(item.slug || '').trim();
  const published = item.published === true || item.published === 'true' || item.status === 'published';
  const url = item.url || `/germany/ja/${type}/${slug}/`;
  const summary = item.summary || item.description || '';
  const frontmatter = item.__frontmatter || {};
  const explicitImage = firstArticleImage(
    frontmatter.image,
    item.image,
    frontmatter.hero_image,
    item.hero_image,
    item.heroImage,
    item.cover_image,
    item.coverImage,
    item.thumbnail,
    item.thumbnail_url,
    item.imageUrl,
    item.image_url
  );
  const imageSrc = getArticleImageSrc({ ...item, image: explicitImage }, type);
  const hasLegacyPlaceholderImage = [
    item.image_url,
    item.imageUrl,
    item.thumbnail_url,
    item.thumbnail,
    item.cover_image,
    item.hero_image
  ].some(isLegacyPlaceholderImage);
  const imageAlt = getArticleImageAlt({
    ...item,
    image_alt: firstNonEmpty(frontmatter.image_alt, frontmatter.hero_image_alt, hasLegacyPlaceholderImage ? '' : item.image_alt, item.imageAlt, item.hero_image_alt, item.alt_text, item.alt)
  });

  const normalized = {
    ...item,
    __frontmatter: undefined,
    type,
    slug,
    url,
    summary,
    published,
    markdown_path: item.markdown_path || `/content/${type}/${slug}.md`,
    canonical_url: item.canonical_url || url,
    // Keep the derived value for machine metadata while retaining the authored
    // update date for visible editorial labels. A verification date must not be
    // presented to readers as though the article text itself changed.
    source_updated_at: firstNonEmpty(item.updated_at),
    updated_at: item.updated_at || item.last_verified || item.published_at || '',
    tags,
    home_visible: item.home_visible !== false,
    home_order: Number.isFinite(Number(item.home_order)) ? Number(item.home_order) : 1000 + index,
    hub_visible: item.hub_visible !== false,
    search_visible: item.search_visible !== false,
    sitemap_visible: item.sitemap_visible !== false,
    official_sources: normalizeSources(item.official_sources?.length ? item.official_sources : item.sources),
    disclaimer_type: item.disclaimer_type || type,
    related_articles: toArray(item.related_articles),
    image: explicitImage,
    image_url: imageSrc,
    image_src: imageSrc,
    image_alt: imageAlt,
    image_caption: firstNonEmpty(frontmatter.image_caption, item.image_caption, item.imageCaption),
    hero_aspect_ratio: firstNonEmpty(frontmatter.hero_aspect_ratio, item.hero_aspect_ratio),
    hero_image_position: firstNonEmpty(frontmatter.hero_image_position, item.hero_image_position),
    article_standard: firstNonEmpty(frontmatter.article_standard, item.article_standard),
    image_credit: firstNonEmpty(frontmatter.image_credit, item.image_credit, item.imageCredit),
    review: normalizeReview(item)
  };

  if (type !== 'learn-german') return normalized;

  return normalizeLearnGermanItem(normalized);
}

function normalizeLearnGermanItem(item) {
  const normalized = { ...item };
  const contentType = String(item.content_type || '').trim();
  normalized.content_type = learnGermanContentTypes.has(contentType) ? contentType : 'phrase';
  for (const field of learnGermanMetadataFields) {
    normalized[field] = uniqueArray(toArray(item[field]));
  }
  for (const field of learnGermanResourceFields) {
    normalized[field] = uniqueArray(toArray(item[field]));
  }
  normalized.related_living_guides = uniqueArray(toArray(item.related_living_guides));
  return normalized;
}

function writeArticlePage(type, item, allItems, conversations) {
  const config = contentTypes[type];
  const publicPath = outputPathFromUrl(item.url || `/${config.publicBase}/${item.slug}/`);
  const context = { type, item, allItems, conversations, dialogueIndex: 0, venueGalleries: [] };
  const [body, sources = '', related = ''] = christmasCities.has(item.slug)
    ? item.markdown.split(/^:::market-(?:appendix|related)[ \t]*$/m)
    : [item.markdown];
  const bodyHtml = markdownToHtml(body, context);
  const marketAppendix = {
    sources: markdownToHtml(sources.replace(/^### .+$/gm, '').replace(/^[-*] .+$/gm, ''), context),
    related: markdownToHtml(related, context)
  };
  const html = renderArticlePage(type, item, bodyHtml, allItems, marketAppendix);
  writeText(publicPath, html);
  if (context.venueGalleries.length) {
    writeText(`assets/data/${marketGalleryAsset(item.slug)}-ja.json`, JSON.stringify(context.venueGalleries, null, 2) + '\n');
  }
}

function marketGalleryAsset(slug) {
  return slug === COLOGNE_MARKET_GUIDE ? 'cologne-venue-galleries' : `${slug}-venue-galleries`;
}

function renderArticlePage(type, item, bodyHtml, allItems, marketAppendix) {
  const config = articleHubConfig(type, item);
  const title = `${item.meta_title || item.title} | ${SITE_NAME}`;
  const canonicalHref = absoluteUrl(item.canonical_url);
  const ogMeta = renderOpenGraphMeta(type, item, title, canonicalHref);
  const structuredData = renderStructuredData(type, item, title, canonicalHref);
  const articleBodyHtml = renderArticleBodyHtml(type, item, bodyHtml);
  const extraScripts = renderArticleExtraScripts(type, item);
  const christmasFilm = isChristmasFilmArticle(item);
  const interactiveLearn = /data-learn-(?:de|dialogue|mail)/.test(bodyHtml);
  const photoRoleplay = interactiveLearn && bodyHtml.includes('learn-dialogue--photo');
  const learnToolLinks = type === 'learn-german';
  const compactHeader = COMPACT_CHRISTMAS_GUIDES.has(item.slug);
  const nationalChristmasAtlas = getChristmasAtlas(item.slug)?.map === 'germany';
  const christmasVisit = christmasCities.has(item.slug) || nationalChristmasAtlas || carnivalGuide(item.slug);
  const compactCssVersion = item.slug === 'frankfurt-christmas-market-2026-guide' ? '20261206-frankfurt' : item.slug === 'dresden-striezelmarkt-2026-guide' ? '20261206-dresden' : '20261206-berlin-aachen-rich';
  const primaryHeroMedia = shouldRenderArticleHeroFigure(item)
    ? renderArticleHeroFigure(item)
    : renderArticleHeroMedia(type, item);

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${THEME_INIT_SCRIPT}
  <script src="/assets/js/site-identity.js"></script>
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttribute(item.summary)}">
  <meta name="robots" content="${item.sitemap_visible === false ? 'noindex, follow' : 'index, follow'}">
  <link rel="canonical" href="${escapeAttribute(canonicalHref)}">
${indent(renderJaHreflang(canonicalHref), 2)}
${indent(ogMeta, 2)}
  <link rel="icon" type="image/png" href="/assets/images/brand/favicon.png">
  <link rel="stylesheet" href="/assets/css/site.css">
  <link rel="stylesheet" href="/assets/css/ja-header-footer.css?v=editorial-20261202">
  <link rel="stylesheet" href="/assets/css/jconnect-ui.css">
  <link rel="stylesheet" href="/assets/css/standard-article-header.css?v=20261208-wrap">${(bodyHtml.includes('article-editorial-photo-credit') || (item.content_type === 'news' && bodyHtml.includes('article-editorial-photo-gallery'))) ? '\n  <link rel="stylesheet" href="/assets/css/article-editorial-photos.css">' : ''}${bodyHtml.includes('article-info-block') || /<img[^>]+src="[^"]+\.svg"/.test(bodyHtml) ? '\n  <link rel="stylesheet" href="/assets/css/article-info.css">' : ''}${bodyHtml.includes('class="reader-guide ') ? '\n  <link rel="stylesheet" href="/assets/css/news-reader-guide.css">' : ''}
  ${bodyHtml.includes('article-food-grid') ? '<link rel="stylesheet" href="/assets/css/article-food-grid.css?v=20261214-photo-credits">\n  ' : ''}<link rel="stylesheet" href="/assets/css/cookie-consent.css">${compactHeader ? `\n  <link rel="stylesheet" href="/assets/css/${item.slug === COLOGNE_MARKET_GUIDE ? 'christmas-guide-venues.css' : `cologne-guide.css?v=${compactCssVersion}`}">` : ''}
  <link rel="stylesheet" href="/assets/css/social-share.css">${carnivalGuide(item.slug) ? '\n  <link rel="stylesheet" href="/assets/css/carnival-guides.css?v=20261228-illustrated">' : ''}${christmasVisit || item.slug === CHRISTMAS_FOOD_GUIDE ? `\n  <link rel="stylesheet" href="/assets/css/cologne-market-visit.css?v=${nationalChristmasAtlas ? '20261214-card-views' : christmasCities.has(item.slug) ? '20261214-city-parity' : '20261214-atlas-sources'}">` : ''}${christmasCities.has(item.slug) ? '\n  <link rel="stylesheet" href="/assets/css/christmas-city-guide.css">' : ''}${[COLOGNE_MARKET_GUIDE, CHRISTMAS_FOOD_GUIDE].includes(item.slug) ? '\n  <link rel="stylesheet" href="/assets/css/cologne-market-details.css?v=20261214-inline-audio">' : ''}${interactiveLearn ? '\n  <link rel="stylesheet" href="/assets/css/learn-german-article.css?v=20261203-roleplay">' : ''}${photoRoleplay ? '\n  <link rel="stylesheet" href="/assets/css/learn-german-roleplay.css?v=20261203-practice-variants">' : ''}${learnToolLinks ? '\n  <link rel="stylesheet" href="/assets/css/learn-german-tool-links.css">' : ''}
  <link rel="stylesheet" href="/assets/css/illustrated-guide.css?v=20261208-sidebar-toc">${getChristmasAtlas(item.slug) || getTravelAtlas(item.slug) ? `\n  <link rel="stylesheet" href="/assets/css/christmas-atlas.css${nationalChristmasAtlas ? '?v=20261214-card-views' : ''}">` : ''}${getTravelAtlas(item.slug) ? '\n  <link rel="stylesheet" href="/assets/css/travel-atlas.css">' : ''}
  <link rel="stylesheet" href="/assets/css/article-layout-pilot.css?v=20261211-reader-layout">${item.slug === 'germany-new-year-2026-27' ? '\n  <link rel="stylesheet" href="/assets/css/new-year-fireworks.css?v=20270101-cinematic">' : ''}${item.slug === 'nrw-carnival-2027' ? '\n  <link rel="stylesheet" href="/assets/css/carnival-celebration.css?v=20270102-foil">' : ''}${christmasFilm ? '\n  <link rel="stylesheet" href="/assets/css/film-modal.css">' : ''}
<script src="/assets/js/cookie-consent.js" defer></script>
${indent(structuredData, 2)}
</head>
<body>
${renderHeader(type, item.url)}
${renderReaderLayout(type, item, allItems, articleBodyHtml, primaryHeroMedia, compactHeader, marketAppendix)}

${christmasFilm ? `${indent(renderChristmasFilmDialog(), 2)}\n  <script src="/assets/js/home-brand-film.js" defer></script>\n` : ''}${renderFooter()}
${extraScripts ? `${indent(extraScripts, 2)}\n` : ''}  <script src="/assets/js/common.js?v=20261208-standard-header"></script>
  <script src="/assets/js/main.js?v=20261210-reader-toc"></script>
  <script src="/assets/js/article-layout-pilot.js?v=20261211-reader-layout" defer></script>
  <script src="/assets/js/social-share.js${compactHeader ? '?v=20261206-compact' : ''}"></script>${interactiveLearn ? `\n  <script src="/assets/audio/de/catalog.js?v=20261203-roleplay" defer></script>\n  <script src="/assets/js/german-audio.js?v=20261203-roleplay" defer></script>\n  <script src="/assets/js/learn-german-article.js?v=${photoRoleplay ? '20261203-practice-variants' : '20261203-roleplay'}" defer></script>` : ''}
</body>
</html>
`;
}

function renderReaderLayout(type, item, allItems, bodyHtml, hero, compactHeader, marketAppendix) {
  const config = articleHubConfig(type, item);
  const illustrated = item.editorial_layout === 'illustrated-guide';
  const bread = item.id === 'L041';
  const toc = extractReaderContents(bodyHtml, item);
  const related = getReaderRelatedItems(item, allItems);
  const relatedSections = renderArticleReferences(item, allItems, marketAppendix.sources);
  const opening = illustrated ? bodyHtml.match(/^<p>[\s\S]*?<\/p>/)?.[0] : '';
  const introduction = illustrated ? `<div class="reader-intro">${opening || `<p>${escapeHtml(item.summary)}</p>`}</div>`
    : compactHeader ? '' : renderArticleOpeningContext(type, item, bodyHtml);
  const breadPoints = bread ? '<section class="reader-pilot-points" aria-labelledby="reader-pilot-points-title"><p id="reader-pilot-points-title"><strong>この記事のポイント</strong></p><ul><li>12種類のパンを写真・味・食感から見分ける</li><li>小麦・ライ麦・全粒粉などの表示を読み解く</li><li>食べ合わせ・パン屋での選び方・保存方法を知る</li></ul></section>' : '';
  const letterCta = renderLetterToolCta(type, item);
  const prose = opening ? bodyHtml.slice(opening.length) : bodyHtml;
  const learnStart = type === 'learn-german' ? renderLearnToolLinks('start') : '';
  const learnEnd = type === 'learn-german' ? renderLearnToolLinks('end') : '';
  const beforeBody = [renderArticleToc(toc), illustrated ? '' : letterCta].filter(Boolean).join('\n');
  const afterBody = [learnEnd, renderArticleBackLink(item, config), renderExperienceInvite(type, item), renderDisclaimer(item)].filter(Boolean).join('\n');
  const compactProse = item.slug === 'christmas-market-phrases' || christmasCities.has(item.slug);
  const renderedProse = compactProse ? prose.replace(/\n[ \t]+(?=<)/g, '\n') : illustrated ? prose : indent(prose, 10);
  const desktopContents = toc.length ? `<aside class="article-sidebar" aria-label="記事補助情報">
          <section class="article-sidebar-card article-sidebar-toc">
            <h2>目次</h2>
            <nav class="article-sidebar-toc-list" aria-label="記事内目次">
${indent(renderReaderToc(toc), 14)}
            </nav>
          </section>
        </aside>` : '';
  const desktopRelated = related.length ? `<aside class="reader-related" aria-label="関連記事">
          <h2>${bread ? '関連記事' : 'あわせて読みたい'}</h2>
${indent(related.slice(0, 5).map((entry) => renderReaderRelatedCard(entry)).join('\n'), 10)}
${related.length > 5 ? '<a class="reader-pilot-more" href="#reader-related-articles">関連記事をもっと見る <span aria-hidden="true">›</span></a>\n' : ''}        </aside>` : '';
  const radioFacts = item.slug === 'rundfunkbeitrag-guide' ? `<section class="related-section">
      <h3>記事情報</h3>
      <dl class="article-sidebar-facts">
        <div><dt>金額</dt><dd>月18.36ユーロ</dd></div>
        <div><dt>単位</dt><dd>原則、住居単位</dd></div>
        <div><dt>注意</dt><dd>WGは重複支払いに注意</dd></div>
      </dl>
    </section>` : '';

  const beforeText = [hero, introduction, breadPoints, learnStart].filter(Boolean).join('\n');
  const referencesAfterRelated = christmasCities.has(item.slug) || item.slug === CHRISTMAS_FOOD_GUIDE || Boolean(getChristmasAtlas(item.slug));
  const articleAppendix = illustrated ? [letterCta, referencesAfterRelated ? '' : relatedSections].filter(Boolean).join('\n') : '';
  const sideColumn = [desktopContents, desktopRelated].filter(Boolean).join('\n');
  const mainAppendix = [
    illustrated || referencesAfterRelated ? '' : relatedSections,
    radioFacts,
    related.length ? renderReaderRelatedFooter(related, marketAppendix.related) : '',
    referencesAfterRelated ? relatedSections : ''
  ].filter(Boolean).join('\n');
  return `  <main id="main-content" tabindex="-1" class="container article-main article-main--standard illustrated-guide reader-pilot${bread ? ' reader-pilot--bread' : ''}${compactHeader ? ' article-main--compact' : ''}">
    <nav class="reader-crumb" aria-label="パンくずリスト"><a href="/germany/ja/">ホーム</a><span aria-hidden="true">›</span><a href="${escapeAttribute(config.hubUrl)}">${escapeHtml(config.label)}</a>${item.category && item.category !== config.label ? `<span aria-hidden="true">›</span>${escapeHtml(item.category)}` : ''}</nav>
    <div class="reader-layout${illustrated ? '' : ' article-layout'}${!desktopContents ? ' reader-layout--no-toc' : ''}${!desktopRelated ? ' reader-layout--no-related' : ''}">
      <article class="article-content-shell">
${indent(renderStandardArticleHeader(type, item, { compactHeader }), 8)}
        ${beforeText}
        <div class="reader-text">
${beforeBody ? `${indent(beforeBody, 10)}\n` : ''}          <div class="article-body">
${renderedProse}
${afterBody ? `${indent(afterBody, 12)}\n` : ''}          </div>
        </div>
${articleAppendix ? `${indent(articleAppendix, 8)}\n` : ''}      </article>
${sideColumn ? `      <div class="reader-side-column">
        ${sideColumn}
      </div>\n` : ''}    </div>
${mainAppendix ? `${indent(mainAppendix, 4)}\n` : ''}  </main>`;
}

function extractReaderContents(bodyHtml, item) {
  const existing = new Map(extractArticleToc(item.markdown, item.title).map((entry) => [entry.id, entry.text]));
  const headings = [];
  function headingText(node) {
    if (node.attrs?.some(({ name, value }) =>
      (name === 'aria-hidden' && value === 'true') ||
      (name === 'class' && value.split(' ').includes('article-heading-map')))) return '';
    return node.value ?? (node.childNodes || []).map(headingText).join('');
  }
  function visit(node) {
    if (/^h[2-6]$/.test(node.tagName || '')) {
      const id = node.attrs.find(({ name }) => name === 'id')?.value;
      const text = existing.get(id) || headingText(node).trim();
      if (id && text && text !== '関連記事') headings.push({ id, text, level: Number(node.tagName[1]), children: [] });
    }
    for (const child of node.childNodes || []) visit(child);
  }
  visit(parseFragment(bodyHtml));

  const chapters = [];
  for (const heading of headings) {
    const chapter = chapters.at(-1);
    if (!chapter || heading.level <= chapter.level) chapters.push(heading);
    else chapter.children.push(heading);
  }
  return chapters;
}

function renderReaderHeadingLink({ id, text }) {
  return `<a href="#${escapeAttribute(id)}" data-reader-heading>${escapeHtml(text)}</a>`;
}

function renderReaderToc(chapters) {
  return `<ul class="reader-toc-chapters">${chapters.map((entry) =>
    `<li>${renderReaderHeadingLink(entry)}${entry.children.length ? `<ul>${entry.children.map((child) =>
      `<li>${renderReaderHeadingLink(child)}</li>`).join('')}</ul>` : ''}</li>`
  ).join('')}</ul>`;
}

function getReaderRelatedItems(item, allItems) {
  const explicit = getExplicitRelatedItems(item, allItems).filter((entry) => entry.published);
  if (item.id === 'L041') return explicit;

  const sameSection = allItems.filter((entry) => entry.published && entry.url !== item.url &&
    entry.type === item.type && entry.category === item.category &&
    entry.related_auto_visible !== false && entry.hub_visible).sort((a, b) => compareDateDesc(a.published_at, b.published_at));
  const lessons = item.type === 'learn-german' ? getRelatedLearnGermanItems(item, allItems) : [];
  const selected = uniqueItems([...explicit, ...lessons, ...sameSection]).filter((entry) => entry.published);
  if (selected.length) return selected.slice(0, 11);

  // A category with a single published article can still recommend its closest topic.
  const tags = new Set(item.tags);
  return allItems.filter((entry) => entry.published && entry.type === item.type && entry.url !== item.url &&
    entry.related_auto_visible !== false && entry.hub_visible)
    .map((entry) => ({ entry, overlap: entry.tags.filter((tag) => tags.has(tag)).length }))
    .sort((a, b) => b.overlap - a.overlap || compareDateDesc(a.entry.published_at, b.entry.published_at))
    .slice(0, 6).map(({ entry }) => entry);
}

function renderReaderRelatedCard(entry, variant = 'sidebar') {
  const footer = variant !== 'sidebar';
  const inline = variant === 'inline';
  const titleTag = inline ? 'strong' : 'h3';
  const title = inline ? entry.title.split('｜')[0] : entry.title;
  const src = getArticleImageSrc(entry, entry.type);
  const label = footer ? `<span data-reader-card-label>${escapeHtml(entry.category)}</span>` : '';
  return `<a class="${footer ? 'reader-footer-card' : 'reader-related-card'}" href="${escapeAttribute(entry.url)}" data-reader-card>
    ${renderCardMedia(entry, entry.type, { decorative: true, src: inline ? getArticleThumbnailSrc(src) : src })}
    <div><${titleTag} data-reader-card-title>${escapeHtml(title)}</${titleTag}><div class="reader-related-meta">${label}<time datetime="${escapeAttribute(entry.published_at)}">${escapeHtml(entry.published_at)}</time></div></div>
  </a>`;
}

function renderReaderRelatedFooter(related, editorialLinks = '') {
  return `<section class="reader-related-footer" id="reader-related-articles" aria-labelledby="reader-related-title">
      <h2 id="reader-related-title">おすすめの関連記事</h2>
      <div class="reader-related-grid">
${indent(related.slice(0, 11).map((entry) => renderReaderRelatedCard(entry, 'footer')).join('\n'), 8)}
      </div>${editorialLinks ? `\n      <div class="market-related-links">${editorialLinks}</div>` : ''}
    </section>`;
}

// Standard Article Layout: shared static header for every editorial route.
// Publication dates remain in the header and machine-readable metadata.
function renderStandardArticleHeader(type, item, { compactHeader = false } = {}) {
  const config = articleHubConfig(type, item);
  const category = firstNonEmpty(item.category, config.label);
  const tags = item.tags.map(tag => `<span class="article-chip">${escapeHtml(tag)}</span>`).join('');
  const film = renderArticleChristmasFilm(item);
  const date = compactHeader ? '<span class="article-edition">2026年12月版</span>' : renderArticleHeaderDate(item);
  const left = film || tags ? `<div class="article-header-details-left">${film}${tags ? `<div class="article-meta">${tags}</div>` : ''}</div>` : '';
  const right = category || date ? `<div class="article-header-meta">${category ? `<span class="article-kicker">${escapeHtml(category)}</span>` : ''}${date}</div>` : '';
  return `<header class="article-header article-header--standard${compactHeader ? ' article-header--compact' : ''}">
  <h1 class="article-title">${escapeHtml(item.title)}</h1>
${left || right ? `  <div class="article-header-tools article-header-details">${left}${right}</div>\n` : ''}  <div class="article-header-actions" data-article-actions>${renderArticleAiNotice()}</div>
</header>`;
}

function renderArticleHeaderDate(item) {
  const published = firstNonEmpty(item.published_at);
  const updated = firstNonEmpty(item.source_updated_at);
  const distinct = Boolean(updated && updated !== published);
  const value = distinct ? updated : published;
  if (!value) return '';
  const month = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.slice(0, 7) : value;
  return `<span class="article-edition"><span>${distinct ? '最終更新' : '公開'}</span> <time datetime="${escapeAttribute(value)}">${escapeHtml(month)}</time></span>`;
}

// Remove repeated summary text, not distinct editorial information. Compare
// only the first paragraph, and never discard content from the article body.
function renderArticleOpeningContext(type, item, bodyHtml) {
  const opening = bodyHtml.trimStart().match(/^<p>([\s\S]*?)<\/p>/);
  const normalize = value => String(value).replace(/<\/?(?:strong|em|b|i)>/gi, '').replace(/\s+/g, ' ').trim();
  const summary = escapeHtml(item.summary || '');
  const duplicate = opening && normalize(opening[1]) === normalize(summary);
  const lead = summary && !duplicate ? `  <p class="article-summary">${summary}</p>` : '';
  // Event dates/venues and language-learning attributes remain useful context;
  // news/column region/type boilerplate and repeated publication dates do not.
  const meta = renderArticleMetaSpans(type, item);
  if (!lead && !meta) return '';
  return `<div class="article-opening-context">
${lead ? `${lead}\n` : ''}${meta ? `  <div class="article-meta">${meta}</div>\n` : ''}</div>`;
}

function renderArticleAiNotice() {
  return '<a class="article-ai-link" href="/germany/ja/about/#ai-policy">AI活用について</a>';
}

function renderArticleBodyHtml(type, item, bodyHtml) {
  if (type === 'learn-german' && item.slug === 'german-news-reading-guide') {
    return `${bodyHtml}\n${renderGermanNewsLearningPanel()}`;
  }
  return bodyHtml;
}

// Optional display-only metadata shared by both JA hero renderers and inherited
// by the English build. Leave default markup unchanged for existing articles.
function renderArticleHeroFrameAttributes(item) {
  const ratio = firstNonEmpty(item.hero_aspect_ratio);
  if (ratio && !['16:9', '3:2', '4:3', 'original'].includes(ratio)) {
    throw new Error(`${item.slug}: unsupported hero_aspect_ratio: ${ratio}`);
  }
  const position = firstNonEmpty(item.hero_image_position);
  return `${ratio ? ` data-hero-aspect="${escapeAttribute(ratio)}"` : ''}${position ? ` style="--article-hero-position:${escapeHtml(position)}"` : ''}`;
}

function renderArticleHeroFigure(item) {
  const src = resolveContentImage(item);
  const alt = getArticleImageAlt(item);
  const caption = firstNonEmpty(item.hero_image_caption);
  const photoCredit = renderArticlePhotoCredit(src);
  return `<figure class="article-hero-figure">
  <div class="article-hero-frame"${renderArticleHeroFrameAttributes(item)}>
    <img ${renderArticleImageAttributes(src, alt, 'article-hero-image', 'eager')}>
  </div>
${caption || photoCredit ? `  <figcaption>${escapeHtml(caption)}${photoCredit}</figcaption>` : ''}
</figure>`;
}

function shouldRenderArticleHeroFigure(item) {
  const heroImage = firstNonEmpty(item.hero_image);
  return item.slug === 'berlin-weekend-trip' && heroImage.endsWith('.svg');
}

function renderArticleExtraScripts(type, item) {
  if (item.slug === 'germany-new-year-2026-27') {
    return '<script src="/assets/js/new-year-fireworks.js?v=20270102-reading" defer></script>';
  }
  if (carnivalGuide(item.slug)) {
    return '<script src="/assets/js/cologne-market-visit.js?v=20261214-city-parity" defer></script>\n<script src="/assets/js/carnival-guides.js?v=20261228-illustrated" defer></script>' + (item.slug === 'nrw-carnival-2027' ? '\n<script src="/assets/js/carnival-celebration.js?v=20270102-foil" defer></script>' : '');
  }
  if ([COLOGNE_MARKET_GUIDE, CHRISTMAS_FOOD_GUIDE].includes(item.slug)) {
    return '<script src="/assets/js/german-audio.js?v=20261203-roleplay" defer></script>\n<script src="/assets/js/cologne-market-visit.js?v=20261214-city-parity" defer></script>';
  }
  if (getChristmasAtlas(item.slug)?.map === 'germany') {
    return [
      '<script src="/assets/js/cologne-market-visit.js?v=20261214-national-atlas" defer></script>',
      '<script src="/assets/js/list-views.js" defer></script>',
      '<script src="/assets/js/christmas-atlas.js" defer></script>'
    ].join('\n');
  }
  if (christmasCities.has(item.slug)) {
    return '<script src="/assets/js/cologne-market-visit.js?v=20261214-city-parity" defer></script>';
  }
  if (type === 'learn-german' && item.slug === 'german-news-reading-guide') {
    return '<script src="/assets/js/german-news-learning.js"></script>';
  }
  return '';
}

const MARKET_DAY_STATUS = {
  closed: { symbol: '×', label: '終日休業' },
  opening: { symbol: '◆', label: '開場時間変更' },
  short: { symbol: '◆', label: '短縮営業' },
  changed: { symbol: '◇', label: '特別営業時間' },
  limited: { symbol: '▧', label: '限定開催' },
  late: { symbol: '●', label: 'クリスマス後の開催' },
  pending: { symbol: '?', label: '特別営業時間未確認' }
};

function marketMapQuery(venue) {
  return `${venue.lat},${venue.lon}`;
}

function marketMapLink(venue) {
  return `https://www.google.com/maps/search/?api=1&query=${marketMapQuery(venue)}`;
}

function marketVenueLabel(venue) {
  return `${String.fromCodePoint(0x245f + venue.number)} ${venue.name_ja.replace(/（[^）]*終了）$/, '')}`;
}

function marketStatusLabel(type) {
  const { label, symbol } = MARKET_DAY_STATUS[type];
  return `<span class="market-status market-status--${type}"><b aria-hidden="true">${symbol}</b> <span>${label}</span></span>`;
}

function marketDate(date) {
  return `<time datetime="${date}">${date}</time>`;
}

function renderMarketSchedule(table, context) {
  const city = christmasCities.get(context.item.slug);
  const venues = [...city.venues, ...(city.supplementary_venues || [])];
  const overrides = christmasSchedules[city.city]?.venues || {};
  const usesNumberColumn = table.header[0] === '番号';
  if (venues.length !== table.rows.length) throw new Error(`Invalid timetable venue count: ${city.city}`);

  const legend = new Set();
  const schedule = venues.map((venue, index) => {
    const number = String.fromCodePoint(0x245f + venue.number);
    const [label, hours, admission, map] = table.rows[index];
    const override = overrides[venue.number] || {};
    const periods = override.periods || [[venue.season_start, venue.season_end]];
    const events = {
      ...Object.fromEntries((venue.closed_dates || []).map(date => [date, ['closed']])),
      ...Object.fromEntries(Object.entries(venue.opening_overrides || {}).map(([date, time]) => [date, ['opening', time]])),
      ...override.events
    };
    if ((usesNumberColumn ? Number(label) !== venue.number : !label?.startsWith(number)) ||
      periods.some(([start, end], i) => !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) ||
        start > end || (i > 0 && start <= periods[i - 1][1]))) {
      throw new Error(`Invalid timetable for ${venue.id}`);
    }
    const exceptions = Object.entries(events).sort(([first], [second]) => first.localeCompare(second));
    for (const [date, [type]] of exceptions) {
      if (!(type in MARKET_DAY_STATUS) || !periods.some(([start, end]) => start <= date && date <= end)) {
        throw new Error(`Invalid exception ${date} for ${venue.id}`);
      }
      if (!['closed', 'opening'].includes(type)) legend.add(type);
    }
    if (override.limited) legend.add('limited');
    return {
      periods, exceptions, limited: Boolean(override.limited),
      label: usesNumberColumn ? marketVenueLabel(venue) : label,
      dates: usesNumberColumn ? periods.map(([start, end]) =>
        start === end ? marketDate(start) : `${marketDate(start)} – ${marketDate(end)}`).join('<br>') : renderInline(hours, context),
      hours: usesNumberColumn ? renderInline(hours, context) : renderInline(admission, context),
      admission: usesNumberColumn ? renderInline(admission, context) : '',
      map: usesNumberColumn ? marketMapLink(venue) : splitArticleMapLink(map).mapHref
    };
  });

  const labels = ['会場', '開催期間', '通常営業時間・例外', '地図'];
  const rows = schedule.map((entry, index) => {
    const labelId = `market-venue-${venues[index].number}`;
    const details = usesNumberColumn ? entry.exceptions.map(([date, [type, time]]) =>
      `<li>${marketDate(date)} ${marketStatusLabel(type)}${time ? ` <span>${escapeHtml(time)}</span>` : ''}</li>`) : [];
    const notes = details.length ? `<ul class="market-schedule-exceptions">${details.join('')}</ul>` : '';
    const admission = entry.admission ? ` <span class="market-schedule-admission"><b>入場・料金</b> ${entry.admission}</span>` : '';
    return `<tr role="row"><td role="cell" data-label="会場" id="${labelId}">${renderInline(entry.label, context)}</td>
<td role="cell" data-label="開催期間">${entry.dates}</td><td role="cell" data-label="通常営業時間・例外">${entry.hours}${admission}${notes}</td><td role="cell" class="cologne-table-map-cell">${renderArticleMapLink(entry.map, labelId)}</td></tr>`;
  }).join('\n');
  context.tableIndex = Number(context.tableIndex || 0) + 1;
  const hintId = `${context.item.slug}-table-${context.tableIndex}-scroll-hint`;
  const timetable = `<div class="jc-table-region">
  <p class="jc-table-scroll-hint" id="${hintId}">この表は横にスクロールできます。表にフォーカスした後、左右の矢印キーでも内容を確認できます。</p>
  <div class="jc-table-wrap" role="region" aria-label="記事内の情報表（横スクロール可能）" aria-describedby="${hintId}" tabindex="0">
    <table class="jc-info-table cologne-mapped-table market-city-hours" role="table">
      <thead role="rowgroup"><tr role="row">${labels.map((label, index) =>
        `<th role="columnheader" scope="col"${index === 3 ? ' class="cologne-table-map-cell"' : ''}>${label}</th>`).join('')}</tr></thead>
      <tbody role="rowgroup">${rows}</tbody>
    </table>
  </div>
</div>`;
  const timeline = schedule.map(({ periods, exceptions, limited }, index) =>
    ({ periods, exceptions, limited, ...(venues[index].timeline_label ? { label: venues[index].timeline_label } : {}) }));
  return renderMarketSchedulePanels(timetable, timeline, { legend });
}

function renderMarketSchedulePanels(timetable, periods, { national = false, legend = new Set() } = {}) {
  return `<div class="cologne-schedule"${national ? ' data-atlas-schedule' : ''} data-cologne-schedule="${escapeAttribute(JSON.stringify(periods))}">
  <div class="cologne-schedule-switches" role="tablist" aria-label="開催日程の表示切り替え" hidden>
    <button type="button" role="tab" id="cologne-schedule-timeline-tab" aria-controls="cologne-schedule-timeline" aria-selected="true">タイムライン</button>
    <button type="button" role="tab" id="cologne-schedule-table-tab" aria-controls="cologne-schedule-table" aria-selected="false" tabindex="-1">表</button>
  </div>
  <div id="cologne-schedule-table" role="tabpanel" aria-labelledby="cologne-schedule-table-tab"><div class="article-info-block">
${indent(timetable, 4)}
  </div></div>
  <div id="cologne-schedule-timeline" role="tabpanel" aria-labelledby="cologne-schedule-timeline-tab" hidden>
    <div class="cologne-timeline-exceptions"></div>
    <p class="cologne-timeline-scroll-help">開催期間を横にスクロールできます</p>
    <div class="cologne-timeline-scroll" tabindex="0" role="region" aria-label="会場別の開催期間">
      <table class="cologne-timeline${national ? ' christmas-atlas-timeline' : ''}">
        <thead><tr><th scope="col">会場</th><th scope="col" aria-label="期間">
          <div class="cologne-timeline-axis">
            <div class="cologne-timeline-grid cologne-timeline-months"></div>
            <div class="cologne-timeline-grid cologne-timeline-weeks"></div>
          </div>
        </th>${national ? '' : '<th scope="col">地図</th>'}</tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <ul class="cologne-timeline-legend">
      <li><span class="cologne-timeline-key" aria-hidden="true"></span>開催日</li>
      <li><span class="cologne-timeline-key cologne-timeline-key--late" aria-hidden="true"></span>クリスマス後</li>
      <li><span class="cologne-timeline-key cologne-timeline-key--closed" aria-hidden="true"></span>休業日</li>
      ${[...legend].map(type => `<li>${marketStatusLabel(type)}</li>`).join('')}
    </ul>
  </div>
</div>`;
}

function renderGermanyAtlasSchedule(atlas) {
  const periods = [];
  const labels = ['都市・代表会場', '開催期間', '通常営業時間・例外'];
  const rows = atlas.markets.map(market => {
    const [opening, closing] = market.dates;
    const start = `2026-${opening}`;
    const end = `${closing < opening ? 2027 : 2026}-${closing}`;
    const mainCologne = market.id === 'cologne'
      ? christmasCities.get(COLOGNE_MARKET_GUIDE).venues[0]
      : null;
    const cityEvents = christmasSchedules[market.id]?.venues?.[market.scheduleVenue]?.events || {};
    const events = Object.fromEntries(Object.entries({ ...cityEvents, ...market.exceptions }).filter(([date]) => date >= start && date <= end));
    for (const date of mainCologne?.closed_dates || []) {
      if (date >= start && date <= end) events[date] = ['closed'];
    }
    const closed = new Set(Object.entries(events).filter(([, [type]]) => type === 'closed').map(([date]) => date));
    if (market.weekdays) {
      for (let day = Date.parse(start); day <= Date.parse(end); day += 86400000) {
        const date = new Date(day);
        if (!market.weekdays.includes(date.getUTCDay())) closed.add(date.toISOString().slice(0, 10));
      }
    }
    const label = `${market.number} ${market.name[0]}`;
    const exceptions = Object.entries(events).sort(([first], [second]) => first.localeCompare(second));
    const allExceptions = new Map(exceptions);
    for (const date of closed) allExceptions.set(date, ['closed']);
    for (const [date, time] of Object.entries(mainCologne?.opening_overrides || {})) {
      if (date >= start && date <= end) allExceptions.set(date, ['opening', time]);
    }
    periods.push({ periods: [[start, end]], exceptions: [...allExceptions], limited: Boolean(market.weekdays) });
    const details = exceptions.map(([date, [type, time]]) =>
      `<li>${marketDate(date)} ${marketStatusLabel(type)}${time ? ` <span>${escapeHtml(time)}</span>` : ''}</li>`
    ).join('');
    const values = [`<strong data-market-name>${escapeHtml(label)}</strong><span class="christmas-atlas-table-venue">${escapeHtml(market.venue[0])}</span>`,
      `${marketDate(start)} – ${marketDate(end)}`,
      escapeHtml(market.note[0]) + (details ? `<ul class="market-schedule-exceptions">${details}</ul>` : '')];
    return `<tr role="row">${values.map((value, i) => `<td role="cell" data-label="${labels[i]}">${value}</td>`).join('')}</tr>`;
  }).join('\n');
  const timetable = `<div class="jc-table-wrap" role="region" aria-label="会場別の開催日程と営業時間" tabindex="0">
  <table class="jc-info-table christmas-atlas-hours" role="table">
    <thead role="rowgroup"><tr role="row">${labels.map(label => `<th role="columnheader" scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody role="rowgroup">${rows}</tbody>
  </table>
</div>`;
  return '<span id="2026年の10会場を日程から選ぶ" class="christmas-atlas-legacy-anchor"></span>\n'
    + renderMarketSchedulePanels(timetable, periods, { national: true });
}

function renderMarketFoodGrid(rows, context, { local = false } = {}) {
  const noteId = local ? 'cologne-local-food-note' : 'cologne-food-note';
  const realPhotos = rows.filter(([cell]) => articlePhotoCredits.has(parseInlineArticleImage(cell)[2])).length;
  const note = !local ? '料理イラスト：AI生成。' : realPhotos === 0 ? '掲載画像はAI生成イメージです。'
    : realPhotos < rows.length ? '一部の料理画像はAI生成イメージです。' : '';
  const cards = rows.map(([cell, title, firstLine, secondLine]) => {
    const [, alt, src] = parseInlineArticleImage(cell);
    const heading = renderInline(title, context);
    const detail = renderInline(firstLine, context);
    const lastLine = renderInline(secondLine, context);
    const credit = renderArticlePhotoCredit(src);
    return `<article class="bird-profile-card cologne-food-card">
  <figure class="cologne-food-figure">
    <div class="bird-card-media"><img ${renderArticleImageAttributes(src, alt, 'bird-card-image')}></div>${credit ? `\n    <figcaption>${credit}</figcaption>` : ''}
  </figure>
  <div class="bird-card-body">
    <h3${local ? '' : ' lang="de"'}>${heading}</h3>
    <p>${local ? detail : `<strong>${detail}</strong>`}</p>
    <p>${lastLine}</p>
  </div>
</article>`;
  }).join('\n');
  return `<div class="bird-profile-grid cologne-food-grid${local ? ' cologne-local-food-grid' : ''}"${note ? ` aria-describedby="${noteId}"` : ''}>
${indent(cards, 2)}
</div>
${note ? `<p class="cologne-food-note" id="${noteId}">${note}</p>` : ''}`;
}

function renderCologneRating(score) {
  const { symbol, label } = COLOGNE_RATINGS[score - 1];
  return `<span class="cologne-venue-score" data-score="${score}" role="img" aria-label="${label}">${symbol}</span>`;
}

function renderCologneRatingLegend() {
  const items = COLOGNE_RATINGS.map((rating, index) =>
    `<li><span class="cologne-venue-score" data-score="${index + 1}" aria-hidden="true">${rating.symbol}</span> ${rating.label}</li>`
  ).reverse().join('');
  return `\n<ul class="cologne-rating-legend" aria-label="編集部の評価">${items}</ul>`;
}

function renderMarketMap(illustration, city) {
  const mapId = city.google_my_maps_id;
  const baseUrl = 'https://www.google.com/maps/d';
  const venues = [...city.venues, ...(city.supplementary_venues || [])];
  const latitudes = venues.map(venue => venue.lat);
  const longitudes = venues.map(venue => venue.lon);
  const bounds = [Math.min(...latitudes), Math.min(...longitudes), Math.max(...latitudes), Math.max(...longitudes)];
  const pin = city.illustration_overlay;
  const annotated = pin ? illustration.replace('</a>', `<span class="cologne-illustration-pin" data-article-image-overlay aria-hidden="true"><span class="cologne-pin-number"><b>${pin.number}</b></span><span class="cologne-pin-plaque"><strong>${escapeHtml(pin.label)}</strong><small class="cologne-pin-original">${escapeHtml(pin.name)}</small><small>(${escapeHtml(pin.place)})</small></span></span></a>`) : illustration;
  const map = mapId ? `<div data-map-media data-src="${baseUrl}/embed?mid=${escapeAttribute(mapId)}" data-map-bounds="${bounds.join(',')}" aria-label="クリスマスマーケットの全会場を表示したGoogle マップ"></div>
    <p><a data-map-external href="${baseUrl}/viewer?mid=${escapeAttribute(mapId)}">Google マップで全会場を開く</a></p>`
    : `<p>全会場を表示するGoogle マイマップは準備中です。</p>
    <ul>${venues.map(venue => `<li><a href="${marketMapLink(venue)}">${escapeHtml(marketVenueLabel(venue))}</a></li>`).join('')}</ul>`;
  return `<div class="cologne-market-map" data-cologne-map>
  <div class="cologne-map-switches" data-map-switches role="tablist" aria-label="会場マップの表示切り替え" hidden>
    <button type="button" role="tab" id="cologne-map-illustration-tab" aria-controls="cologne-map-illustration" aria-selected="true">イラストマップ</button>
    <button type="button" role="tab" id="cologne-map-google-tab" aria-controls="cologne-map-google" aria-selected="false" tabindex="-1">Google マップ</button>
  </div>
  <div id="cologne-map-illustration" role="tabpanel" aria-labelledby="cologne-map-illustration-tab">${annotated}</div>
  <div id="cologne-map-google" class="cologne-map-google" role="tabpanel" aria-labelledby="cologne-map-google-tab" hidden>
    ${map}
    <small><a href="https://www.openstreetmap.org/copyright">地図の位置データ</a> © OpenStreetMap contributors</small>
  </div>
</div>`;
}

function renderMarketVideo(video) {
  if (!video || !/^[\w-]{11}$/.test(video.id)) throw new Error('Invalid Christmas market video.');
  const url = new URL(`https://www.youtube-nocookie.com/embed/${video.id}`);
  url.searchParams.set('playsinline', '1');
  if (video.end) {
    url.searchParams.set('start', String(video.start));
    url.searchParams.set('end', String(video.end));
  }
  return `<figure class="cologne-visit-video" data-cologne-video>
  <div class="cologne-video-player" aria-label="クリスマスマーケットの現地映像" data-src="${escapeAttribute(url.href)}"></div>
  <figcaption><a href="https://www.youtube.com/watch?v=${video.id}">${escapeHtml(video.title)}</a> · ${escapeHtml(video.author)}${video.end ? ` · <span>短い抜粋</span>` : ''}</figcaption>
</figure>`;
}

function renderGermanNewsLearningPanel() {
  return `<section class="related-section german-news-learning-panel" data-german-news-learning aria-labelledby="germanNewsLearningTitle">
  <div class="jc-section-head">
    <div>
      <h2 id="germanNewsLearningTitle">ドイツ語ニュース素材</h2>
      <p>以下は外部メディアの記事をドイツ語学習の素材として表示するものです。J-Connectの日本語ニュース解説・編集記事ではありません。</p>
    </div>
  </div>
  <div class="jc-article-grid learn-card-grid" data-german-news-list aria-live="polite">
    <div class="news-events-empty">
      <h3>外部ニュースを使ったドイツ語読解</h3>
      <p>見出し、要点、語彙を確認しながら、配信元の記事を学習素材として活用できます。</p>
    </div>
  </div>
</section>`;
}

function renderHeader(activeType, currentUrl) {
  return renderLayoutBlock('ja-header', renderHeaderTemplate(activeType, currentUrl));
}

function renderFooter() {
  return renderLayoutBlock('ja-footer', fillTemplate(readLayoutTemplate('ja-footer'), identityTemplateValues()));
}

function renderHeaderTemplate(activeType, currentUrl) {
  const active = (type) => activeType === type ? ' class="active" aria-current="page"' : '';
  return fillTemplate(readLayoutTemplate('ja-header'), {
    ...identityTemplateValues(),
    active_home: active('home'),
    active_about: active('about'),
    active_community: active('community'),
    ...headerNavigation(currentUrl, activeType),
    active_jobs: active('jobs'),
    active_events: active('events'),
    active_learn_german: active('learn-german'),
    active_eat: active('eat'),
    active_shopping: active('shopping'),
    active_medical: active('medical'),
    current_url: escapeAttribute(currentUrl || '/germany/ja/')
  });
}

function identityTemplateValues() {
  return {
    service_name: escapeAttribute(SITE_IDENTITY.serviceName),
    service_name_upper: escapeHtml(SITE_IDENTITY.serviceNameUpper),
    service_logo_alt: escapeAttribute(`${SITE_IDENTITY.serviceName}（${SITE_IDENTITY.parentBrandName}）`),
    tagline: escapeHtml(SITE_IDENTITY.tagline),
    relationship: escapeHtml(SITE_IDENTITY.relationship),
    copyright_holder: escapeHtml(SITE_IDENTITY.copyrightHolder)
  };
}

function renderLayoutBlock(name, html) {
  return `  <!-- LAYOUT:${name}:start -->\n${indent(html.trim(), 2)}\n  <!-- LAYOUT:${name}:end -->`;
}

function readLayoutTemplate(name) {
  return readText(`templates/layout/${name}.html`);
}

function fillTemplate(template, values) {
  return template.replace(/\{\{([a-z0-9_]+)\}\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) return match;
    return values[key];
  });
}

function markdownToHtml(markdown, context) {
  const source = stripFrontMatter(markdown).replace(/\r\n/g, '\n').trim();
  if (!source) return '';

  const lines = source.split('\n');
  const html = [];
  const headingIdCounts = new Map();
  // Each race comparison row links to its profile. FAQ headings have no race row.
  const raceHeadingIds = context.item.slug === 'europe-scenic-marathons'
    ? new Set(Array.from(source.matchAll(/^\| \[[^\]]+\]\(#([^)]*)\)/gm), match => match[1]))
    : null;
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    const cologne = context.item.slug === COLOGNE_MARKET_GUIDE;
    const heading = trimmed.match(cologne ? /^(#{1,4})\s+(.+)$/ : /^(#{1,3})\s+(.+)$/);
    if (heading) {
      const headingParts = splitArticleMapLink(heading[2]);
      const headingText = stripInlineMarkdown(headingParts.markdown).trim();
      context.headingText = headingText;
      if (heading[1].length === 1 && headingText === context.item.title) {
        index += 1;
        continue;
      }
      const level = Math.max(heading[1].length, 2);
      // Adding the German place name and map control must not break saved links
      // to the existing Cologne venue and activity headings.
      const anchorText = headingParts.mapHref && context.item.slug === 'cologne-christmas-markets-2026-guide'
        ? headingText.replace(/（[A-Za-zÀ-ž][^）]*）/gu, '')
        : headingText;
      const headingId = createUniqueHeadingId(anchorText, headingIdCounts);
      context.headingId = headingId;
      const previousBudgetId = getChristmasAtlas(context.item.slug)?.previousBudgetId;
      if (previousBudgetId && headingText === '12月24日以降・年末年始') {
        html.push(`<span id="${escapeAttribute(previousBudgetId)}" class="christmas-atlas-legacy-anchor"></span>`);
      }

      let classAttribute = (context.item.slug === 'berlin-weekend-trip' || SHOPPING_REPORTS.has(context.item.slug)) && /^公式情報/.test(headingText)
        ? ' class="official-source-section"'
        : '';
      if (level === 3 && raceHeadingIds?.has(headingId)) classAttribute = ' class="race-heading"';
      if (level === 2 && context.item.slug === 'germany-new-year-2026-27' && headingText.includes('｜')) classAttribute = ' class="venue-heading"';
      if (level === 3 && context.item.slug === 'nrw-carnival-2027' && headingText.includes('｜')) classAttribute = ' class="venue-heading"';
      const numberedVenue = context.item.slug === COLOGNE_MARKET_GUIDE ? /^[①-⑨]\s/ : /^[①-⑧]\s/;
      if ((level === 2 || level === 3) && COMPACT_CHRISTMAS_GUIDES.has(context.item.slug) && numberedVenue.test(headingText)) classAttribute = ' class="venue-heading"';
      let headingContent = renderInline(headingParts.markdown, context);
      // Keep the primary saved section links for the explicitly scoped rewrites.
      const aliases = CHRISTMAS_GUIDE_SECTION_ALIASES.get(context.item.slug)?.get(headingText);
      for (const aliasId of [aliases].flat().filter(Boolean)) {
        if (headingIdCounts.has(aliasId)) continue;
        headingIdCounts.set(aliasId, 1);
        headingContent = `<span class="article-anchor-alias" id="${escapeAttribute(aliasId)}" aria-hidden="true"></span>${headingContent}`;
      }
      if (level === 3 && headingParts.mapHref && context.item.slug === 'christmas-markets-duesseldorf') {
        const query = new URL(headingParts.mapHref).searchParams.get('query');
        const aliasId = DUESSELDORF_VENUE_ALIASES.get(query);
        if (aliasId && !headingIdCounts.has(aliasId)) {
          headingIdCounts.set(aliasId, 1);
          headingContent = `<span class="article-anchor-alias" id="${escapeAttribute(aliasId)}" aria-hidden="true"></span>${headingContent}`;
        }
      }
      // The removed photo-guide introduction remains a valid bookmark target.
      if (level === 3 && context.item.slug === 'cologne-christmas-markets-2026-guide' && /^①\s/.test(headingText)) {
        const aliasId = createHeadingId('地図①〜⑧の会場を写真で紹介');
        if (!headingIdCounts.has(aliasId)) {
          headingIdCounts.set(aliasId, 1);
          headingContent = `<span class="article-anchor-alias" id="${escapeAttribute(aliasId)}" aria-hidden="true"></span>${headingContent}`;
        }
      }
      const travelStop = getTravelAtlas(context.item.slug)?.stops.find(stop => stop.anchor === headingId);
      if (travelStop && context.item.slug === 'duesseldorf-weekend-trips') {
        headingContent = `<span class="christmas-atlas-number travel-spot-number" aria-hidden="true">${travelStop.number}</span><span>${headingContent}</span>`;
      }
      const travelMapHref = headingParts.mapHref;
      if (travelMapHref) {
        classAttribute = classAttribute
          ? classAttribute.replace(/"$/, ' article-heading-with-map"')
          : ' class="article-heading-with-map"';
        const labelId = `${headingId}-label`;
        headingContent = `<span class="article-heading-label" id="${escapeAttribute(labelId)}">${headingContent}</span>${renderArticleMapLink(travelMapHref, labelId)}`;
      }
      html.push(`<h${level}${classAttribute} id="${escapeAttribute(headingId)}">${headingContent}</h${level}>`);
      index += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      html.push('<hr>');
      index += 1;
      continue;
    }

    if ((context.type === 'events' || carnivalGuide(context.item.slug) || christmasCities.has(context.item.slug) || context.item.slug === 'duesseldorf-weekend-trips') && [':::market-venue-gallery', ':::cologne-venue-gallery'].includes(trimmed)) {
      const end = lines.findIndex((entry, position) => position > index && entry.trim() === ':::');
      if (end < 0) throw new Error(`Unclosed venue gallery in ${context.item.slug}.`);
      const photos = lines.slice(index + 1, end).filter(line => line.trim()).map(line => parseInlineArticleImage(line.trim()));
      if (photos.length < 2 || photos.some(photo => !photo || !(renderArticlePhotoCredit(photo[2]) || isEditorialPhotoCaption(photo[3])))) {
        throw new Error(`A venue gallery in ${context.item.slug} needs a lead and credited supporting photos.`);
      }
      const [lead, ...supporting] = photos;
      const previews = supporting.map((photo, position) => renderInlineArticleFigure(photo, context, 'thumbnail', {
        more: position === 3 && supporting.length > 4 ? supporting.length - 3 : 0,
        overflow: position >= 4
      }));
      const galleryIndex = context.venueGalleries.push(`<div class="cologne-gallery-previews">
${previews.join('\n')}
</div>`) - 1;
      const galleryAsset = marketGalleryAsset(context.item.slug);
      // Older cached viewers only know numeric keys in the Cologne gallery.
      const galleryKey = context.item.slug === COLOGNE_MARKET_GUIDE ? galleryIndex : `${galleryAsset}:${galleryIndex}`;
      html.push(`<div data-article-gallery="${galleryKey}" data-gallery-asset="${galleryAsset}">
${renderInlineArticleFigure(lead, context)}
</div>`);
      index = end + 1;
      continue;
    }

    if ([':::market-video', ':::cologne-market-video'].includes(trimmed)) {
      html.push(renderMarketVideo(christmasVideos[christmasCities.get(context.item.slug)?.city]));
      index += 1;
      continue;
    }

    if ((christmasCities.has(context.item.slug) || getChristmasAtlas(context.item.slug)?.map === 'germany')
      && [':::cologne-faq', ':::market-faq'].includes(trimmed)) {
      const end = lines.findIndex((entry, position) => position > index && entry.trim() === ':::');
      if (end < 0) throw new Error('Unclosed Cologne FAQ block.');
      const faq = markdownToHtml(lines.slice(index + 1, end).join('\n'), context);
      html.push(`<div class="cologne-faq">\n${faq}\n</div>`);
      index = end + 1;
      continue;
    }

    const marketPhrases = trimmed === ':::cologne-phrases' && (cologne || context.item.slug === CHRISTMAS_FOOD_GUIDE);
    if (marketPhrases || (cologne && [':::cologne-access', ':::cologne-walking-routes'].includes(trimmed))) {
      const end = lines.findIndex((entry, position) => position > index && entry.trim() === ':::');
      if (end < 0) throw new Error(`Unclosed Cologne guide block: ${trimmed}`);
      const content = lines.slice(index + 1, end);
      if (marketPhrases) {
        const phrases = content.map((row, phraseIndex) => {
          const [german, translation, clip] = row.split('|').map(value => value.trim());
          if (!german || !translation || !/^[a-f0-9]{32}$/.test(clip)) {
            throw new Error(`Invalid Cologne pronunciation row: ${row}`);
          }
          const label = `cologne-phrase-${phraseIndex + 1}`;
          return `<li><span class="cologne-phrase-source"><code id="${label}" lang="de">${escapeHtml(german)}</code> <button type="button" class="cologne-phrase-play" aria-label="発音を聞く" aria-describedby="${label}" aria-pressed="false" data-cologne-audio="${clip}" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l5 4V5L7 9H3Zm13 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/><rect x="6" y="6" width="12" height="12" rx="1"/></svg></button></span> <span class="cologne-phrase-translation">${escapeHtml(translation)}</span></li>`;
        });
        html.push(`<ul class="cologne-phrases">
${indent(phrases.join('\n'), 2)}
</ul>`);
      } else if (trimmed === ':::cologne-access') {
        const icons = ['🚆', '🚋', '🅿️'];
        const cards = content.join('\n').split(/^---$/m).map((card, cardIndex) => {
          const body = markdownToHtml(card, context).replace(/(<h3[^>]*>)/, `$1<span aria-hidden="true">${icons[cardIndex]}</span> `);
          return `<div class="bird-profile-card"><div class="bird-card-body">
${indent(body, 2)}
</div></div>`;
        });
        html.push(`<div class="bird-profile-grid cologne-access">
${indent(cards.join('\n'), 2)}
</div>`);
      } else {
        const routes = content.map(row => {
          const [label, ...stops] = row.split('|').map(value => value.trim());
          return `<div class="cologne-route"><strong>${escapeHtml(label)}</strong><ol>${stops.map(stop => `<li><span>${escapeHtml(stop)}</span></li>`).join('')}</ol></div>`;
        });
        html.push(`<div class="article-info-block">
${indent(routes.join('\n'), 2)}
</div>`);
      }
      index = end + 1;
      continue;
    }

    const articleCards = trimmed.match(/^:::article-(card|cards) ([a-z0-9-]+(?: [a-z0-9-]+)*)$/);
    if (articleCards) {
      const cards = articleCards[2].split(' ').map(slug => {
        const entry = findRelatedItem(slug, context.allItems);
        if (!entry?.published || entry.slug === context.item.slug) {
          throw new Error(`Invalid related article card in ${context.item.slug}: ${slug}`);
        }
        const credit = renderArticlePhotoCredit(getArticleImageSrc(entry, entry.type));
        return `<figure class="reader-inline-card">${renderReaderRelatedCard(entry, 'inline')}${credit ? `<figcaption class="article-image-caption">${credit}</figcaption>` : ''}</figure>`;
      });
      html.push(articleCards[1] === 'cards'
        ? `<div class="article-link-grid">\n${cards.join('\n')}\n</div>`
        : cards.join('\n'));
      index += 1;
      continue;
    }

    if ([':::market-schedule', ':::cologne-market-schedule'].includes(trimmed)) {
      if (!isTableStart(lines, index + 1)) throw new Error(`Missing timetable for ${context.item.slug}`);
      const table = collectTable(lines, index + 1, context, { rowsOnly: true });
      if (lines[table.nextIndex]?.trim() !== ':::') throw new Error(`Unclosed timetable for ${context.item.slug}`);
      html.push(renderMarketSchedule(table, context));
      index = table.nextIndex + 1;
      continue;
    }

    if ([':::market-map', ':::cologne-market-map'].includes(trimmed)) {
      const end = lines.findIndex((entry, position) => position > index && entry.trim() === ':::');
      if (end < 0) throw new Error(`Unclosed market map: ${context.item.slug}`);
      const illustration = markdownToHtml(lines.slice(index + 1, end).join('\n'), context);
      html.push(renderMarketMap(illustration, christmasCities.get(context.item.slug)));
      index = end + 1;
      continue;
    }

    if (trimmed === ':::carnival-map') {
      const guide = carnivalGuide(context.item.slug);
      if (!guide) throw new Error('Missing carnival map for ' + context.item.slug);
      html.push(renderCarnival(guide, {
        escape: escapeAttribute, imageAttributes: renderArticleImageAttributes, photoCredit: renderArticlePhotoCredit
      }));
      index += 1;
      continue;
    }

    if (trimmed === ':::travel-atlas-map') {
      const travelAtlas = getTravelAtlas(context.item.slug);
      if (!travelAtlas) throw new Error('Missing travel atlas: ' + context.item.slug);
      html.push(renderTravelAtlas(travelAtlas, escapeAttribute));
      index += 1;
      continue;
    }

    const atlasBlock = trimmed.match(/^:::christmas-atlas-(map|cards|dates)$/);
    if (atlasBlock) {
      const atlas = getChristmasAtlas(context.item.slug);
      if (!atlas) throw new Error(`Christmas atlas has no data: ${context.item.slug}`);
      const blocks = {
        map: () => renderChristmasAtlasMap(atlas, escapeAttribute),
        cards: () => renderChristmasAtlasCards(atlas, {
          escape: escapeAttribute, imageAttributes: renderArticleImageAttributes, photoCredit: renderArticlePhotoCredit,
          viewToggle: renderViewToggle
        }),
        dates: () => atlas.map === 'germany' ? renderGermanyAtlasSchedule(atlas) : renderChristmasAtlasDates(atlas, escapeAttribute)
      };
      html.push(blocks[atlasBlock[1]]());
      index += 1;
      continue;
    }

    if (trimmed === ':::choices' || trimmed === ':::questions') {
      const end = lines.indexOf(':::', index + 1);
      if (end < 0) throw new Error('Unclosed guide: ' + context.item.slug);
      const faq = trimmed === ':::questions';
      const cards = lines.slice(index + 1,end).filter(Boolean).map(line => {
        const [label, title, note] = line.split('~').map(s => escapeHtml(s.trim()));
        if (!label || !title || !note) throw new Error('Invalid guide row ' + line);
        return faq ? `<details><summary>${label}</summary><p><strong>${title}</strong></p><p>${note}</p></details>`
          : `<div><span>${label}</span><strong>${title}</strong><p>${note}</p></div>`;
      });
      html.push(`<div class="reader-guide ${faq ? 'reader-answers' : 'reader-choices'}">${cards.join('')}</div>`);
      index = end + 1;
      continue;
    }
    if (trimmed === ':::article-info') {
      const end = lines.findIndex((entry, position) => position > index && entry.trim() === ':::');
      if (end < 0) throw new Error(`Unclosed article-info block: ${context.item.slug}`);
      const content = markdownToHtml(lines.slice(index + 1, end).join('\n'), context);
      html.push(`<div class="article-info-block">\n${indent(content, 2)}\n</div>`);
      index = end + 1;
      continue;
    }

    if (isBirdGridStart(lines, index) || isBreadGridStart(lines, index)) {
      const renderer = isBreadGridStart(lines, index) ? renderBreadGrid : renderBirdGrid;
      const grid = collectProfileGrid(lines, index, context, renderer);
      html.push(grid.html);
      index = grid.nextIndex;
      continue;
    }

    if (isTableStart(lines, index)) {
      const table = collectTable(lines, index, context);
      html.push(table.html);
      index = table.nextIndex;
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quoteLines = [];
      while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ''));
        index += 1;
      }
      const quote = quoteLines
        .filter((entry) => !/^\[![A-Z]+\]/.test(entry))
        .map((entry) => `<span class="article-quote-line">${renderInline(entry, context)}</span>`)
        .join('\n');
      const mail = isGermanMailTemplate(quoteLines);
      html.push(`<blockquote${mail ? ' class="learn-mail-template" data-learn-mail lang="de"' : ''}><p${mail ? ` data-learn-de${germanSpokenAttributes(quoteLines.filter(entry => !/^\[![A-Z]+\]/.test(entry)).join(' '), context)}` : ''}>\n${indent(quote, 2)}\n</p></blockquote>`);
      continue;
    }

    if (trimmed === ':::photo-gallery') {
      const end = lines.findIndex((entry, position) => position > index && entry.trim() === ':::');
      const photos = lines.slice(index + 1, end).filter(line => line.trim()).map(line => parseInlineArticleImage(line.trim()));
      if (end < 0 || photos.length < 2 || photos.some(photo => !photo)) {
        throw new Error(`Invalid photo gallery in ${context.item.slug}`);
      }
      html.push(`<div class="article-editorial-photo-gallery article-link-grid">${photos.map(photo => renderInlineArticleFigure(photo, context, true)).join('\n')}</div>`);
      index = end + 1;
      continue;
    }

    const image = parseInlineArticleImage(trimmed);
    if (image) {
      index += 1;
      const photos = [image];
      if (isEditorialPhotoCaption(image[3])) {
        while (index < lines.length) {
          let next = index;
          while (next < lines.length && !lines[next].trim()) next += 1;
          const following = parseInlineArticleImage(lines[next]?.trim() || '');
          if (!following || !isEditorialPhotoCaption(following[3])) break;
          photos.push(following);
          index = next + 1;
        }
      }
      if (photos.length > 1) {
        html.push(`<div class="article-editorial-photo-gallery">${photos.map(photo => renderInlineArticleFigure(photo, context, true)).join('\n')}</div>`);
      } else {
        html.push(renderInlineArticleFigure(image, context));
      }
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const list = collectList(lines, index, false, context);
      html.push(list.html);
      index = list.nextIndex;
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const list = collectList(lines, index, true, context);
      html.push(list.html);
      index = list.nextIndex;
      continue;
    }

    const paragraph = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines, index)) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    html.push(`<p>${renderInline(paragraph.join(' '), context, true)}</p>`);
  }

  return html.join('\n');
}

const INLINE_IMAGE_VARIANTS = Object.freeze({
  '/assets/images/events/n050-gas-meter-2009.png': { width: 330, height: 247 },
  '/assets/images/events/n050-heat-cost-allocator-2004.jpg': { width: 500, height: 667 },
  '/assets/images/living/dm-action-year-end-cleaning-dish-soap.webp': { width: 746, height: 497 },
  '/assets/images/learn-german/hospital-appointment-prep.webp': {
    small: '/assets/images/learn-german/hospital-appointment-prep-480.webp', width: 820, height: 461
  },
  '/assets/images/learn-german/job-application-prep.webp': {
    small: '/assets/images/learn-german/job-application-prep-480.webp', width: 820, height: 461
  },
  '/assets/images/learn-german/parenting-contact-prep.webp': {
    small: '/assets/images/learn-german/parenting-contact-prep-480.webp', width: 820, height: 461
  },
  '/assets/images/living/anmeldung-preparation.webp': {
    small: '/assets/images/living/anmeldung-preparation-480.webp', width: 820, height: 461
  },
  '/assets/images/living/first-month-checklist.webp': {
    small: '/assets/images/living/first-month-checklist-480.webp', width: 820, height: 461
  },
  '/assets/images/living/health-insurance-path.webp': {
    small: '/assets/images/living/health-insurance-path-480.webp', width: 820, height: 461
  }
});

function parseInlineArticleImage(line) {
  return line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
}

function isEditorialPhotoCaption(title) {
  return Boolean(title && title.endsWith('（撮影：J-Connect編集部）'));
}

function renderInlineArticleFigure([, alt, src, title], context, gallery = false, { more = 0, overflow = false } = {}) {
  const normalizedSrc = normalizeHref(src, context);
  const photoCredit = renderArticlePhotoCredit(normalizedSrc);
  const editorial = isEditorialPhotoCaption(title) && !photoCredit;
  const caption = editorial ? title.replace(/（撮影：J-Connect編集部）$/, '').trim() : title;
  const editorialCredit = editorial ? '<strong class="article-editorial-photo-credit">J-Connect編集部撮影</strong>' : '';
  const renderedImage = renderInlineArticleImage(normalizedSrc, stripInlineMarkdown(alt).trim(), gallery);
  const isLocalImage = normalizedSrc.startsWith('/assets/images/') || normalizedSrc.startsWith('/assets/img/');
  const zoomLink = isLocalImage && ['.svg', '.webp', '.png', '.jpg', '.jpeg'].some((ext) => normalizedSrc.toLowerCase().endsWith(ext))
    ? `<a class="article-inline-image-zoom" href="${escapeAttribute(normalizedSrc)}" target="_blank" rel="noopener noreferrer" aria-label="画像を原寸で表示（新しいタブ）" title="画像を原寸で開く">${renderedImage}${more ? `<span class="cologne-gallery-count" data-gallery-more="${more}" aria-hidden="true">+${more}</span>` : ''}</a>`
    : renderedImage;
  return `<figure class="article-inline-figure${editorial ? ' article-editorial-photo' : ''}"${overflow ? ' data-gallery-overflow' : ''}>
  ${zoomLink}
${caption || photoCredit || editorialCredit ? `  <figcaption>${caption ? escapeHtml(caption) : ''}${editorialCredit}${photoCredit}</figcaption>` : ''}
</figure>`;
}

function renderInlineArticleImage(src, alt, gallery = false) {
  const variant = INLINE_IMAGE_VARIANTS[src];
  const safeSrc = escapeAttribute(src);
  const safeAlt = escapeAttribute(alt);
  if (variant) {
    return `<picture>
${variant.small ? `    <source media="(max-width: 600px)" srcset="${escapeAttribute(variant.small)}">\n` : ''}    <img src="${safeSrc}" alt="${safeAlt}" width="${variant.width}" height="${variant.height}" loading="lazy" decoding="async">
  </picture>`;
  }

  const localSvg = resolveLocalInlineSvgVariant(src);
  if (localSvg) {
    return `<picture>
    <source media="(max-width: 600px)" srcset="${escapeAttribute(localSvg.mobileSrc)}">
    <img src="${safeSrc}" alt="${safeAlt}" width="${localSvg.width}" height="${localSvg.height}" loading="lazy" decoding="async">
  </picture>`;
  }

  const standaloneSvg = resolveLocalInlineSvgDimensions(src);
  if (standaloneSvg) {
    return `<img src="${safeSrc}" alt="${safeAlt}" width="${standaloneSvg.width}" height="${standaloneSvg.height}" loading="lazy" decoding="async">`;
  }

  const localVariant = resolveLocalInlineWebpVariant(src);
  if (!localVariant) {
    return `<img src="${safeSrc}" alt="${safeAlt}" loading="lazy" decoding="async">`;
  }

  const candidates = [...localVariant.variants, { src, width: localVariant.width }]
    .sort((left, right) => left.width - right.width);
  const small = candidates.find((candidate) => candidate.width === 480);
  const medium = candidates.find((candidate) => candidate.width === 768);
  const srcset = candidates
    .map((candidate) => `${escapeAttribute(candidate.src)} ${candidate.width}w`)
    .join(', ');
  const sizes = gallery === 'thumbnail'
    ? '(max-width: 880px) 25vw, 210px'
    : gallery
      ? '(max-width: 600px) calc(100vw - 32px), min(400px, 45vw)'
      : '(max-width: 600px) calc(100vw - 32px), (max-width: 960px) calc(100vw - 48px), min(820px, 100vw - 64px)';

  return `<picture>
${!gallery && small ? `    <source media="(max-width: 600px)" srcset="${escapeAttribute(small.src)}">\n` : ''}${!gallery && medium ? `    <source media="(max-width: 960px)" srcset="${escapeAttribute(medium.src)}">\n` : ''}    <img src="${safeSrc}" alt="${safeAlt}" width="${localVariant.width}" height="${localVariant.height}" srcset="${srcset}" sizes="${escapeAttribute(sizes)}" loading="lazy" decoding="async">
  </picture>`;
}

function resolveLocalInlineSvgVariant(src) {
  const value = String(src || '').trim();
  if (!/^\/assets\/images\/[a-z0-9._/-]+\.svg$/i.test(value) || /-mobile\.svg$/i.test(value)) return null;

  const relative = normalizeRepoPath(value);
  const masterPath = path.resolve(root, relative);
  const mobileSrc = value.replace(/\.svg$/i, '-mobile.svg');
  const mobilePath = path.resolve(root, normalizeRepoPath(mobileSrc));
  const repositoryRoot = fs.realpathSync(root);
  const repositoryPrefix = `${repositoryRoot}${path.sep}`;

  try {
    for (const candidate of [masterPath, mobilePath]) {
      if (!candidate.startsWith(`${root}${path.sep}`) || !fs.existsSync(candidate)) return null;
      const realPath = fs.realpathSync(candidate);
      if (!realPath.startsWith(repositoryPrefix) || !fs.statSync(realPath).isFile()) return null;
    }

    const dimensions = readLocalSvgDimensions(masterPath);
    const mobileDimensions = readLocalSvgDimensions(mobilePath);
    if (!dimensions || !mobileDimensions) return null;
    return { ...dimensions, mobileSrc };
  } catch {
    return null;
  }
}

function readLocalSvgDimensions(filePath) {
  const source = fs.readFileSync(filePath, 'utf8');
  const svg = source.match(/<svg\b[^>]*>/i)?.[0];
  if (!svg) return null;
  const width = Number(svg.match(/\bwidth=["'](\d+(?:\.\d+)?)["']/i)?.[1]);
  const height = Number(svg.match(/\bheight=["'](\d+(?:\.\d+)?)["']/i)?.[1]);
  const viewBox = svg.match(/\bviewBox=["']\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (!width || !height || !viewBox || Number(viewBox[3]) <= 0 || Number(viewBox[4]) <= 0) return null;
  return { width, height };
}

function resolveLocalInlineSvgDimensions(src) {
  const value = String(src || '').trim();
  if (!/^\/assets\/images\/[a-z0-9._/-]+\.svg$/i.test(value)) return null;

  const candidate = path.resolve(root, normalizeRepoPath(value));
  const repositoryRoot = fs.realpathSync(root);
  const repositoryPrefix = `${repositoryRoot}${path.sep}`;
  try {
    if (!candidate.startsWith(`${root}${path.sep}`) || !fs.existsSync(candidate)) return null;
    const realPath = fs.realpathSync(candidate);
    if (!realPath.startsWith(repositoryPrefix) || !fs.statSync(realPath).isFile()) return null;
    return readLocalSvgDimensions(realPath);
  } catch {
    return null;
  }
}

function resolveLocalInlineWebpVariant(src) {
  const value = String(src || '').trim();
  if (!/^\/assets\/(?:img|images)\/[a-z0-9._/-]+\.webp$/i.test(value)) return null;

  const relative = normalizeRepoPath(value);
  const masterPath = path.resolve(root, relative);
  const repositoryRoot = fs.realpathSync(root);
  const repositoryPrefix = `${repositoryRoot}${path.sep}`;
  const resolveRepositoryFile = (candidatePath) => {
    if (!candidatePath.startsWith(`${root}${path.sep}`) || !fs.existsSync(candidatePath)) return null;
    const realPath = fs.realpathSync(candidatePath);
    if (!realPath.startsWith(repositoryPrefix) || !fs.statSync(realPath).isFile()) return null;
    return realPath;
  };

  try {
    const masterRealPath = resolveRepositoryFile(masterPath);
    if (!masterRealPath) return null;
    const dimensions = readWebpDimensions(fs.readFileSync(masterRealPath));
    if (!dimensions?.width || !dimensions?.height) return null;

    const variants = [480, 768]
      .map((width) => {
        const variantSrc = value.replace(/\.webp$/i, `-${width}w.webp`);
        const variantPath = path.resolve(root, normalizeRepoPath(variantSrc));
        const variantRealPath = resolveRepositoryFile(variantPath);
        if (!variantRealPath) return null;
        const variantDimensions = readWebpDimensions(fs.readFileSync(variantRealPath));
        if (!variantDimensions?.width || !variantDimensions?.height) return null;
        return { src: variantSrc, width: variantDimensions.width, height: variantDimensions.height };
      })
      .filter(Boolean);

    return { ...dimensions, variants };
  } catch {
    return null;
  }
}

function collectList(lines, start, ordered, context) {
  const pattern = ordered ? /^\s*\d+\.\s+(.+)$/ : /^\s*[-*]\s+(.+)$/;
  const tag = ordered ? 'ol' : 'ul';
  const rawItems = [];
  let index = start;

  while (index < lines.length) {
    const match = lines[index].match(pattern);
    if (!match) break;
    rawItems.push(match[1]);
    index += 1;
  }

  const checklistItems = ordered
    ? []
    : rawItems.map((item) => item.match(/^\[( |x|X)\]\s+(.+)$/));

  if (checklistItems.length && checklistItems.every(Boolean)) {
    const items = checklistItems.map((match) => {
      const checked = match[1].toLowerCase() === 'x';
      const className = checked ? 'article-checklist-item is-checked' : 'article-checklist-item';
      const checkedAttribute = checked ? ' checked' : '';
      return `<li class="${className}"><label><input type="checkbox" class="article-check-input"${checkedAttribute}><span>${renderInline(match[2], context)}</span></label></li>`;
    });

    return {
      html: `<ul class="article-checklist">\n${indent(items.join('\n'), 2)}\n</ul>`,
      nextIndex: index
    };
  }

  const items = rawItems.map((item) => `<li>${renderInline(item, context, true)}</li>`);

  return {
    html: `<${tag}>\n${indent(items.join('\n'), 2)}\n</${tag}>`,
    nextIndex: index
  };
}

function isTableStart(lines, index) {
  if (!lines[index] || !lines[index + 1]) return false;
  return lines[index].includes('|') && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1]);
}

function collectTable(lines, start, context, { rowsOnly = false } = {}) {
  const header = splitTableRow(lines[start]);
  let index = start + 2;
  const rows = [];

  while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
    rows.push(splitTableRow(lines[index]));
    index += 1;
  }

  if (rowsOnly) return { header, rows, nextIndex: index };

  if (header.join('|') === '料理写真|看板の名前|料理・飲み物|見かける場所・時期|特徴'
    && rows.length && rows.every(row => row.length === 5 && parseInlineArticleImage(row[0]))) {
    return { html: renderFoodPhotoGrid(rows, context), nextIndex: index };
  }

  if (header.join('|') === '話す人|ドイツ語|日本語' && rows.every(row => row.length === 3 && row.every(Boolean))) {
    return { html: renderLearnDialogue(rows, context), nextIndex: index };
  }

  if (header.join('|') === 'イラスト|ドイツ語名|日本語名|ひとこと'
    && rows.length && rows.every(row => row.length === 4 && parseInlineArticleImage(row[0]))) {
    const html = christmasCities.has(context.item.slug)
      ? renderMarketFoodGrid(rows, context)
      : renderIllustratedFoodTable(header, rows, context);
    return { html, nextIndex: index };
  }

  const cologne = context.item.slug === COLOGNE_MARKET_GUIDE;
  if (christmasCities.has(context.item.slug) && header.join('|') === 'イメージ|品名|紹介|公式案内'
    && rows.length && rows.every(row => row.length === 4 && parseInlineArticleImage(row[0]))) {
    return { html: renderMarketFoodGrid(rows, context, { local: true }), nextIndex: index };
  }

  const cityComparison = christmasCities.has(context.item.slug) && header[0] === '会場' && header[1] === '見どころ' && header.includes('地図');
  const cologneMapTable = (cologne || cityComparison) && header.includes('地図');
  const cologneVenueTable = cologneMapTable && header[1] === '見どころ';
  context.tableIndex = Number(context.tableIndex || 0) + 1;
  const tableId = `${context.item.slug}-table-${context.tableIndex}`;
  const hintId = `${tableId}-scroll-hint`;
  // Explicit roles keep table semantics for screen readers when mobile CSS stacks rows as cards.
  const head = `<thead role="rowgroup"><tr role="row">${header.map((cell) => `<th role="columnheader" scope="col"${cologneMapTable && cell === '地図' ? ' class="cologne-table-map-cell"' : ''}>${renderInline(cell, context)}</th>`).join('')}</tr></thead>`;
  const headerLabels = header.map((cell) => renderInline(cell, context).replace(/<[^>]+>/g, '').trim());
  const learningColumns = new Set([
    '使う文', '自分が言う文', '店員の質問', '返答例', '元の文', '置き換え', '文型', '例',
    'Sieで話す場合', 'duで話す場合', '返し方', '相手の言い方', '宛名', '結び', '資料を依頼する場合',
    '改善例', '受付の質問', '店員の表現', '答え方', '表示・質問'
  ]);
  const germanColumns = headerLabels.map(label => label === 'ドイツ語'
    || (context.type === 'learn-german' && learningColumns.has(label)));
  const translationColumn = headerLabels.findIndex(label => ['日本語', '意味', '日本語の感覚'].includes(label));
  const phraseTable = germanColumns.some(Boolean);
  const bodyRows = rows.map((row, rowIndex) => `<tr role="row">${row.map((cell, cellIndex) => {
    const german = germanColumns[cellIndex] && /[a-zäöüß]/iu.test(cell) && !/[ぁ-ゟ゠-ヿ一-鿿]/u.test(cell.replace(/\[[^\]]+\]/g, ''));
    const translation = phraseTable && cellIndex === translationColumn;
    const label = escapeAttribute(headerLabels[cellIndex] || '');
    const venueLabelId = `cologne-map-${context.tableIndex}-${rowIndex + 1}`;
    if (cologneMapTable && headerLabels[cellIndex] === '地図') {
      const { mapHref } = splitArticleMapLink(cell);
      if (!mapHref) throw new Error(`Missing Cologne market map link for ${row[0]}`);
      return `<td role="cell" class="cologne-table-map-cell"${cologneVenueTable ? ` data-label="${label}"` : ''}>${renderArticleMapLink(mapHref, venueLabelId)}</td>`;
    }
    if (cologneVenueTable && cellIndex >= 2 && /^[1-3]\/3$/.test(cell)) {
      return `<td role="cell" data-label="${label}">${renderCologneRating(Number(cell[0]))}</td>`;
    }
    const rowLabel = cologneMapTable && cellIndex === 0 ? ` id="${venueLabelId}"` : '';
    const content = german ? `<span class="learn-de-text" lang="de" data-learn-de${germanSpokenAttributes(cell, context)}>${renderInline(cell, context)}</span>` : renderInline(cell, context);
    return `<td role="cell" data-label="${label}"${rowLabel}${german ? ' class="learn-de-cell"' : translation ? ' class="learn-translation-cell"' : ''}>${content}</td>`;
  }).join('')}</tr>`).join('\n');

  if (context.type === 'learn-german' && headerLabels.includes('ドイツ語') && translationColumn >= 0) {
    return {
      html: `<div class="jc-table-region learn-phrase-region">\n  <div class="jc-table-wrap" role="region" aria-label="ドイツ語フレーズ表">\n    <table class="jc-info-table learn-phrase-table" role="table">\n      ${head}\n      <tbody role="rowgroup">\n${indent(bodyRows, 8)}\n      </tbody>\n    </table>\n  </div>\n</div>`,
      nextIndex: index
    };
  }

  return {
    html: `<div class="jc-table-region">\n  <p class="jc-table-scroll-hint" id="${escapeAttribute(hintId)}">この表は横にスクロールできます。表にフォーカスした後、左右の矢印キーでも内容を確認できます。</p>\n  <div class="jc-table-wrap" role="region" aria-label="記事内の情報表（横スクロール可能）" aria-describedby="${escapeAttribute(hintId)}" tabindex="0">\n    <table class="jc-info-table${cologneMapTable ? ' cologne-mapped-table' : ''}${cologneVenueTable ? ' cologne-venue-table' : ''}" role="table">\n      ${head}\n      <tbody role="rowgroup">\n${indent(bodyRows, 8)}\n      </tbody>\n    </table>\n  </div>\n</div>${cologneVenueTable ? renderCologneRatingLegend() : ''}`,
    rows,
    nextIndex: index
  };
}

function renderFoodPhotoGrid(rows, context) {
  const cards = rows.map(([photo, name, localName, availability, description]) => {
    const [, alt, rawSrc, title = ''] = parseInlineArticleImage(photo);
    const src = normalizeHref(rawSrc, context);
    const credit = renderArticlePhotoCredit(src, { compact: true });
    const editorial = isEditorialPhotoCaption(title) && !credit;
    const caption = editorial ? title.replace(/（撮影：J-Connect編集部）$/, '').trim() : title;
    const attribution = editorial ? '<strong class="article-editorial-photo-credit">J-Connect編集部撮影</strong>' : credit;
    const dimensions = resolveLocalInlineWebpVariant(src);
    if (!dimensions) throw new Error(`Missing food guide WebP or dimensions: ${src}`);
    const { width, height } = dimensions;
    const image = `<img src="${escapeAttribute(src)}" alt="${escapeAttribute(stripInlineMarkdown(alt))}" width="${width}" height="${height}" loading="lazy" decoding="async">`;
    const figcaption = caption || attribution ? `<figcaption>${escapeHtml(caption)}${attribution}</figcaption>` : '';
    return [
      '<article class="article-food-card">',
      `<h3 lang="de">${renderInline(name, context)}</h3>`,
      `<p>${renderInline(localName, context)}</p>`,
      `<figure class="article-inline-figure">${image}${figcaption}</figure>`,
      `<p class="article-food-availability">${renderInline(availability, context)}</p>`,
      `<p>${renderInline(description, context)}</p>`,
      '</article>',
    ].join('');
  });
  return `<div class="bird-profile-grid article-food-grid">\n${indent(cards.join('\n'), 2)}\n</div>`;
}

function renderIllustratedFoodTable(header, rows, context) {
  const cellClasses = ['media', 'name', 'local-name', 'description'];
  const caption = COMPACT_CHRISTMAS_GUIDES.has(context.item.slug)
    ? '\n      <caption class="article-illustrated-table-note">料理イラスト：AI生成。</caption>' : '';
  const head = `<thead role="rowgroup"><tr role="row">${header.map(label => `<th role="columnheader" scope="col">${renderInline(label, context)}</th>`).join('')}</tr></thead>`;
  const body = rows.map(row => `<tr role="row">${row.map((cell, index) => {
    const content = index === 0
      ? renderInlineArticleFigure(parseInlineArticleImage(cell), context, true)
      : index === 1 ? `<span lang="de">${renderInline(cell, context)}</span>` : renderInline(cell, context);
    return `<td role="cell" class="article-illustrated-table-${cellClasses[index]}" data-label="${escapeAttribute(header[index])}">${content}</td>`;
  }).join('')}</tr>`).join('\n');
  return `<div class="jc-table-region">\n  <div class="jc-table-wrap article-illustrated-table-wrap">\n    <table class="jc-info-table article-illustrated-table" role="table">${caption}\n      ${head}\n      <tbody role="rowgroup">\n${indent(body, 8)}\n      </tbody>\n    </table>\n  </div>\n</div>`;
}

function isGermanMailTemplate(lines) {
  const germanLines = lines.filter(Boolean);
  return /^(Sehr geehrte|Guten (Tag|Morgen|Abend)|Hallo|Vielen Dank für Ihre Nachricht)/u.test(germanLines[0] || '')
    && germanLines.some(line => /(?:Grüße|Grüßen)\s*$/u.test(line));
}

function learnDialogueAvatar(role, own, context) {
  const label = own ? 'person' : /Arzt|Ärzt|医師|看護|薬剤|薬局|小児科|診療所|医療|病院/u.test(role)
    || (/受付/u.test(role) && context.item.slug === 'hospital-phrases') ? 'medical'
    : /保育|先生|学校|教員/u.test(role) ? 'education'
    : /店員|レジ|販売|客室/u.test(role) ? 'shop'
    : /銀行|保険|職員|同僚|担当/u.test(role) ? 'office' : 'service';
  const paths = {
    person: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
    medical: '<circle cx="12" cy="7" r="3"/><path d="M5 20v-1a7 7 0 0 1 12-5"/><path d="M18 14v6m-3-3h6"/>',
    service: '<path d="M5 13v-2a7 7 0 0 1 14 0v2M5 13h2v5H5a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2Zm14 0h-2v5h2a2 2 0 0 0 2-2v-1a2 2 0 0 0-2-2ZM17 18c0 2-2 2-5 2"/>',
    education: '<path d="m3 9 9-5 9 5-9 5-9-5Zm4 3v5c3 2 7 2 10 0v-5M21 9v7"/>',
    shop: '<path d="M4 10h16l-2-5H6l-2 5Zm1 0v10h14V10M8 20v-6h5v6M4 10c0 4 4 4 4 0 0 4 4 4 4 0 0 4 4 4 4 0 0 4 4 4 4 0"/>',
    office: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16M10 12v2h4v-2"/>'
  };
  return `<span class="learn-dialogue-avatar" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[label]}</svg></span>`;
}

function germanSpokenAttributes(value, context) {
  const template = stripInlineMarkdown(value);
  // A range needs a different end time. Use device speech for this synthetic example.
  const sample = template.replace(/(\bvon\s+\[Uhrzeit\](?:\s+Uhr)?\s+bis\s+)\[Uhrzeit\](?:\s+Uhr\b)?/gu,
    (_, prefix) => prefix + '14 Uhr');
  const example = spokenGermanExample(sample, context.item.slug);
  if (!example) return '';
  const deviceSpeech = sample !== template ? ' data-learn-device-speech' : '';
  return ` data-learn-spoken="${escapeAttribute(example)}"${deviceSpeech}`;
}

const OWN_DIALOGUE_ROLES = /^(自分|私|あなた|保護者|患者|親|客|利用者|申請者)$/u;

function roleplayScene(context, otherRole) {
  const slug = context.item.slug;
  const heading = context.headingText || '';
  const medicalReception = otherRole === '診療所' || (otherRole === '受付' && ['hospital-phrases', 'parenting-phrases'].includes(slug));
  if (otherRole === '医師') return { other: 'hospital-roleplay-doctor', own: 'hospital-roleplay-patient-male', phone: false };
  if (medicalReception) return { other: 'hospital-roleplay-receptionist', own: 'hospital-roleplay-caller-male', phone: true };
  const phone = /電話|オンラインバンキング/u.test(heading) || ['appointment-phrase', 'telephone-phrases', 'health-insurance-phrases', 'landlord-housing-email-phrases', 'utilities-internet-contract-phrases'].includes(slug);
  if (phone) return { other: 'roleplay-phone-support', own: 'hospital-roleplay-caller-male', phone: true };
  if (otherRole === '窓口職員') return { other: 'roleplay-public-clerk', own: 'roleplay-visitor-male', phone: false };
  if (otherRole === '店員') return { other: slug === 'cafe-restaurant-phrases' ? 'roleplay-cafe-server' : 'roleplay-shop-clerk', own: 'roleplay-customer-male', phone: false };
  if (/保育|園の担当|学校職員/u.test(otherRole)) return { other: 'roleplay-school-staff', own: 'roleplay-visitor-male', phone: false };
  if (otherRole === '薬剤師') return { other: 'roleplay-pharmacist', own: 'roleplay-visitor-male', phone: false };
  if (otherRole === '駅員') return { other: 'roleplay-rail-staff', own: 'roleplay-traveler-male', phone: false };
  if (/ホテル受付|観光案内所/u.test(otherRole)) return { other: 'roleplay-hotel-staff', own: 'roleplay-traveler-male', phone: false };
  return { other: 'roleplay-office-advisor', own: otherRole === '同僚' ? 'roleplay-colleague-male' : 'roleplay-visitor-male', phone: false };
}

function conversationThumbnail(image) {
  const small = ['-480w.webp', '-480.webp'].map(suffix => image.replace(/\.webp$/, suffix)).find(file => file !== image && fs.existsSync(path.join(root, file)));
  const medium = image.replace(/\.webp$/, '-768w.webp');
  return {
    image: small || image,
    imageSrcset: small && medium !== image && fs.existsSync(path.join(root, medium)) ? `${small} 480w, ${medium} 768w` : ''
  };
}

function learnDialogueExample(german, japanese, slug) {
  const template = stripInlineMarkdown(german);
  const spoken = spokenGermanExample(template, slug);
  return { template, spoken, translation: spoken ? dialogueJapaneseExample(japanese, spoken) : japanese };
}

function renderLearnDialogue(rows, context) {
  const ownRoles = [...new Set(rows.filter(([role]) => OWN_DIALOGUE_ROLES.test(role)).map(([role]) => role))];
  const otherRoles = [...new Set(rows.filter(([role]) => !OWN_DIALOGUE_ROLES.test(role)).map(([role]) => role))];
  const photoRoleplay = ownRoles.length === 1 && otherRoles.length === 1;
  const scene = photoRoleplay ? roleplayScene(context, otherRoles[0]) : null;
  const index = context.dialogueIndex++;
  const heading = context.headingText || context.item.title;
  const anchor = context.headingId || '';
  const baseId = `${context.item.slug}--${anchor || 'dialogue'}`;
  const id = context.conversations?.some(entry => entry.id === baseId) ? `${baseId}--${index + 1}` : baseId;
  const title = heading.replace(/^会話例\s*\d*\s*[：:]\s*/u, '');
  const sourceLink = `${context.item.url}${anchor ? `#${encodeURIComponent(anchor)}` : ''}`;
  const variants = conversationVariants[id];
  const originalRows = rows;
  const originalCount = rows.length;
  if (variants) {
    const allowedRoles = new Set([...ownRoles, ...otherRoles]);
    const validRow = row => row.length === 3 && allowedRoles.has(row[0]) && row.every(value => typeof value === 'string' && value.trim());
    const lengths = [originalCount + variants.extension.length, ...variants.alternatives.map(set => set.turns.length)];
    if (!photoRoleplay || variants.alternatives.length !== 2 || !Number.isInteger(variants.insertAt) || variants.insertAt < 0 || variants.insertAt > originalCount ||
        !lengths.every(length => length >= Math.ceil(originalCount * 1.5) && length <= originalCount * 2) ||
        ![...variants.extension, ...variants.alternatives.flatMap(set => set.turns)].every(validRow) ||
        !variants.alternatives.every(set => typeof set.title === 'string' && set.title.trim()) ||
        !fs.existsSync(path.join(root, variants.thumbnail))) throw new Error(`Invalid conversation variants: ${id}`);
    rows = [...rows.slice(0, variants.insertAt), ...variants.extension, ...rows.slice(variants.insertAt)];
  }
  if (context.conversations && context.item.search_visible && context.item.sitemap_visible) {
    const basePhrases = originalRows.flatMap(([, german, japanese]) => {
      const { template, spoken, translation } = learnDialogueExample(german, japanese, context.item.slug);
      return [...new Set([template, spoken, stripInlineMarkdown(translation)].filter(Boolean))];
    });
    context.conversations.push({
      id, index, title, sourceTitle: context.item.title, sourceUrl: context.item.url, sourceLink,
      levels: context.item.level, situations: context.item.situation,
      category: context.item.category, scene, ownRoles, otherRoles,
      turns: rows.length, variantCount: variants ? 3 : 1,
      searchText: [...basePhrases, ...(variants?.alternatives.map(set => set.title) || [])].join(' '),
      ...conversationThumbnail(variants?.thumbnail || context.item.image_src)
    });
  }
  const panelId = `learn-conversation-${context.item.slug}-${index}`;
  const variantTitles = ['基本の会話', ...(variants?.alternatives.map(set => set.title) || [])];
  const variantTabs = variants ? `<div class="learn-dialogue-tabs" role="tablist" aria-label="会話パターン">${variantTitles.map((label, number) => `<button type="button" role="tab" id="${panelId}-tab-${number}" aria-controls="${panelId}-panel" aria-selected="${number === 0}" tabindex="${number === 0 ? 0 : -1}" data-learn-variant="${number}"><small>パターン ${number + 1}</small><span>${escapeHtml(label)}</span></button>`).join('')}</div>` : '';
  if (variants) renderedVariantSets[id] = variants.alternatives.map(set => ({ title: set.title, turns: set.turns.map(([role, de, ja]) => ({ role, de, ja, own: OWN_DIALOGUE_ROLES.test(role), voice: OWN_DIALOGUE_ROLES.test(role) ? 'standard' : 'dialogue' })) }));
  const variantData = variants ? ` data-learn-variant-key="${escapeAttribute(id)}"` : '';
  const citation = `<p class="learn-dialogue-source"><span>掲載記事</span> <a href="${escapeAttribute(sourceLink)}">${escapeHtml(context.item.slug === 'christmas-market-phrases' ? 'クリスマスマーケットのドイツ語' : context.item.title)}</a></p>`;
  const messages = rows.map(([role, german, japanese]) => {
    const own = OWN_DIALOGUE_ROLES.test(role);
    const { template, spoken, translation } = learnDialogueExample(german, japanese, context.item.slug);
    const spokenAttributes = spoken ? ` data-learn-spoken="${escapeAttribute(spoken)}" data-learn-template="${escapeAttribute(template)}"` : '';
    return `<li class="learn-dialogue-turn${own ? ' is-own' : ''}">
${photoRoleplay ? '' : `  ${learnDialogueAvatar(role, own, context)}\n`}  <div class="learn-dialogue-message">
    <span class="learn-dialogue-role">${renderInline(role, context)}</span>
    <div class="learn-dialogue-bubble">
      <p class="learn-dialogue-german" lang="de" data-learn-de${photoRoleplay ? ` data-learn-voice="${own ? 'standard' : 'dialogue'}"` : ''}${spokenAttributes}>${spoken ? escapeHtml(spoken) : renderInline(german, context)}</p>
      <p class="learn-dialogue-japanese" data-learn-translation>${renderInline(translation, context)}</p>
    </div>
  </div>
</li>`;
  }).join('\n');
  const turns = `${variants ? `<div role="tabpanel" id="${panelId}-panel" aria-labelledby="${panelId}-tab-0" data-learn-variant-panel>` : ''}<ol class="learn-dialogue-turns" role="list">
${indent(messages, 4)}
  </ol>${variants ? '</div>' : ''}`;
  const label = escapeAttribute(context.headingText || '会話練習');
  if (photoRoleplay) {
    const [otherRole] = otherRoles;
    const [ownRole] = ownRoles;
    const portrait = (side, image, role) => `<figure class="learn-dialogue-character" data-character="${side}">
      <img src="/assets/images/learn-german/${image}.webp" width="336" height="504" loading="lazy" decoding="async" alt="${escapeAttribute(role)}の学習用人物イメージ">
      <figcaption>${escapeHtml(role)}</figcaption>
    </figure>`;
    return `<section class="learn-dialogue learn-dialogue--photo" data-learn-dialogue data-roleplay-mode="${scene.phone ? 'phone' : 'in-person'}" aria-label="${label}"${variantData}>
  ${variantTabs}
  <div class="learn-dialogue-toolbar" data-learn-dialogue-toolbar></div>
  <div class="learn-dialogue-stage">
    <div class="learn-dialogue-cast">
      ${portrait('other', scene.other, otherRole)}
      ${portrait('own', scene.own, ownRole)}
    </div>
    <div class="learn-dialogue-script">
      <div class="learn-dialogue-connection" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${scene.phone ? '<path d="M4 4h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c-9 1-17-7-16-16Z"/>' : '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8m-8 3h5"/>'}</svg></div>
      ${turns}
    </div>
  </div>
  ${citation}
  <p class="learn-roleplay-credit">人物写真：AI生成の学習用イメージ</p>
</section>`;
  }
  return `<section class="learn-dialogue" data-learn-dialogue aria-label="${label}">
  <div class="learn-dialogue-toolbar" data-learn-dialogue-toolbar></div>
  <ol class="learn-dialogue-turns" role="list">
${indent(messages, 4)}
  </ol>
</section>`;
}

function isBirdGridStart(lines, index) {
  return String(lines[index] || '').trim() === ':::bird-grid';
}

function isBreadGridStart(lines, index) {
  return String(lines[index] || '').trim() === ':::bread-grid';
}

function collectProfileGrid(lines, start, context, renderer) {
  const records = [];
  let current = {};
  let index = start + 1;

  while (index < lines.length) {
    const trimmed = lines[index].trim();
    if (trimmed === ':::') {
      if (Object.keys(current).length) records.push(current);
      index += 1;
      break;
    }

    if (trimmed === '---') {
      if (Object.keys(current).length) records.push(current);
      current = {};
      index += 1;
      continue;
    }

    const match = lines[index].match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) {
      current[match[1].toLowerCase()] = match[2].trim();
    }
    index += 1;
  }

  return {
    html: renderer(records, context),
    nextIndex: index
  };
}

function renderBirdGrid(records, context) {
  const cards = records
    .filter((record) => record.de && record.jp)
    .map((record) => renderBirdCard(record, context))
    .join('\n');

  return `<div class="bird-profile-grid">\n${indent(cards, 2)}\n</div>`;
}

function renderBirdCard(record, context) {
  const src = record.image || '';
  const alt = record.alt || `ドイツで見られる${record.jp}の識別用イメージ`;
  const image = src
    ? `<figure class="bird-card-media"><img ${renderArticleImageAttributes(src, alt, 'bird-card-image')}></figure>`
    : '';
  const title = record.jp;

  return `<article class="bird-profile-card">
${image ? indent(image, 2) : ''}
  <div class="bird-card-body">
    <h3>${renderInline(title, context)}</h3>
    ${record.description ? `<p>${renderInline(record.description, context)}</p>` : ''}
    ${record.tip ? `<p><strong>見分けポイント：</strong>${renderInline(record.tip, context)}</p>` : ''}
    ${record.where ? `<p><strong>よく見る場所：</strong>${renderInline(record.where, context)}</p>` : ''}
    ${record.note ? `<p><strong>観察メモ：</strong>${renderInline(record.note, context)}</p>` : ''}
  </div>
</article>`;
}

function renderBreadGrid(records, context) {
  const cards = records.map((record) => {
    const required = ['id', 'number', 'jp', 'de', 'image', 'alt', 'caption', 'look', 'taste', 'pairing', 'note'];
    if (required.some((key) => !record[key]) || !/^[a-z0-9-]+$/.test(record.id)) {
      throw new Error('Bread guide cards require an id, names, image, caption, and all four comparison fields.');
    }
    const credit = renderArticlePhotoCredit(record.image);
    if (!credit) throw new Error(`Bread guide photo has no registered attribution: ${record.image}`);
    const fields = [['look', '見た目の手掛かり'], ['taste', '味と食感'], ['pairing', '合わせるなら'], ['note', '選ぶときに']];
    return `<section class="bread-profile-card" aria-labelledby="bread-${escapeAttribute(record.id)}">
  <div class="bread-card-heading">
    <h3 id="bread-${escapeAttribute(record.id)}"><span class="bread-card-number" aria-hidden="true">${escapeHtml(record.number)}</span>${renderInline(record.jp, context)}</h3>
    <p class="bread-card-name" lang="de">${escapeHtml(record.de)}</p>
  </div>
  <figure class="bread-card-media">
    <img ${renderArticleImageAttributes(record.image, record.alt, 'bread-card-image')}>
    <figcaption>${renderInline(record.caption, context)}${credit}</figcaption>
  </figure>
  <dl class="bread-card-facts">
${fields.map(([key, label]) => `    <div><dt>${label}</dt><dd>${renderInline(record[key], context)}</dd></div>`).join('\n')}
  </dl>
</section>`;
  });
  return `<div class="bread-profile-grid">\n${indent(cards.join('\n'), 2)}\n</div>`;
}

function splitTableRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

function isBlockStart(lines, index) {
  const trimmed = lines[index].trim();
  return /^(#{1,3})\s+/.test(trimmed)
    || /^(-{3,}|\*{3,})$/.test(trimmed)
    || /^>\s?/.test(trimmed)
    || /^\s*[-*]\s+/.test(lines[index])
    || /^\s*\d+\.\s+/.test(lines[index])
    || [':::article-info',':::choices',':::questions'].includes(trimmed)
    || trimmed === ':::photo-gallery'
    || trimmed === ':::carnival-map'
    || trimmed === ':::travel-atlas-map'
    || /^:::(?:article-cards? |market-(?:schedule|map|faq)$)/.test(trimmed)
    || isBirdGridStart(lines, index)
    || isBreadGridStart(lines, index)
    || isTableStart(lines, index);
}

function formatPracticeText(value, tag, practice) {
  const spoken = practice && /^[\p{Script=Latin}\d][\p{Script=Latin}\d ,.:;!?()'’…–-]*$/u.test(value.trim());
  return `<${tag}${spoken ? ' lang="de" data-learn-de data-learn-inline' : ''}>${value}</${tag}>`;
}

function renderInline(value, context, practice = false) {
  practice = practice && context.type === 'learn-german';
  const codeTokens = [];
  const linkTokens = [];
  let text = String(value || '').replace(/`([^`]+)`/g, (_, code) => {
    const token = `\u0000CODE${codeTokens.length}\u0000`;
    codeTokens.push(formatPracticeText(escapeHtml(code), 'code', practice));
    return token;
  });

  text = escapeHtml(text);
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, href) => {
    const normalized = normalizeHref(unescapeInlineHref(href), context);
    if (normalized === '#') return label;
    const token = `\u0000LINK${linkTokens.length}\u0000`;
    linkTokens.push(`<a href="${escapeAttribute(normalized)}">${label}</a>`);
    return token;
  });
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  if (practice) {
    text = text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/gu, (_, phrase) => formatPracticeText(phrase, 'em', true));
  } else {
    text = text.replace(/(^|[\s（(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  }
  text = text.replace(/(^|[\s（(])((?:https?:\/\/)[^\s<>"）)]+[^\s<>"）).,!?])/g, (_, prefix, url) => {
    return `${prefix}<a href="${escapeAttribute(unescapeInlineHref(url))}">${url}</a>`;
  });

  for (const [index, html] of codeTokens.entries()) {
    text = text.replace(`\u0000CODE${index}\u0000`, html);
  }

  for (const [index, html] of linkTokens.entries()) {
    text = text.replace(`\u0000LINK${index}\u0000`, html);
  }

  return text;
}

// renderInline escapes the entire input before extracting links. Recover exactly
// that one layer for href processing; escapeAttribute will encode the raw URL.
function unescapeInlineHref(value) {
  return value.replace(/&(?:amp|lt|gt|quot|#039);/g, (entity) => ({
    '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'"
  })[entity]);
}

function normalizeHref(href, context) {
  const cleanHref = String(href || '').trim();
  if (!cleanHref) return '';
  if (/^(https?:|mailto:|tel:)/i.test(cleanHref)) return cleanHref;
  if (cleanHref.startsWith('/') || cleanHref.startsWith('#')) return cleanHref;

  const [withoutHash, hash = ''] = cleanHref.split('#');
  if (withoutHash.endsWith('.md')) {
    const slug = path.basename(withoutHash, '.md');
    return `/germany/ja/${context.type}/${slug}/${hash ? `#${hash}` : ''}`;
  }

  return cleanHref;
}

function stripInlineMarkdown(value) {
  return String(value || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '');
}

// Only explicit Google Maps search links use the article map icon.
function splitArticleMapLink(value) {
  const markdown = String(value || '');
  const match = markdown.match(/(?:^|\s+)\[Google マップ\]\((https:\/\/www\.google\.com\/maps\/search\/\?[^\s)]+)\)\s*$/u);
  return match
    ? { markdown: markdown.slice(0, match.index), mapHref: match[1] }
    : { markdown, mapHref: '' };
}

function renderArticleMapLink(href, labelId) {
  return `<a class="article-heading-map" href="${escapeAttribute(href)}" target="_blank" rel="noopener noreferrer" aria-label="Google マップで開く" aria-describedby="${escapeAttribute(labelId)}" title="Google マップで開く"><img class="article-map-icon" src="/assets/icons/google-maps-pin.png" width="32" height="32" alt="" aria-hidden="true" decoding="async"></a>`;
}

function renderArticleMetaSpans(type, item) {
  const rows = [];

  if (type === 'events') {
    if (item.content_type !== 'news' && item.content_type !== 'column') {
      if (item.event_date) rows.push(`<span>日程: ${escapeHtml(item.event_date)}</span>`);
      if (item.city) rows.push(`<span>地域: ${escapeHtml(item.city)}</span>`);
      if (item.location) rows.push(`<span>会場: ${escapeHtml(item.location)}</span>`);
    }
  }

  if (type === 'learn-german') {
    rows.push(`<span>種類: ${escapeHtml(formatLearnGermanMeta('content_type', item.content_type))}</span>`);
    if (item.level?.length) rows.push(`<span>レベル: ${escapeHtml(formatLearnGermanMeta('level', item.level))}</span>`);
    if (item.situation?.length) rows.push(`<span>場面: ${escapeHtml(formatLearnGermanMeta('situation', item.situation))}</span>`);
    if (item.goal?.length) rows.push(`<span>目的: ${escapeHtml(formatLearnGermanMeta('goal', item.goal))}</span>`);
    if (item.skill?.length) rows.push(`<span>スキル: ${escapeHtml(formatLearnGermanMeta('skill', item.skill))}</span>`);
    if (item.duration?.length) rows.push(`<span>学習時間: ${escapeHtml(formatLearnGermanMeta('duration', item.duration))}</span>`);
    if (item.content_type === 'resource') {
      if (item.resource_skills?.length) rows.push(`<span>リソーススキル: ${escapeHtml(formatLearnGermanMeta('resource_skills', item.resource_skills))}</span>`);
      if (item.resource_format?.length) rows.push(`<span>形式: ${escapeHtml(formatLearnGermanMeta('resource_format', item.resource_format))}</span>`);
      if (item.resource_price_type?.length) rows.push(`<span>料金: ${escapeHtml(formatLearnGermanMeta('resource_price_type', item.resource_price_type))}</span>`);
    }
  }

  return rows.length ? `\n          ${rows.join('\n          ')}` : '';
}

function renderOpenGraphMeta(type, item, title, canonicalHref) {
  const crawlableImage = getCrawlableLocalImageUrl(item);
  const socialImage = crawlableImage ? null : getSocialImage(getArticleImageSrc(item, type));
  const imageUrl = crawlableImage || absoluteUrl(socialImage.src);
  const tags = [
    ['property', 'og:type', 'article'],
    ['property', 'og:site_name', SITE_NAME],
    ['property', 'og:locale', 'ja_JP'],
    ['property', 'og:title', title],
    ['property', 'og:description', item.summary],
    ['property', 'og:url', canonicalHref],
    ['property', 'og:image', imageUrl],
    ['property', 'og:image:type', socialImage?.type],
    ['property', 'og:image:width', socialImage?.width],
    ['property', 'og:image:height', socialImage?.height],
    ['property', 'og:image:alt', getArticleImageAlt(item)],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', item.summary],
    ['name', 'twitter:image', imageUrl],
    ['name', 'twitter:image:alt', getArticleImageAlt(item)],
    ['property', 'article:section', contentTypes[type].label],
    ['property', 'article:published_time', item.published_at],
    ['property', 'article:modified_time', latestMetadataDate(item.updated_at, item.last_verified, item.published_at)]
  ];

  return tags
    .filter(([, , content]) => content)
    .map(([attr, key, content]) => `<meta ${attr}="${key}" content="${escapeAttribute(content)}">`)
    .concat(item.tags.map((tag) => `<meta property="article:tag" content="${escapeAttribute(tag)}">`))
    .join('\n');
}

function renderJaHreflang(canonicalHref) {
  if (!isCanonicalJaUrl(canonicalHref)) return '';

  // JA is the current primary public version. Do not add unfinished DE/EN
  // placeholders to hreflang until those localized pages are complete.
  return [
    `<link rel="alternate" hreflang="ja" href="${escapeAttribute(canonicalHref)}">`,
    `<link rel="alternate" hreflang="x-default" href="${escapeAttribute(canonicalHref)}">`
  ].join('\n');
}

function renderStructuredData(type, item, title, canonicalHref) {
  const image = getCrawlableLocalImageUrl(item) || absoluteUrl(getArticleImageSrc(item, type));
  const keywords = type === 'learn-german'
    ? uniqueArray([
      ...item.tags,
      item.content_type,
      ...learnGermanMetadataFields.flatMap((field) => toArray(item[field])),
      ...learnGermanResourceFields.flatMap((field) => toArray(item[field]))
    ])
    : item.tags;
  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: item.title,
    description: item.summary,
    inLanguage: 'ja',
    url: canonicalHref,
    image,
    mainEntityOfPage: canonicalHref,
    datePublished: item.published_at || undefined,
    dateModified: latestMetadataDate(item.updated_at, item.last_verified, item.published_at) || undefined,
    articleSection: contentTypes[type].label,
    keywords,
    author: {
      '@type': 'Organization',
      name: SITE_NAME
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${SITE_ORIGIN}/#organization`,
      name: PARENT_BRAND_NAME,
      url: absoluteUrl('/'),
      logo: {
        '@type': 'ImageObject',
        url: absoluteUrl('/assets/images/brand/favicon.png')
      }
    },
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: PARENT_BRAND_NAME,
      url: absoluteUrl('/')
    },
    citation: item.official_sources.map((source) => source.url).filter(Boolean)
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'ホーム',
        item: absoluteUrl('/germany/ja/')
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: articleHubConfig(type, item).label,
        item: absoluteUrl(articleHubConfig(type, item).hubUrl)
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: item.title,
        item: canonicalHref
      }
    ]
  };

  return `<script type="application/ld+json">${escapeJsonForHtml(article)}</script>
<script type="application/ld+json">${escapeJsonForHtml(breadcrumb)}</script>`;
}

// Threads / Facebook link previews do not reliably read WebP. When they cannot use
// og:image they crop another image on the page (the wide header logo) instead, so
// prefer the JPEG sibling made by scripts/generate-og-images.py.
function getSocialImage(src) {
  const value = String(src || '');
  if (value.startsWith('/') && value.endsWith('.webp')) {
    const jpg = value.replace(/\.webp$/, '-og.jpg');
    const fullPath = path.join(root, trimLeadingSlash(jpg));
    if (fs.existsSync(fullPath)) {
      const actual = imageInfo(fs.readFileSync(fullPath));
      if (actual.format === 'JPEG' && actual.width > 0 && actual.height > 0) {
        return { src: jpg, type: 'image/jpeg', width: String(actual.width), height: String(actual.height) };
      }
    }
  }
  return { src: value };
}

function getCrawlableLocalImageUrl(item) {
  if (item.slug !== 'berlin-weekend-trip') return '';
  const src = firstNonEmpty(item.hero_image, item.image_url);
  if (!src || !src.startsWith('/')) return '';
  const rel = trimLeadingSlash(src);
  const fullPath = path.join(root, rel);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return '';
  return absoluteUrl(src);
}

// Articles about procedures that usually arrive as German letters point
// readers to the AI letter helper tool. Keep the slug list short and relevant.
const LETTER_TOOL_CTA_SLUGS = new Set([
  'rundfunkbeitrag-guide',
  'tax-id-steuernummer-steuerklasse',
  'income-tax-return-germany',
  'income-tax-prepayment-germany',
  'church-tax-germany',
  'residence-permit-renewal-germany',
  'permanent-residence-germany',
  'eu-blue-card-germany',
  'health-insurance-guide',
  'kindergeld-application-germany',
  'elterngeld-guide-germany',
  'anmeldung-guide',
  'nebenkostenabrechnung-2025-deadline',
  'rent-apartment-germany',
  'schufa-guide',
  'kita-u3-tagesmutter-guide'
]);

// Life-event articles point to the procedure navi; every other living article
// points to the article-based AI Q&A, so each article shows exactly one AI card.
const NAVI_TOOL_CTA_SLUGS = new Set([
  'germany-first-30-days',
  'pregnancy-birth-germany',
  'birth-procedures-germany',
  'birth-day-germany',
  'birth-registration-foreign-spouse-germany',
  'kindergeld-auszahlungstermine-2027',
  'returning-to-japan-checklist',
  'leaving-japan-before-moving-germany',
  'moving-checklist-germany'
]);

const AI_TOOL_CTAS = {
  letter: {
    label: '手紙AI解説ツールの案内',
    title: '役所や会社から手紙が届いたら',
    desc: '写真を撮るだけで、AIが「何の手紙か・いつまでに何をするか」を日本語で整理します。無料・登録不要。',
    button: '手紙をAIで解説する',
    href: '/germany/ja/tools/letter-explainer/',
    icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'
  },
  navi: {
    label: '手続きナビの案内',
    title: '自分に必要な手続きを、チェックリストに',
    desc: '状況を選ぶだけで、AIが時期ごとの手続きと期限の目安をまとめます。関連記事へのリンク付き。無料・登録不要。',
    button: '手続きナビを使う',
    href: '/germany/ja/tools/navi/',
    icon: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'
  },
  ask: {
    label: 'J-Connect AIへの質問の案内',
    title: 'この記事で分からないことは、AIに質問',
    desc: 'J-Connectの記事をもとに、AIが日本語で答えます。根拠の記事リンク付き。無料・登録不要。',
    button: 'AIに質問する',
    href: '/germany/ja/tools/ask/',
    icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5"/><path d="M12 16h.01"/>'
  }
};

function renderLearnToolLinks(position) {
  const heading = position === 'start' ? 'この記事と一緒に練習' : '次の学習に進む';
  return `<nav class="learn-tool-links" data-learn-tools="${position}" aria-label="${heading}">
  <p class="learn-tool-links__heading">${heading}</p>
  <div class="learn-tool-links__grid">
    <a class="learn-tool-card learn-tool-card--conversation" href="/germany/ja/tools/conversation/">
      <span class="learn-tool-card__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8m-8 3h5"/></svg></span>
      <span class="learn-tool-card__copy"><span class="learn-tool-card__title">AI会話練習</span><span class="learn-tool-card__detail">場面を選んでドイツ語で会話。添削付き</span><span class="learn-tool-card__action">会話を始める <span aria-hidden="true">›</span></span></span>
    </a>
    <a class="learn-tool-card learn-tool-card--vocabulary" href="/germany/ja/learn-german/flashcards/?deck=all-levels-4000">
      <span class="learn-tool-card__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="13" height="16" rx="2"/><path d="M10 8h4m-6 4h7m-7 4h5M21 7v11"/></svg></span>
      <span class="learn-tool-card__copy"><span class="learn-tool-card__title">ドイツ語単語カード</span><span class="learn-tool-card__detail">A1〜C2の語彙・例文を検索して復習</span><span class="learn-tool-card__action">単語を学ぶ <span aria-hidden="true">›</span></span></span>
    </a>
  </div>
</nav>`;
}

function renderLetterToolCta(type, item) {
  if (type !== 'living') return '';
  const kind = LETTER_TOOL_CTA_SLUGS.has(item.slug) ? 'letter' : (NAVI_TOOL_CTA_SLUGS.has(item.slug) ? 'navi' : 'ask');
  const cta = AI_TOOL_CTAS[kind];
  return `<aside class="letter-tool-cta" aria-label="${cta.label}">
  <div class="letter-tool-cta__icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${cta.icon}</svg>
  </div>
  <div class="letter-tool-cta__text">
    <p class="letter-tool-cta__title">${cta.title}</p>
    <p class="letter-tool-cta__desc">${cta.desc}</p>
  </div>
  <a class="letter-tool-cta__button" href="${cta.href}">${cta.button}</a>
</aside>`;
}

// Product guides keep the source list in the reviewed Markdown and
// ask about in-store observations rather than administrative procedures.
const SHOPPING_REPORTS = new Set([
  'nrw-winter-outlet-shopping',
  'germany-year-end-sale-shopping',
  'dm-action-year-end-cleaning',
  'dm-rossmann-winter-essentials',
]);

// Articles written to the 2026-11 standard ask readers for their own records
// (plan chapter 6, "読者の体験を集める"). The contact form is prefilled.
function renderExperienceInvite(type, item) {
  if (type !== 'living' || !item.article_standard) return '';
  const pageUrl = absoluteUrl(item.canonical_url || item.url);
  const href = `/germany/ja/contact/?type=experience&page=${encodeURIComponent(pageUrl)}`;
  if (SHOPPING_REPORTS.has(item.slug)) {
    return `<aside class="article-experience-invite" aria-label="体験談の募集">
  <p class="article-experience-invite__title">お店で気づいたことを教えてください</p>
  <p>どの街で、いつ、どんな商品や表示を見かけましたか。個人が特定されない形で記事に紹介することがあります。お名前とメールアドレスは連絡にだけ使い、掲載しません。</p>
  <p><a class="jc-button" href="${escapeAttribute(href)}">体験を送る</a></p>
</aside>`;
  }
  return `<aside class="article-experience-invite" aria-label="体験談の募集">
  <p class="article-experience-invite__title">この手続きの体験を教えてください</p>
  <p>地域（例：デュッセルドルフ近郊）と時期、何を聞き、何と回答され、何日かかったかだけで十分です。いただいた体験は、個人が分からない形で記事に追加することがあります。お名前とメールアドレスは連絡にだけ使い、掲載しません。</p>
  <p><a class="jc-button" href="${escapeAttribute(href)}">体験を送る</a></p>
</aside>`;
}

function renderDisclaimer(item) {
  if (SHOPPING_REPORTS.has(item.slug)) {
    return `<div class="article-disclaimer">
  価格や在庫、営業時間は店舗や時期によって変わります。購入前に店頭の表示と商品のラベルをご確認ください。
</div>`;
  }
  if (item.disclaimer_type === 'tourism' && item.slug === 'berlin-weekend-trip') {
    return `<div class="article-disclaimer">
  観光スポットの開館時間、チケット、展示、交通機関の運行、ストライキ、工事、イベントによる閉鎖、天候条件は変わることがあります。出発前に公式情報を確認してください。
</div>`;
  }

  if (item.disclaimer_type === 'event') {
    return [COLOGNE_MARKET_GUIDE, CHRISTMAS_FOOD_GUIDE].includes(item.slug) ? '' : `<div class="article-disclaimer">
  ${EVENT_NOTICE}
</div>`;
  }

  if (item.disclaimer_type === 'news_explainer') {
    return `<div class="article-disclaimer">
  本記事は日本語の生活解説です。速報や公式発表の代わりにはなりません。制度、交通、健康、安全に関わる判断は、自治体・交通機関・医療機関などの公式情報を確認してください。
</div>`;
  }

  if (item.disclaimer_type === 'editorial_column') {
    return `<div class="article-disclaimer">
  本記事は一般的なコラムです。感じ方や適切な行動は、本人の状況・健康・人間関係・行政手続きの内容によって異なります。重要な判断では公式窓口や専門家の個別情報も確認してください。
</div>`;
  }

  if (item.disclaimer_type === 'language_learning' || item.disclaimer_type === 'business_language') {
    return `<div class="article-disclaimer">
  本記事はドイツ語学習の補助情報です。実際の会話やメールでは、相手・地域・状況に合わせて表現を調整してください。
</div>`;
  }

  if (item.disclaimer_type === 'medical_language') {
    return `<div class="article-disclaimer">
  本記事はドイツ語表現の学習補助です。医療判断や緊急対応の助言ではありません。症状が強い場合や緊急時は、医療機関・116117・救急番号など公式の案内を確認してください。
</div>`;
  }

  return `<div class="article-disclaimer">
  本記事は一般情報です。行政・税務・医療・保険などの条件は自治体、滞在資格、雇用状況、家族構成、申請時期により異なる場合があります。必ず公式窓口や専門家の最新情報を確認してください。
</div>`;
}
function createHeadingId(value) {
  const text = stripInlineMarkdown(value)
    .trim()
    .normalize('NFKC')
    .toLowerCase();

  const id = text
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

  return id || 'section';
}

function createUniqueHeadingId(value, counts) {
  const base = createHeadingId(value);
  const count = (counts.get(base) || 0) + 1;
  counts.set(base, count);
  return count === 1 ? base : `${base}-${count}`;
}

function extractArticleToc(markdown, title) {
  const source = stripFrontMatter(markdown).replace(/\r\n/g, '\n').trim();
  const counts = new Map();
  const toc = [];

  for (const line of source.split('\n')) {
    const match = line.trim().match(/^(#{1,3})\s+(.+)$/);
    if (!match) continue;
    const text = stripInlineMarkdown(splitArticleMapLink(match[2]).markdown).trim();
    if (!text || (match[1].length === 1 && text === title)) continue;
    const id = createUniqueHeadingId(text, counts);
    if (match[1].length === 2 && text !== '関連記事') toc.push({ id, text });
  }

  return toc;
}

function renderArticleToc(toc = []) {
  if (!toc.length) return '';

  const links = toc.map(renderReaderHeadingLink).join('\n');

  return `<details class="article-mobile-toc">
  <summary>目次（${toc.length}項目）</summary>
  <nav aria-label="モバイル記事内目次">
${indent(links, 4)}
  </nav>
</details>`;
}

function marketSourceGroup(source, verified) {
  const domain = new URL(source.url).hostname.replace(/^www\./, '');
  if (/^(?:rheinbahn|aseag|regio-bahn|vrr|rmv|vvs|vgn|dvb|mvv-muenchen|bvg|hvv|bahn|s-bahn-[a-z-]+)\.de$/.test(domain)
    || /P\+R|Parkhaus|駐車|運行情報|アクセス|Anreise|Verkehr/i.test(source.title)) return 'transport';
  if (verified.sources.some(entry => entry.url === source.url)
    || /会期|営業時間|開催日|会場図|会場一覧|出店一覧|Öffnungszeiten|Lageplan|Market map/i.test(source.title)) return 'markets';
  return 'activities';
}

function renderArticleReferences(item, allItems, marketAppendix) {
  const atlas = getChristmasAtlas(item.slug);
  const christmasFood = item.slug === CHRISTMAS_FOOD_GUIDE;
  const city = christmasCities.get(item.slug);
  if (city || atlas?.map === 'germany' || christmasFood) {
    const verified = city && christmasSchedules[city.city];
    const groups = atlas
      ? [...atlas.regions.map(region => [region.id, region.name[0]]), ['reference', '体験・編集参考']]
      : christmasFood ? [
        ['markets', '会場・出店案内'],
        ['drinks', '飲み物・マグカップ'],
        ['prices', '価格・現地取材']
      ] : city.city === 'cologne' ? [
        ['old-town', '大聖堂前・旧市街'],
        ['markets', 'ほかの会場'],
        ['travel', '遊び・交通']
      ] : [
        ['markets', '日程・会場の公式案内'],
        ['activities', '催し・飲食・体験'],
        ['transport', '交通・アクセス']
      ];
    const sources = [...item.official_sources, ...(verified?.sources || [])];
    const seen = new Set();
    const columns = groups.map(([id, title]) => {
      const links = sources.filter(source => {
        if (!source.url || seen.has(source.url)) return false;
        const group = verified ? marketSourceGroup(source, verified) : source.group;
        if (group !== id) return false;
        seen.add(source.url);
        return true;
      }).map(source => `<li><a href="${escapeAttribute(source.url)}">${escapeHtml(source.title)}</a></li>`);
      return links.length ? `<div class="cologne-source-group"><h3>${title}</h3><ul>${links.join('')}</ul></div>` : '';
    });
    if (sources.some(source => source.url && !seen.has(source.url))) {
      throw new Error(`Each official source must have a group: ${item.slug}`);
    }
    const confirmation = verified ? `<p><span>日程・営業時間の確認日</span> <time datetime="${escapeAttribute(verified.checkedOn)}">${escapeHtml(verified.checkedOn)}</time></p>` : '';
    return `<section class="related-section official-source-section cologne-sources">
  <h2>公式情報・参考ソース</h2>
  <p class="cologne-source-notice">${EVENT_NOTICE}</p>
  ${confirmation ? confirmation + '\n  ' : ''}<div class="cologne-source-grid">${columns.join('')}</div>${marketAppendix ? `\n  <div class="cologne-source-notice">${marketAppendix}</div>` : ''}
</section>`;
  }

  const livingGuideLinks = item.type === 'learn-german'
    ? getRelatedLivingGuideItems(item, allItems).map((relatedItem) => `<li><a href="${escapeAttribute(relatedItem.url)}">${escapeHtml(relatedItem.title)}</a></li>`)
    : [];
  const sourceLinks = [];

  if (item.official_url && !getChristmasAtlas(item.slug) && !(item.markdown?.includes(':::choices') && item.official_sources.some(s => s.url === item.official_url))) {
    sourceLinks.push(`<li><a href="${escapeAttribute(item.official_url)}">公式情報を確認する</a></li>`);
  }
  for (const source of item.official_sources) {
    if (!source.url) continue;
    sourceLinks.push(`<li><a href="${escapeAttribute(source.url)}">${escapeHtml(source.title || '公式情報・参考ソース')}</a></li>`);
  }

  const sections = [];
  const markdownSource = stripFrontMatter(item.markdown || '');
  const markdownHasOfficialSources = (item.slug === 'berlin-weekend-trip' || SHOPPING_REPORTS.has(item.slug)) && /^##\s+公式情報/m.test(markdownSource);
  if (sourceLinks.length && !markdownHasOfficialSources) {
    sections.push(`<section class="related-section official-source-section">
  <h3>公式情報・参考ソース</h3>
  <ul>
${indent(sourceLinks.join('\n'), 4)}
  </ul>
</section>`);
  }

  if (livingGuideLinks.length) {
    sections.push(`<section class="related-section">
  <h3>関連する生活ガイド</h3>
  <ul>
${indent(livingGuideLinks.join('\n'), 4)}
  </ul>
</section>`);
  }

  return sections.join('\n');
}

function renderArticleBackLink(item, config) {
  const markdown = stripFrontMatter(item.markdown || '');
  const hubPattern = new RegExp(`\\[[^\\]]*(?:一覧|トップ)[^\\]]*戻る[^\\]]*\\]\\(${escapeRegExp(config.hubUrl)}\\)`);
  if (hubPattern.test(markdown)) return '';
  return `<p><a class="article-back-link" href="${escapeAttribute(config.hubUrl)}">${escapeHtml(config.backText)}</a></p>`;
}

function getExplicitRelatedItems(item, allItems, references = item.related_articles) {
  return uniqueItems(
    toArray(references)
      .map((reference) => findRelatedItem(reference, allItems))
      .filter(Boolean)
      .filter((relatedItem) => relatedItem.slug !== item.slug)
  );
}

function getRelatedLearnGermanItems(item, allItems) {
  const explicit = getExplicitRelatedItems(item, allItems)
    .filter((relatedItem) => relatedItem.type === 'learn-german');
  const automatic = allItems
    .filter((candidate) => candidate.type === 'learn-german' && candidate.slug !== item.slug && candidate.published && candidate.related_auto_visible !== false)
    .map((candidate) => ({
      item: candidate,
      score: scoreLearnGermanRelationship(item, candidate)
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || compareDateDesc(a.item.published_at, b.item.published_at))
    .map((entry) => entry.item);

  return uniqueItems([...explicit, ...automatic]).slice(0, 6);
}

function getRelatedLivingGuideItems(item, allItems) {
  const references = getLearnGermanLivingGuideRefs(item);
  return getExplicitRelatedItems(item, allItems, references)
    .filter((relatedItem) => relatedItem.type === 'living')
    .slice(0, 6);
}

function getLearnGermanLivingGuideRefs(item) {
  const refs = [...toArray(item.related_living_guides)];
  const meta = new Set(learnGermanMetadataFields.flatMap((field) => toArray(item[field])));
  const relations = [
    {
      match: ['new-arrival', 'administration', 'anmeldung'],
      refs: ['germany-first-30-days', 'anmeldung-guide', 'moving-checklist-germany']
    },
    {
      match: ['bank'],
      refs: ['bank-account-germany', 'schufa-guide', 'tax-id-steuernummer-steuerklasse']
    },
    {
      match: ['insurance', 'healthcare', 'medical'],
      refs: ['health-insurance-guide', 'pregnancy-birth-germany']
    },
    {
      match: ['housing', 'landlord', 'housing-contract'],
      refs: ['rent-apartment-germany', 'schufa-guide', 'moving-checklist-germany', 'rundfunkbeitrag-guide']
    },
    {
      match: ['kita', 'school', 'parenting', 'school-kita'],
      refs: ['kita-u3-tagesmutter-guide', 'pregnancy-birth-germany', 'health-insurance-guide']
    },
    {
      match: ['employment', 'work', 'business-email'],
      refs: ['tax-id-steuernummer-steuerklasse', 'bank-account-germany']
    }
  ];

  for (const relation of relations) {
    if (relation.match.some((value) => meta.has(value))) refs.push(...relation.refs);
  }

  return uniqueArray(refs);
}

function scoreLearnGermanRelationship(item, candidate) {
  let score = 0;
  if (hasOverlap(item.situation, candidate.situation)) score += 4;
  if (hasOverlap(item.goal, candidate.goal)) score += 3;
  if (hasOverlap(item.skill, candidate.skill)) score += 2;
  if (hasOverlap(item.level, candidate.level)) score += 1;
  if (hasOverlap(item.duration, candidate.duration)) score += 1;
  return score;
}

function hasOverlap(left, right) {
  const rightSet = new Set(toArray(right));
  return toArray(left).some((value) => rightSet.has(value));
}

function uniqueItems(items) {
  const seen = new Set();
  const output = [];
  for (const item of items) {
    const key = item?.url || item?.slug || item?.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    output.push(item);
  }
  return output;
}

function findRelatedItem(reference, allItems) {
  const value = String(reference || '').trim();
  return allItems.find((item) => item.id === value || item.slug === value) || null;
}

function updateHub(type, items, events) {
  if (type === 'learn-german') {
    updateLearnGermanHub(items);
    return;
  }
  if (type === 'events') {
    updateEventsHub(items);
    return;
  }

  const config = contentTypes[type];
  const hubPath = config.hubPath;
  const features = readJson('content/registry/living-features.json');
  const bySlug = new Map(features.map(feature => [feature.slug, feature]));
  // Include legacy event records without a content_type, just like the event archive.
  const published = uniqueItems([...items, ...events.filter(item => item.content_type !== 'news')]
    .filter(item => item.published && item.hub_visible));
  published.sort(compareListingDates);
  const cards = published
    .map(item => renderLivingHubCard(item, item.type === 'living' && bySlug.get(item.slug)).replace(/>\s+</g, '><'))
    .join('\n\n');

  const html = readText(hubPath);
  const nextHtml = replaceMarkedDivContent(
    html,
    config.gridMarker,
    hubGridPattern(type),
    cards,
    0 // Avoid repeating outer indentation across the growing Living card inventory.
  );

  const credits = catalogueCredits(published, bySlug);
  writeText(hubPath, replaceMarkedContent(nextHtml, 'living-photo-credits', credits, 0));
}

function renderHubCrumb(label) {
  return `<nav class="edition-crumb" aria-label="パンくずリスト"><a href="/germany/ja/">ホーム</a><span aria-hidden="true">›</span><span>${escapeHtml(label)}</span></nav>`;
}

function renderEditionHero(item, feature, label, credits) {
  if (!item) return '';
  const src = feature.image || item.image_src;
  const alt = feature.image_alt || item.image_alt;
  const headline = feature.headline ? [feature.headline, feature.subtitle].filter(Boolean).join('｜') : item.title;
  const attribution = renderArticlePhotoCredit(src);
  if (attribution) credits.set(src, attribution);
  const caption = feature.image ? feature.credit : item.image_caption;
  return `<figure class="edition-feature">
    <a class="hub-hero-link" href="${escapeAttribute(item.url)}">
      <img ${renderArticleImageAttributes(src, alt, 'edition-hero-image', 'eager')} fetchpriority="high">
      <span class="edition-hero-copy"><span class="edition-label">${escapeHtml(label)}</span><strong>${escapeHtml(headline)}</strong></span>
      <span class="edition-arrow" aria-hidden="true">›</span>
    </a>
    ${attribution ? '<a class="edition-photo-note" href="#edition-credits">写真の出典</a>' : caption ? `<figcaption class="edition-photo-note">${escapeHtml(caption)}</figcaption>` : ''}
  </figure>`;
}

function renderEditionCard(item, { photo, alt, credit, meta, compact = false } = {}, credits) {
  const src = photo || item.image_src;
  const attribution = renderArticlePhotoCredit(src);
  if (attribution) credits.set(src, attribution);
  const isAi = /AI生成|生成AI|AIイメージ/.test(photo ? credit || '' : item.image_alt + item.image_caption);
  const caption = photo && !isAi ? credit : '';
  if (isAi && !attribution) {
    credits.set(src, escapeHtml(item.title) + '　' + escapeHtml(photo ? credit : item.image_caption || 'AI生成イメージ'));
  }
  const [name, ...description] = item.title.split('｜');
  const subtitle = meta || description.join('｜');
  return `<a class="hub-story-link${compact ? ' is-row' : ''}" href="${escapeAttribute(item.url)}" aria-label="${escapeAttribute(item.title)}">
    <span class="edition-thumb"><img ${renderArticleImageAttributes(src, alt || item.image_alt, 'article-card-image')}>${caption ? `<small class="edition-thumb-credit">${escapeHtml(caption)}</small>` : ''}</span>
    <span class="edition-card-copy"><strong>${escapeHtml(name)}</strong>${subtitle ? `<small>${escapeHtml(subtitle)}</small>` : ''}</span>
  </a>`;
}

function renderEditionCredits(credits) {
  if (!credits.size) return '';
  return `<details class="edition-credits" id="edition-credits"><summary>写真の出典・利用条件</summary><ul>${[...credits.values()].map(credit => `<li>${credit}</li>`).join('')}</ul></details>`;
}

const travelRegionOptions = [
  ['germany', 'ドイツ国内'],
  ['europe', '欧州域内（ドイツ以外）'],
  ['outside-europe', '欧州域外']
];

const travelHeroAlt = {
  area: '古城とブドウ畑、川沿いの歴史ある街並み',
  weekend: '石畳と木組みの建物が並ぶ旧市街',
  family: '家族で散策する歴史ある街と公園',
  relax: '森と湖が広がる穏やかな自然風景'
};

function travelHeroImage(slug) {
  return `/assets/img/entry-heroes/travel-${slug}-hero.webp`;
}

function renderViewToggle(target, { defaultMode = 'list', compact = true, hidden = false } = {}) {
  const options = [['grid', 'グリッド'], ['list', '写真付きリスト']];
  if (compact) options.push(['compact', '1行リスト']);
  return `<div class="jc-view-toggle" role="group" aria-label="表示切替" data-jc-view-target="${target}"${hidden ? ' hidden' : ''}>${options.map(([mode, label]) => `<button type="button" data-view-mode="${mode}" aria-pressed="${mode === defaultMode}">${label}</button>`).join('')}</div>`;
}

function renderTravelResults(items, credits, config) {
  const destinations = [...items].sort((a, b) => (a.travel?.order ?? Infinity) - (b.travel?.order ?? Infinity)).map(item => {
    const { regions = [], themes = [], durations = [], image, image_alt, image_credit } = item.travel || {};
    return `<div data-destination${config.slug ? ' data-travel-hub-card' : ''} data-region="${escapeAttribute(regions.join(' '))}" data-theme="${escapeAttribute(themes.join(' '))}" data-duration="${escapeAttribute(durations.join(' '))}">${renderEditionCard(item, { photo: image, alt: image_alt, credit: image_credit }, credits)}</div>`;
  }).join('\n');
  const fields = [
    ['region', '地域', travelRegionOptions],
    ['theme', 'テーマ', [['culture', '街歩き・文化'], ['nature', '自然・川辺'], ['family', '家族・子連れ']]],
    ['duration', '日程', [['day', '日帰り'], ['weekend', '1泊・週末'], ['long', '2泊以上']]]
  ];
  const selects = fields.map(([field, label, options]) => `<label><span>${label}</span><select name="${field}"><option value="">すべて</option>${options.map(([key, text]) => `<option value="${key}">${text}</option>`).join('')}</select></label>`).join('');
  return `<section class="edition-travel-sections" aria-labelledby="destination-heading">
    <div class="category-browse-layout"><aside class="category-browse-sidebar" aria-label="旅行先の絞り込み"><form class="edition-filter" data-destination-filter role="search" aria-label="行き先で絞り込む"><h2>行き先で絞り込む</h2>${selects}</form><nav aria-label="旅行の目的"><a href="/germany/ja/living/travel/">すべての旅行先</a><a href="/germany/ja/living/travel/area/">地域・街別</a><a href="/germany/ja/living/travel/weekend/">週末・日帰り旅行</a><a href="/germany/ja/living/travel/family/">家族・子連れ</a><a href="/germany/ja/living/travel/relax/">自然・リラックス</a></nav></aside><div class="category-browse-results">
    <div class="edition-heading travel-results-heading"><h2 id="destination-heading">${config.slug ? '観光ガイド' : 'おすすめの旅行先'}</h2><span data-destination-count role="status">${items.length}件</span>${renderViewToggle('destination-results')}</div>
    <div class="edition-card-grid is-list-view" id="destination-results" data-destination-results>${destinations}</div>
    <div data-destination-empty hidden><p>条件に合う旅行先がありません。</p><button class="edition-button" type="button" data-destination-reset>条件をすべて解除</button></div>
    </div></div>
  </section>`;
}

function renderTravelEdition(items, config) {
  const credits = new Map();
  const feature = readJson('content/registry/home-features.json').rhine;
  const preferred = items.find(item => item.slug === feature.slug);
  const hero = preferred || items[0];
  const title = config.slug ? config.title : 'ドイツ観光・週末旅行';
  const lead = config.lead || 'ドイツの街、自然、世界遺産。欧州から世界各地まで、次に訪れたい旅先を紹介します。';
  const banner = config.slug ? `<figure class="edition-feature travel-entry-hero">
    <img ${renderArticleImageAttributes(travelHeroImage(config.slug), travelHeroAlt[config.slug], 'edition-hero-image', 'eager')} fetchpriority="high">
    <figcaption class="edition-photo-note">AI生成イメージ</figcaption>
  </figure>` : renderEditionHero(hero, preferred ? feature : {}, '特集｜週末旅行', credits);
  return `<main id="main-content" tabindex="-1" class="jc-shell jc-main destination-hub travel-edition category-list-hub"${config.slug ? ` data-travel-hub="${config.slug}"` : ''}>
    ${config.slug ? `<nav class="edition-crumb" aria-label="パンくずリスト"><a href="/germany/ja/">ホーム</a><span aria-hidden="true">›</span><a href="/germany/ja/living/travel/">観光・旅行</a><span aria-hidden="true">›</span><span>${escapeHtml(title)}</span></nav>` : renderHubCrumb('観光・旅行')}
    <div class="edition-intro jc-pillar-heading"><div><h1 class="jc-pillar-title">${escapeHtml(title)}</h1><p>${escapeHtml(lead)}</p></div>${config.slug ? '' : '<a class="edition-jump" href="/germany/ja/events/#events">イベント一覧へ</a>'}</div>
    ${banner}
    ${renderTravelResults(items, credits, config)}
    ${renderEditionCredits(credits)}
${config.slug ? '    <p class="travel-back"><a href="/germany/ja/living/travel/">観光・旅行の全ガイドを見る</a></p>\n' : ''}  </main>`;
}

function updateEventsHub(items) {
  const config = contentTypes.events;
  const hubPath = config.hubPath;
  let html = readText(hubPath);

  const feature = readJson('content/registry/home-features.json').seasonal;
  const featuredEvent = items.find(item => item.published && item.hub_visible && item.slug === feature.slug);
  const credits = new Map();
  const featuredCard = featuredEvent ? renderEditionCard(featuredEvent, {
    photo: feature.image,
    alt: feature.image_alt,
    credit: feature.credit,
    compact: true
  }, credits) : '';
  html = replaceMarkedDivContent(html, 'events-feature', /<div class="edition-row-list" id="event-feature">/,
    [featuredCard, renderEditionCredits(credits)].filter(Boolean).join('\n'), 0);
  const archive = items.filter(item => item.published && item.hub_visible).sort(compareListingDates);
  const eventCards = archive
    .filter(item => !['news', 'column'].includes(item.content_type))
    .map((item) => renderHubCard('events', item).replace(/^[ \t]+/gm, ''))
    .join('\n\n');
  const newsCards = homeNewsItems(items, items.length)
    .map(item => renderManualNewsHubCard(item).replace(/^[ \t]+/gm, ''))
    .join('\n\n');
  const columnCards = archive
    .filter(item => item.content_type === 'column')
    .map(item => renderColumnHubCard(item).replace(/^[ \t]+/gm, ''))
    .join('\n\n');

  html = replaceMarkedDivContent(
    html,
    config.gridMarker,
    hubGridPattern('events'),
    eventCards,
    0 // Match the Living hub: avoid repeated outer indentation per card.
  );
  html = replaceMarkedDivContent(
    html,
    'events-news-grid',
    /<div class="news-card-grid news-events-grid is-list-view is-compact-view" id="newsGrid"[^>]*>/,
    newsCards,
    0
  );
  html = replaceMarkedDivContent(
    html,
    'events-column-grid',
    /<div class="news-card-grid news-events-grid is-(?:grid|list)-view" id="columnGrid"[^>]*>/,
    columnCards,
    0
  );

  for (const [section, records] of [
    ['news', homeNewsItems(items, items.length)],
    ['columns', archive.filter(item => item.content_type === 'column')],
    ['events', archive.filter(item => !['news', 'column'].includes(item.content_type))]
  ]) {
    html = replaceMarkedContent(html, section + '-photo-credits', catalogueCredits(records), 0);
  }
  writeText(hubPath, html);
}

function updateLearnGermanHub(items) {
  const config = contentTypes['learn-german'];
  const hubPath = config.hubPath;
  let html = readText(hubPath);
  const published = sortForHub(items).filter((item) => item.published && item.hub_visible);

  const sceneItems = [
    ['christmas-market-phrases', '/assets/img/events/gluehwein-christmas-market-guide.webp', 'オスナブリュックのクリスマスマーケットのグリューワイン（2015年撮影）', 'Wikimedia Commons / Basotxerri / CC BY-SA 4.0', '注文・カップ返却・お土産選び'],
    ['hospital-phrases', '/assets/images/living/german-clinic-reception-editorial-v1.webp', '病院の窓口で受付スタッフと話す患者のイメージ（AI生成）', '', '電話での予約・聞き返し'],
    ['workplace-conversation-phrases', '/assets/img/learn-german/b2-work-german-route.webp', 'デスクを囲んで同僚と打ち合わせをするイメージ（AI生成）', '', '依頼・質問・予定の確認']
  ];
  const scenes = sceneItems.map(([slug, image, alt, credit, cue]) => {
    const item = published.find((entry) => entry.slug === slug);
    if (!item) return '';
    return `<a class="scene-card" href="${escapeAttribute(item.url)}">
  <div class="scene-photo"><img ${renderArticleImageAttributes(image, alt, 'article-card-image', 'eager')}></div>
  <div class="scene-copy"><span class="scene-tag">${escapeHtml(item.category)} · ${escapeHtml(item.level.join(' / '))}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(cue)}</p>${credit ? `<small class="scene-photo-credit">${escapeHtml(credit)}</small>` : ''}</div>
</a>`;
  });
  html = replaceMarkedDivContent(html, 'learn-scene-cards', /<div class="scene-cards"[^>]*>/, scenes.join('\n'), 6);
  const levelRoutes = [
    ['A1', 'arrival-german-learning-route', '渡独直後の会話'],
    ['A2', 'a1-daily-life-german-route', '日常会話を広げる'],
    ['B1', 'b1-daily-life-german-route', '暮らしの場面で使う'],
    ['B2', 'b2-work-german-route', '仕事で使いこなす']
  ];
  const levels = levelRoutes.map(([level, slug, label]) => {
    const item = published.find((entry) => entry.slug === slug);
    return item ? `<a href="${escapeAttribute(item.url)}" class="scene-level"><b>${level}</b><span>${label}</span></a>` : '';
  });
  html = replaceMarkedDivContent(html, 'learn-level-routes', /<div class="scene-levels">/, levels.join('\n'), 6);

  const phraseCards = published
    .filter((item) => item.content_type === 'phrase')
    .map(renderLearnGermanPhraseHubCard)
    .join('\n\n');
  const routeCards = published
    .filter((item) => item.content_type === 'route')
    .map(renderLearnGermanRouteHubCard)
    .join('\n\n');
  const resourceCards = published
    .filter((item) => item.content_type === 'resource')
    .map(renderLearnGermanResourceHubCard)
    .join('\n\n');

  html = replaceMarkedDivContent(
    html,
    config.gridMarker,
    /<div class="jc-article-grid is-list-view" id="learningArticleGrid"[^>]*>/,
    phraseCards,
    8
  );
  html = replaceMarkedDivContent(
    html,
    'learn-german-route-grid',
    /<div class="jc-article-grid is-list-view" id="learningRouteGrid"[^>]*>/,
    routeCards,
    8
  );
  html = replaceMarkedDivContent(
    html,
    'learn-german-resource-grid',
    /<div class="jc-article-grid learn-resource-grid learn-card-grid is-grid-view" id="resourceArticleGrid"[^>]*>/,
    resourceCards,
    8
  );

  writeText(hubPath, html);
}

function hubGridPattern(type) {
  if (type === 'events') return /<div class="[^"]*\bjc-article-grid\b[^"]*" id="eventArticleGrid"[^>]*>/;
  if (type === 'living') return /<div class="[^"]*\bjc-article-grid\b[^"]*"[^>]*data-living-results[^>]*>/;
  if (type === 'learn-german') return /<div class="jc-article-grid">/;
  return /<div class="jc-article-grid">/;
}

function updateTravelHubs(livingItems, pages) {
  const tourismItems = livingItems.filter((item) => item.published && item.category === '観光');
  const tourismBySlug = new Map(tourismItems.map((item) => [item.slug, item]));

  const parent = pages.find(entry => entry.url === '/germany/ja/living/travel/');
  if (!parent) throw new Error('Missing travel landing page registry entry.');
  writeText(outputPathFromUrl(parent.url), renderTravelHubPage({ title: parent.title }, parent, tourismItems.filter(item => item.hub_visible)));
  for (const config of travelHubConfigs) {
    const url = `/germany/ja/living/travel/${config.slug}/`;
    const page = pages.find((entry) => entry.url === url);
    if (!page) throw new Error(`Missing travel hub registry entry: ${url}`);

    const items = config.articleSlugs
      ? config.articleSlugs.map((slug) => {
        const item = tourismBySlug.get(slug);
        if (!item) throw new Error(`Travel hub ${config.slug} references missing tourism article: ${slug}`);
        return item;
      })
      : tourismItems;

    writeText(outputPathFromUrl(url), renderTravelHubPage(config, page, items));
  }
}

function renderTravelHubPage(config, page, items) {
  const canonicalHref = absoluteUrl(page.canonical_url || page.url);
  const title = `${config.title} | 観光・旅行 | ${SITE_NAME}`;
  const description = page.description || config.lead;
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: config.title,
        description,
        url: canonicalHref,
        inLanguage: 'ja'
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'ホーム', item: absoluteUrl('/germany/ja/') },
          ...(config.slug ? [{ '@type': 'ListItem', position: 2, name: '観光・旅行', item: absoluteUrl('/germany/ja/living/travel/') },
          { '@type': 'ListItem', position: 3, name: config.title, item: canonicalHref }] : [{ '@type': 'ListItem', position: 2, name: '観光・旅行', item: canonicalHref }])
        ]
      },
      {
        '@type': 'ItemList',
        name: `${config.title}の観光記事`,
        numberOfItems: items.length,
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.title,
          url: absoluteUrl(item.url)
        }))
      }
    ]
  };
  const landing = !config.slug;
  const main = renderTravelEdition(items, config);
  const socialImage = landing ? readJson('content/registry/home-features.json').rhine.image : travelHeroImage(config.slug);

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${THEME_INIT_SCRIPT}
  <script src="/assets/js/site-identity.js"></script>
  <script src="/assets/js/list-views.js"></script>
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttribute(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeAttribute(canonicalHref)}">
${indent(renderJaHreflang(canonicalHref), 2)}
  <meta property="og:title" content="${escapeAttribute(title)}">
  <meta property="og:description" content="${escapeAttribute(description)}">
  <meta property="og:url" content="${escapeAttribute(canonicalHref)}">
  <meta property="og:image" content="${escapeAttribute(absoluteUrl(getSocialImage(socialImage).src))}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeAttribute(SITE_NAME)}">
  <meta property="og:locale" content="ja_JP">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttribute(title)}">
  <meta name="twitter:description" content="${escapeAttribute(description)}">
  <meta name="twitter:image" content="${escapeAttribute(absoluteUrl(getSocialImage(socialImage).src))}">
  <link rel="icon" type="image/png" href="/assets/images/brand/favicon.png">
  <link rel="stylesheet" href="/assets/css/site.css">
  <link rel="stylesheet" href="/assets/css/ja-header-footer.css?v=editorial-20261202">
  <link rel="stylesheet" href="/assets/css/jconnect-ui.css">
  <link rel="stylesheet" href="/assets/css/destination-hubs.css">
  <link rel="stylesheet" href="/assets/css/category-lists.css">
  <link rel="stylesheet" href="/assets/css/travel-list.css">
  <link rel="stylesheet" href="/assets/css/section-heading.css">
  <script src="/assets/js/destination-hubs.js" defer></script>
  <link rel="stylesheet" href="/assets/css/cookie-consent.css">
  <script src="/assets/js/cookie-consent.js" defer></script>
  <script type="application/ld+json">${escapeJsonForHtml(structuredData)}</script>
</head>
<body>
${renderHeader('living', page.url)}
${main}
${renderFooter()}
  <script src="/assets/js/common.js"></script>
  <script src="/assets/js/main.js"></script>
</body>
</html>
`;
}

function renderHubCard(type, item) {
  if (type === 'events') return renderEventHubCard(item);
  if (type === 'learn-german') return renderLearnGermanHubCard(item);
  return renderLivingHubCard(item);
}

function listingDate(item) {
  return latestContentDate([{ published_at: item.published_at, updated_at: item.source_updated_at }]);
}

function compareListingDates(a, b) {
  return compareDateDesc(listingDate(a), listingDate(b)) || compareDateDesc(a.published_at, b.published_at);
}

function catalogueImage(item, feature) {
  const original = feature?.image || getArticleImageSrc(item, item.type);
  const src = getArticleThumbnailSrc(original);
  const alt = feature?.alt || getArticleImageAlt(item);
  const credit = renderArticlePhotoCredit(src) || renderArticlePhotoCredit(original);
  const note = [alt, item.image_caption, item.image_credit].join(' ');
  const ai = !credit && (feature?.ai || /AI生成|生成AI|AIイメージ|AI[- ]generated/i.test(note));
  return { src, alt, credit, ai };
}

function catalogueCredits(items, features) {
  const photos = new Map();
  const generated = [];
  const editorial = [];
  for (const item of items) {
    const feature = item.type === 'living' && features?.get(item.slug);
    const { src, alt, credit, ai } = catalogueImage(item, feature);
    const label = `<span>${escapeHtml(alt)}</span>`;
    if (credit) photos.set(src, `<li>${label}　${credit}</li>`);
    else if (ai) generated.push(label);
    else if (/J-Connect/.test([item.image_caption, item.image_credit].join(' '))) editorial.push(label);
    else throw new Error('Missing catalogue image attribution: ' + src);
  }
  const lines = [...photos.values()];
  if (generated.length) {
    // The combined list already has the localized descriptions on its images.
    const list = features ? '<ul data-generated-images></ul>' : `<ul><li>${generated.join('</li><li>')}</li></ul>`;
    lines.push(`<li><strong>AI生成イメージ</strong>${list}</li>`);
  }
  if (editorial.length) lines.push(`<li><strong>J-Connect編集部撮影</strong><ul><li>${editorial.join('</li><li>')}</li></ul></li>`);
  return lines.join('\n');
}

// Living already styles .life-media img. Avoid a redundant class for every card on the combined list.
function renderCatalogueMedia(item, feature, living = false) {
  const { src, alt, ai } = catalogueImage(item, feature);
  const frame = living ? 'life-media' : 'article-card-media';
  return `<div class="${frame} card-media"><img ${living ? '' : 'class="article-card-image" '}src="${escapeAttribute(src)}" alt="${escapeAttribute(alt)}"${contentImageDimensionAttributes(src, 'article-card-image')} loading="lazy"${living && ai ? ' data-ai' : ''}></div>`;
}

function renderLivingHubCard(item, feature) {
  const guide = item.type === 'living';
  const column = item.content_type === 'column';
  const group = guide ? item.category : column ? '季節・文化' : '観光';
  const kind = guide ? 'guide' : column ? 'column' : 'event';
  const media = renderCatalogueMedia(item, feature, true);
  const terms = guide ? '' : [item.category, item.city, item.area, item.location, item.event_date].filter(Boolean).join(' ');
  const date = listingDate(item);
  const attributes = [
    'data-living-card',
    `data-kind="${kind}"`,
    terms && `data-search="${escapeAttribute(terms)}"`,
    `data-category="${escapeAttribute(group || '')}"`,
    `data-tags="${escapeAttribute(item.tags.join(' '))}"`,
    `data-published="${escapeAttribute((item.published_at || '').slice(0, 10))}"`,
    date && date !== item.published_at && `data-updated="${date}"`
  ].filter(Boolean).join(' ');
  return renderLifeArticleCard(item, { attributes, media, title: item.title, summary: item.summary });
}

function renderLifeArticleCard(item, { attributes, media, title, summary, save, saveLabel, date = "" }) {
  const metadata = date ? `<time class="life-list-date" datetime="${escapeAttribute(date)}">${escapeHtml(date)}</time><span class="life-list-category">${escapeHtml(item.category || "")}</span>` : "";
  const label = save ? ` aria-label="${escapeAttribute(item.title)}"` : '';
  return `<article ${attributes}>
  <a class="life-card-link" href="${escapeAttribute(item.url)}"${label}>
    ${save ? `<div class="life-media">${media}</div>` : media}
    <div class="life-card-copy">${metadata}<h3>${escapeHtml(title)}</h3><p>${escapeHtml(summary)}</p></div>
  </a>
  ${save ? `<button class="life-save" type="button" ${save} data-jcr-bookmark="${escapeAttribute(item.url)}" aria-pressed="false" aria-label="${escapeAttribute(saveLabel)}">☆</button>` : ''}
</article>`;
}

function renderEventHubCard(item) {
  const tags = item.tags.slice(0, 4).map((tag) => `<span class="jc-chip">${escapeHtml(tag)}</span>`).join('');
  const eventFilters = eventHubFilterValues(item);
  // matchesHubText indexes the visible summary. Only the English build
  // needs a separate copy of the Japanese text for bilingual searches.
  const searchText = item.event_date || '';
  const media = renderCatalogueMedia(item);
  const mediaClass = media ? ' card--has-media' : '';

  return `<a class="jc-article-card events-hub-card${mediaClass}" href="${escapeAttribute(item.url)}" data-events-card data-title="${escapeAttribute(item.title)}" data-category="${escapeAttribute(item.category || '')}" data-location="${escapeAttribute([item.city, item.location].filter(Boolean).join(' '))}" data-tags="${escapeAttribute(item.tags.join(' '))}" data-search="${escapeAttribute(searchText)}" data-published="${escapeAttribute(item.published_at || '')}" data-event-date="${escapeAttribute(eventFilters.date)}" data-event-periods="${escapeAttribute(eventFilters.periods.join(' '))}" data-event-area="${escapeAttribute(eventFilters.area.join(' '))}" data-event-category="${escapeAttribute(eventFilters.category.join(' '))}" data-event-format="${escapeAttribute(eventFilters.format.join(' '))}" data-event-language="${escapeAttribute(eventFilters.language.join(' '))}" data-event-price="${escapeAttribute(eventFilters.price.join(' '))}">
${media ? indent(media, 2) : ''}
  <div class="jc-card-meta"><span>${escapeHtml(item.event_date || '日程確認中')}</span><span>${escapeHtml(item.city || item.location || 'ドイツ')}</span><span>${escapeHtml(item.category || 'イベント')}</span></div>
  <h3>${escapeHtml(item.title)}</h3>
  <p>${escapeHtml(item.summary)}</p>
  <div class="jc-chip-row">${tags}</div>
  <span class="jc-read-more">イベント記事を読む</span>
</a>`;
}

function renderManualNewsHubCard(item) {
  const newsFilters = manualNewsFilterValues(item);
  // matchesHubText reads data-title and the visible text separately. Keep the
  // original-language title and summary searchable without storing the title twice.
  const searchText = [
    item.category,
    item.area,
    item.city,
    ...item.tags,
    ...newsFilters.category,
    ...newsFilters.area,
    ...newsFilters.type
  ].join(' ');
  const media = renderCatalogueMedia(item);
  const mediaClass = media ? ' card--has-media' : '';
  const topic = headerNewsTopic(item);
  const label = headerNewsLabels[topic] || 'その他';
  const date = getPreferredHomeDateValue(item).slice(0, 10);

  return `<article class="news-card manual-news-card${mediaClass}" data-news-card data-published="${escapeAttribute(item.published_at || '')}" data-news-topic="${escapeAttribute(topic)}" data-title="${escapeAttribute(item.title)}" data-search="${escapeAttribute(searchText)}" data-news-category="${escapeAttribute(newsFilters.category.join(' '))}" data-news-date="${escapeAttribute(date)}">
${media ? indent(media, 2) : ''}
  <div class="news-card__badges"><span>${escapeHtml(label)}</span></div>
  <h3><a class="news-card-link" href="${escapeAttribute(item.url)}">${escapeHtml(item.title)}</a></h3>
  <p>${escapeHtml(item.summary)}</p>
  <div class="news-card__meta"><time datetime="${escapeAttribute(date)}">${escapeHtml(date)}</time></div>
</article>`;
}

function renderColumnHubCard(item) {
  const media = renderCatalogueMedia(item);
  const mediaClass = media ? ' card--has-media' : '';
  const badges = [item.category || '暮らしの視点', item.area || item.city || 'ドイツ生活', 'J-Connectコラム'];

  return `<article class="news-card manual-news-card${mediaClass}" data-published="${escapeAttribute(item.published_at || '')}">
${media ? indent(media, 2) : ''}
  <div class="news-card__badges">${badges.map((badge) => `<span>${escapeHtml(badge)}</span>`).join('')}</div>
  <h3>${escapeHtml(item.title)}</h3>
  <p>${escapeHtml(item.summary)}</p>
  <div class="news-card__meta"><span>公開: ${escapeHtml(item.published_at || '')}</span></div>
  <a class="news-card-link" href="${escapeAttribute(item.url)}">コラムを読む</a>
</article>`;
}

function manualNewsFilterValues(item) {
  const text = normalizeFilterText([
    item.title,
    item.summary,
    item.category,
    item.area,
    item.city,
    ...item.tags
  ].join(' '));
  const category = [];
  const area = ['germany'];
  const type = ['life-info'];

  if (text.includes('行政') || text.includes('制度') || text.includes('手続')) category.push('admin');
  if (text.includes('仕事') || text.includes('求人') || text.includes('work')) category.push('work');
  if (text.includes('学校') || text.includes('教育') || text.includes('家族')) category.push('education-family');
  if (text.includes('交通') || text.includes('db') || text.includes('bahn')) category.push('transport');
  if (text.includes('イベント') || text.includes('community') || text.includes('ワールドカップ')) category.push('community');
  if (text.includes('j-connect') || text.includes('jconnect')) category.push('jconnect');
  if (text.includes('生活') || text.includes('気候') || text.includes('熱波') || text.includes('健康')) category.push('life-update');
  const topic = headerNewsTopic(item);
  if (topic !== 'latest') category.push(topic);
  if (!category.length) category.push('life-update');

  if (text.includes('nrw')) area.push('nrw');
  if (text.includes('düsseldorf') || text.includes('duesseldorf')) area.push('duesseldorf');
  if (text.includes('köln') || text.includes('koln') || text.includes('cologne')) area.push('koln');
  if (text.includes('online')) area.push('online');

  if (text.includes('注意') || text.includes('熱波') || text.includes('健康')) type.push('alert');
  if (text.includes('更新')) type.push('update');
  if (text.includes('お知らせ')) type.push('notice');

  return {
    category: uniqueArray(category),
    area: uniqueArray(area),
    type: uniqueArray(type)
  };
}

function eventHubFilterValues(item) {
  const text = [
    item.category,
    item.city,
    item.location,
    item.event_date,
    ...item.tags
  ].join(' ');
  const eventDate = item.event_date || item.date || '';
  const { ranges, singleDates } = readEventSchedule(eventDate);
  return {
    date: extractIsoDate(eventDate),
    periods: [...ranges.map(({ start, end }) => `${start}/${end}`), ...singleDates],
    area: classifyEventArea(text),
    category: classifyEventCategory(text),
    format: classifyExplicitEventFormat(item),
    language: classifyExplicitEventLanguage(item),
    price: classifyExplicitEventPrice(item)
  };
}

function classifyEventArea(value) {
  const text = normalizeFilterText(value).normalize('NFC');
  const values = ['germany'];
  if (/dusseldorf|duesseldorf|デュッセルドルフ/.test(text)) values.push('duesseldorf');
  if (/koln|koeln|cologne|ケルン/.test(text)) values.push('koln');
  if (text.includes('nrw')) values.push('nrw');
  if (text.includes('online')) values.push('online');
  return uniqueArray(values);
}

function classifyEventCategory(value) {
  const text = normalizeFilterText(value);
  const values = [];
  if (text.includes('交流') || text.includes('meetup')) values.push('meetup');
  if (text.includes('セミナー') || text.includes('seminar')) values.push('seminar');
  if (text.includes('家族') || text.includes('子連れ') || text.includes('family')) values.push('family');
  if (text.includes('キャリア') || text.includes('仕事') || text.includes('career')) values.push('career');
  if (text.includes('学習') || text.includes('learn')) values.push('learning');
  if (text.includes('文化') || text.includes('映画') || text.includes('culture') || text.includes('film')) values.push('culture');
  if (text.includes('おでかけ') || text.includes('マーケット') || text.includes('market')) values.push('outing');
  if (text.includes('季節') || text.includes('冬') || text.includes('クリスマス') || text.includes('seasonal')) values.push('seasonal');
  return uniqueArray(values);
}

function classifyExplicitEventFormat(item) {
  const values = explicitMetadataValues(item, ['format', 'event_format', 'delivery_format']);
  const text = normalizeFilterText(values.join(' '));
  const output = [];
  if (text.includes('対面') || text.includes('in-person') || text.includes('in person') || text.includes('offline')) output.push('in-person');
  if (text.includes('オンライン') || text.includes('online')) output.push('online');
  if (text.includes('ハイブリッド') || text.includes('hybrid')) output.push('hybrid');
  return uniqueArray(output);
}

function classifyExplicitEventLanguage(item) {
  const values = explicitMetadataValues(item, ['language', 'languages', 'event_language']);
  const text = normalizeFilterText(values.join(' '));
  const output = [];
  if (text.includes('日本語') || text.includes('japanese') || /\bja\b/.test(text)) output.push('ja');
  if (text.includes('ドイツ語') || text.includes('german') || /\bde\b/.test(text)) output.push('de');
  if (text.includes('英語') || text.includes('english') || /\ben\b/.test(text)) output.push('en');
  if (text.includes('多言語') || text.includes('multi')) output.push('multi');
  return uniqueArray(output);
}

function classifyExplicitEventPrice(item) {
  const values = explicitMetadataValues(item, ['price', 'fee', 'cost', 'admission']);
  const text = normalizeFilterText(values.join(' '));
  const output = [];
  if (text.includes('一部') || text.includes('partial')) output.push('partial');
  else if (text.includes('無料') || text.includes('free')) output.push('free');
  else if (text.includes('有料') || text.includes('paid')) output.push('paid');
  return uniqueArray(output);
}

function explicitMetadataValues(item, keys) {
  return keys.flatMap((key) => toArray(item[key]));
}

function extractIsoDate(value) {
  const match = String(value || '').match(/\b\d{4}-\d{2}-\d{2}\b/);
  return match ? match[0] : '';
}

function normalizeFilterText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function renderLearnGermanHubCard(item) {
  if (item.content_type === 'route') return renderLearnGermanRouteHubCard(item);
  if (item.content_type === 'resource') return renderLearnGermanResourceHubCard(item);
  return renderLearnGermanPhraseHubCard(item);
}

function renderLearnGermanPhraseHubCard(item) {
  const metadata = learnGermanMetadataFields.flatMap((field) => toArray(item[field]));
  const searchText = [
    item.title,
    item.summary,
    item.category,
    ...item.tags,
    ...metadata,
    ...learnGermanMetadataFields.map((field) => formatLearnGermanMeta(field, item[field]))
  ].join(' ');
  const media = renderCardMedia(item, 'learn-german');
  const attributes = `data-learn-article-card data-content-type="phrase" data-title="${escapeAttribute(item.title)}" data-summary="${escapeAttribute(item.summary)}" data-category="${escapeAttribute(item.category || '')}" data-tags="${escapeAttribute(item.tags.join(' '))}" data-situation="${escapeAttribute(toArray(item.situation).join(' '))}" data-goal="${escapeAttribute(toArray(item.goal).join(' '))}" data-level="${escapeAttribute(toArray(item.level).join(' '))}" data-skill="${escapeAttribute(toArray(item.skill).join(' '))}" data-duration="${escapeAttribute(toArray(item.duration).join(' '))}" data-search="${escapeAttribute(searchText)}" data-published="${escapeAttribute(item.published_at || '')}"`;
  const date = (item.source_updated_at || item.published_at || "").slice(0, 10);
  return renderLifeArticleCard(item, { attributes, media, title: item.title, summary: item.summary, save: 'data-learn-save', saveLabel: '記事を保存する', date });
}

function renderLearnGermanRouteHubCard(item) {
  const media = renderCardMedia(item, 'learn-german');
  const fields = ['level', 'goal', 'duration'];
  const search = [item.title, item.summary, ...fields.map(field => formatLearnGermanMeta(field, item[field]))].join(' ');
  const attributes = `data-learn-route-card data-title="${escapeAttribute(item.title)}" data-summary="${escapeAttribute(item.summary)}" data-level="${escapeAttribute(toArray(item.level).join(' '))}" data-search="${escapeAttribute(search)}"`;
  return renderLifeArticleCard(item, { attributes, media, title: item.title, summary: item.summary, save: 'data-learn-save', saveLabel: '記事を保存する' });
}

function renderLearnGermanResourceHubCard(item) {
  const searchText = [
    item.title,
    item.summary,
    item.category,
    ...item.tags,
    ...learnGermanMetadataFields.flatMap((field) => toArray(item[field])),
    ...learnGermanResourceFields.flatMap((field) => toArray(item[field])),
    ...learnGermanResourceFields.map((field) => formatLearnGermanMeta(field, item[field]))
  ].join(' ');
  const badges = [
    formatLearnGermanMeta('resource_skills', item.resource_skills),
    formatLearnGermanMeta('resource_format', item.resource_format),
    formatLearnGermanMeta('resource_level', item.resource_level),
    formatLearnGermanMeta('resource_price_type', item.resource_price_type)
  ].filter(Boolean);
  const media = renderCardMedia(item, 'learn-german');
  const mediaClass = media ? ' card--has-media' : '';

  return `<a class="jc-article-card learn-resource-card${mediaClass}" href="${escapeAttribute(item.url)}" data-resource-article-card data-content-type="resource" data-title="${escapeAttribute(item.title)}" data-summary="${escapeAttribute(item.summary)}" data-tags="${escapeAttribute(item.tags.join(' '))}" data-resource-skill="${escapeAttribute(toArray(item.resource_skills).join(' '))}" data-resource-format="${escapeAttribute(toArray(item.resource_format).join(' '))}" data-resource-level="${escapeAttribute(toArray(item.resource_level).join(' '))}" data-resource-price="${escapeAttribute(toArray(item.resource_price_type).join(' '))}" data-search="${escapeAttribute(searchText)}" data-published="${escapeAttribute(item.published_at || '')}">
${media ? indent(media, 2) : ''}
  <div class="jc-card-meta">${badges.map((badge) => `<span>${escapeHtml(badge)}</span>`).join('')}</div>
  <h3>${escapeHtml(item.title)}</h3>
  <p>${escapeHtml(item.summary)}</p>
  <div class="jc-chip-row">${item.tags.slice(0, 4).map((tag) => `<span class="jc-chip">${escapeHtml(tag)}</span>`).join('')}</div>
  <span class="jc-read-more">リソースを見る</span>
</a>`;
}

function updateHome(datasets) {
  const config = readJson('content/registry/home-features.json');
  const homePath = 'germany/ja/index.html';
  let html = readText(homePath);
  // Keep licensed third-party photo credits with the relevant card, not in a
  // separate, automatically regenerated list at the bottom of Home.
  function externalCredit(src, fallback = '', url = '') {
    return renderArticlePhotoCredit(src) ||
      (url && fallback ? '<a href="' + escapeAttribute(url) + '">' + escapeHtml(fallback) + '</a>' :
        (fallback && !/AI生成|生成AI|AI-generated|J-Connect編集部|^J-Connect(?: Global)?$/i.test(fallback.trim()) ? escapeHtml(fallback) : ''));
  }

  function withPhotoCredit(markup, credit, kind) {
    if (!credit) return markup;
    return '<div class="home-' + kind + '-credit-group">\n' +
      indent(markup, 2) + '\n' +
      '  <details class="home-photo-credit"><summary>画像クレジット</summary>' + credit + '</details>\n' +
      '</div>';
  }

  function selection(type, slot) {
    const item = datasets[type].find((entry) => entry.slug === slot.slug && entry.published && entry.home_visible);
    if (!item) return null;
    const src = slot.home_image || slot.image || getArticleImageSrc(item, type);
    const alt = slot.home_image_alt || slot.image_alt || getArticleImageAlt(item);
    const headline = slot.headline || item.title;
    const credit = externalCredit(src, slot.home_credit || slot.credit || (!slot.home_image && !slot.image && (item.image_credit || item.image_caption)) || '', slot.credit_url);
    const mobileCredit = slot.mobile_image && slot.mobile_image !== src ? externalCredit(slot.mobile_image) : '';
    return { item, src, alt, headline, subtitle: slot.subtitle || item.category, mobileSrc: slot.mobile_image, credit: [...new Set([credit, mobileCredit].filter(Boolean))].join(' ') };
  }

  function image(entry, sizes, eager = false) {
    const attributes = renderArticleImageAttributes(entry.src, entry.alt, 'home-card-image', eager ? 'eager' : 'lazy');
    return '<img ' + attributes.replace(/sizes="[^"]*"/, 'sizes="' + sizes + '"') + (eager ? ' fetchpriority="high"' : '') + '>';
  }

  function photoLink(entry, isHero) {
    if (!entry) return '';
    const bannerImage = image(entry, isHero ? '(max-width: 700px) 100vw, min(1380px, 96vw)' : '(max-width: 700px) 94vw, min(980px, 70vw)', isHero);
    const mobileAttributes = isHero && entry.mobileSrc ? contentImageDimensionAttributes(entry.mobileSrc, 'home-card-image').replace(/sizes="[^"]*"/, 'sizes="100vw"') : '';
    const media = mobileAttributes.includes('srcset=')
      ? `<picture><source media="(max-width: 700px)"${mobileAttributes}>${bannerImage}</picture>`
      : bannerImage;
    return withPhotoCredit(`<a class="home-banner" href="${escapeAttribute(entry.item.url)}">
      ${media}
      <span class="home-banner-copy"><strong>${escapeHtml(entry.headline)}</strong>${!isHero ? '<small>' + escapeHtml(entry.subtitle) + '</small>' : ''}</span>
      <span class="home-banner-next" aria-hidden="true">›</span>
    </a>`, entry.credit, 'banner');
  }

  function card(entry) {
    if (!entry) return '';
    return withPhotoCredit(`<a class="home-card" href="${escapeAttribute(entry.item.url)}">
      <span class="home-card-media">${image(entry, '(max-width: 700px) 46vw, min(440px, 31vw)')}</span>
      <span class="home-card-copy"><strong>${escapeHtml(entry.headline)}</strong><small>${escapeHtml(entry.subtitle)}</small></span>
    </a>`, entry.credit, 'card');
  }

  const seasonal = selection('events', config.seasonal);
  const weekend = selection('living', config.weekend);
  const travel = selection('living', config.travel);
  const bread = selection('living', config.bread);
  const event = selection('events', config.event);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  const news = selectFrontPageNews(datasets.events, config.newsWindows, today, 3).map((item) => {
    const entry = { item, src: getArticleImageSrc(item, 'events'), alt: getArticleImageAlt(item) };
    const date = listingDate(item);
    const credit = externalCredit(entry.src, item.image_credit || item.image_caption || '');
    return withPhotoCredit(`<a class="home-news-item" href="${escapeAttribute(item.url)}">
      <span class="home-news-media">${image(entry, '(max-width: 700px) 23vw, 128px')}</span>
      <span><strong>${escapeHtml(item.title)}</strong><time datetime="${escapeAttribute(date)}">${escapeHtml(date.replaceAll('-', '.'))}${date !== item.published_at ? ' <span>更新</span>' : ''}</time></span>
    </a>`, credit, 'news');
  });
  const seasonalFilm = seasonal && isChristmasFilmArticle(seasonal.item);
  const seasonalBanner = photoLink(seasonal, true);
  const panels = {
    'home-seasonal': seasonalFilm ? `<div class="home-seasonal-film">${seasonalBanner}\n  ${renderChristmasFilmTrigger()}\n</div>` : seasonalBanner,
    'home-seasonal-film-dialog': seasonalFilm ? renderChristmasFilmDialog() : '',
    'home-news': news.join('\n'),
    'home-featured': [bread, weekend, event].map(card).filter(Boolean).join('\n'),
    'home-living': config.living.map((slot) => card(selection('living', slot))).filter(Boolean).join('\n'),
    'home-travel': photoLink(travel, false),
    'home-learn-german': config.language.map((slot) => card(selection('learn-german', slot))).filter(Boolean).join('\n')
  };
  for (const [marker, content] of Object.entries(panels)) {
    html = replaceMarkedContent(html, marker, content, 4, () => { throw new Error('Missing Home panel: ' + marker); });
  }
  writeText(homePath, html);
}

function selectFrontPageNews(items, windows, today, limit) {
  // A correction to an old story must not reset its publication date.
  const schedule = new Map(windows.map(slot => [slot.slug, slot]));
  const eligible = items.filter(item => {
    const date = String(item.published_at || '').slice(0, 10);
    if (!item.published || item.content_type !== 'news' || !date || date > today) return false;
    const slot = schedule.get(item.slug);
    if (slot) return slot.from <= today && today <= slot.through;
    return Date.parse(today) - Date.parse(date) <= 30 * 86400000;
  });
  const rank = item => schedule.get(item.slug)?.from || item.published_at.slice(0, 10);
  const position = item => schedule.has(item.slug) ? windows.indexOf(schedule.get(item.slug)) : windows.length;
  return eligible.sort((a, b) => rank(b).localeCompare(rank(a)) || position(a) - position(b)).slice(0, limit);
}

function homeNewsItems(items, limit) {
  return items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.published && item.content_type === 'news')
    .sort(compareHomeItemEntries)
    .slice(0, limit)
    .map(({ item }) => item);
}

function latestContentDate(items) {
  return items.reduce((latest, item) => {
    for (const field of ['updated_at', 'published_at']) {
      const value = String(item?.[field] || '').slice(0, 10);
      if (/^20\d{2}-\d{2}-\d{2}$/.test(value) && value > latest) latest = value;
    }
    return latest;
  }, '');
}

function compareHomeItemEntries(a, b) {
  const aTime = getHomeDateTimestamp(a.item);
  const bTime = getHomeDateTimestamp(b.item);
  const aHasDate = Number.isFinite(aTime);
  const bHasDate = Number.isFinite(bTime);
  if (aHasDate && bHasDate && aTime !== bTime) return bTime - aTime;
  if (aHasDate !== bHasDate) return aHasDate ? -1 : 1;
  return a.index - b.index;
}

function getPreferredHomeDateValue(item) {
  for (const field of ['lastModifiedAt', 'last_modified_at', 'updatedAt', 'updated_at', 'publishedAt', 'published_at', 'postedAt', 'posted_at', 'date', 'createdAt', 'created_at']) {
    const value = String(item?.[field] || '').trim();
    if (value && Number.isFinite(Date.parse(value))) return value;
  }
  return '';
}

function getHomeDateTimestamp(item) {
  const value = getPreferredHomeDateValue(item);
  return value ? Date.parse(value) : NaN;
}

function sortForHub(items) {
  return [...items].sort((a, b) => compareDateDesc(a.published_at, b.published_at) || a.home_order - b.home_order);
}

// The search page fetches this JSON only when a query is present, so the
// index no longer ships as a render-blocking script on every search visit.
export const SEARCH_INDEX_PATH = 'assets/data/search-index.json';
const LEGACY_SEARCH_INDEX_PATH = 'assets/js/search-index.js';

function updateSearchIndex(allItems, pages) {
  const searchPath = SEARCH_INDEX_PATH;
  const current = readSearchIndex();
  const pageEntries = pages
    .filter((page) => page.status === 'published' && page.search_visible === true)
    .map(pageToSearchEntry);
  const contentEntries = allItems
    .filter((item) => item.published && item.search_visible)
    .map((item) => ({
      title: item.title,
      description: item.summary,
      url: item.url,
      category: articleHubConfig(item.type, item).label,
      ...searchEntryImage(item),
      headings: extractSearchHeadings(item.markdown),
      tags: item.type === 'learn-german'
        ? uniqueArray([
          ...item.tags,
          item.content_type,
          ...learnGermanMetadataFields.flatMap((field) => toArray(item[field])),
          ...learnGermanResourceFields.flatMap((field) => toArray(item[field]))
        ])
        : item.tags
    }));

  const registryUrls = new Set([
    ...pages.map((page) => page.url),
    ...allItems.map((item) => item.url)
  ]);
  const next = [];
  const seen = new Set();

  for (const entry of current) {
    if (!entry || !entry.url || registryUrls.has(entry.url) || seen.has(entry.url)) continue;
    next.push(entry);
    seen.add(entry.url);
  }

  for (const entry of [...pageEntries, ...contentEntries]) {
    if (seen.has(entry.url)) continue;
    next.push(entry);
    seen.add(entry.url);
  }

  writeText(searchPath, serializeSearchIndex(next));
  const legacyPath = path.join(root, LEGACY_SEARCH_INDEX_PATH);
  if (fs.existsSync(legacyPath)) fs.rmSync(legacyPath);
}

// One entry per line keeps the file compact while leaving reviewable diffs.
export function serializeSearchIndex(entries) {
  const lines = entries.map((entry) => JSON.stringify(entry).replace(/</g, '\\u003c'));
  return `[\n${lines.join(',\n')}\n]\n`;
}

// Article section headings (## / ###) give the site search more words to
// match than the title and summary alone, without shipping full article text.
function extractSearchHeadings(markdown) {
  if (!markdown) return [];
  const headings = [];
  for (const line of stripFrontMatter(markdown).replace(/\r\n/g, '\n').split('\n')) {
    const match = line.trim().match(/^#{2,3}\s+(.+)$/);
    if (!match) continue;
    const text = stripInlineMarkdown(splitArticleMapLink(match[1]).markdown).trim();
    if (text && text !== '関連記事' && !headings.includes(text)) headings.push(text);
  }
  return headings.slice(0, 40);
}

function searchEntryImage(item) {
  const src = getArticleImageSrc(item, item.type);
  if (!src || src === DEFAULT_IMAGE || !src.startsWith('/assets/')) return {};
  const credit = articlePhotoCredits.get(src);
  return {
    image: getArticleThumbnailSrc(src),
    ...(credit ? { image_credit: `${credit.source_name} / ${credit.author} / ${credit.license}` } : {})
  };
}

function pageToSearchEntry(page) {
  return {
    title: page.title,
    description: page.description,
    url: page.url,
    category: isTravelUrl(page.url) ? '観光・旅行' : pillarLabels[page.pillar] || page.pillar || 'J-CONNECTについて',
    tags: page.tags.length ? page.tags : [page.type, page.pillar].filter(Boolean)
  };
}

function readSearchIndex() {
  if (fs.existsSync(path.join(root, SEARCH_INDEX_PATH))) {
    const entries = JSON.parse(readText(SEARCH_INDEX_PATH));
    return Array.isArray(entries) ? entries : [];
  }
  // One-time migration from the former script-based index.
  if (!fs.existsSync(path.join(root, LEGACY_SEARCH_INDEX_PATH))) return [];
  const sandbox = { window: {} };
  vm.runInNewContext(readText(LEGACY_SEARCH_INDEX_PATH), sandbox, { filename: LEGACY_SEARCH_INDEX_PATH, timeout: 1000 });
  return Array.isArray(sandbox.window.JCONNECT_SEARCH_INDEX) ? sandbox.window.JCONNECT_SEARCH_INDEX : [];
}

function updateSitemap(allItems, pages) {
  const sitemapPath = 'sitemap.xml';
  const byLoc = new Map();

  // Only the current primary JA portal and its published descendants belong in
  // the sitemap. The domain root is a redirect route, while unfinished DE/EN
  // placeholders and other redirect-only routes remain excluded.
  for (const page of pages.filter((entry) => entry.status === 'published' && entry.sitemap_visible === true)) {
    const loc = absoluteUrl(page.canonical_url || page.url);
    if (!isSitemapCanonicalUrl(loc)) continue;
    byLoc.set(loc, {
      loc,
      lastmod: page.lastmod || ''
    });
  }

  for (const item of allItems.filter((entry) => entry.published && entry.sitemap_visible)) {
    const loc = absoluteUrl(item.canonical_url || item.url);
    if (!isCanonicalJaUrl(loc)) continue;
    byLoc.set(loc, {
      loc,
      lastmod: latestMetadataDate(item.updated_at, item.last_verified, item.published_at)
    });
  }

  const entries = [...byLoc.values()];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(renderSitemapEntry).join('\n')}
</urlset>
`;
  writeText(sitemapPath, xml);
}

function parseSitemap(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => {
    const block = match[1];
    return {
      loc: getXmlTag(block, 'loc'),
      lastmod: getXmlTag(block, 'lastmod')
    };
  }).filter((entry) => entry.loc);
}

function renderSitemapEntry(entry) {
  const lastmod = entry.lastmod ? `\n    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>` : '';
  return `  <url>
    <loc>${escapeHtml(entry.loc)}</loc>${lastmod}
  </url>`;
}

function getXmlTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
  return match ? match[1].trim() : '';
}

function replaceMarkedDivContent(html, marker, divPattern, content, spaces) {
  return replaceMarkedContent(html, marker, content, spaces, (source, marked) => {
    const match = source.match(divPattern);
    if (!match || match.index === undefined) {
      throw new Error(`Unable to find container for ${marker}`);
    }

    const openEnd = source.indexOf('>', match.index) + 1;
    const closeStart = findMatchingTag(source, match.index, 'div');
    return `${source.slice(0, openEnd)}\n${indent(marked, spaces)}\n${source.slice(closeStart)}`;
  });
}

function replaceMarkedContent(html, marker, content, spaces, fallback) {
  const start = `<!-- CONTENT:${marker}:start -->`;
  const end = `<!-- CONTENT:${marker}:end -->`;
  const marked = `${start}\n${content}\n${end}`;
  const pattern = new RegExp(`${escapeRegExp(start)}[\\s\\S]*?${escapeRegExp(end)}`);

  if (pattern.test(html)) {
    return html.replace(pattern, indent(marked, spaces).trimStart());
  }

  return fallback(html, marked);
}

function findMatchingTag(html, startIndex, tag) {
  const pattern = new RegExp(`<\\/?${tag}\\b[^>]*>`, 'gi');
  pattern.lastIndex = startIndex;
  let depth = 0;

  for (let match = pattern.exec(html); match; match = pattern.exec(html)) {
    if (match[0].startsWith(`</${tag}`)) {
      depth -= 1;
      if (depth === 0) return match.index;
    } else {
      depth += 1;
    }
  }

  throw new Error(`Unable to find matching </${tag}>`);
}

function parseFrontMatter(markdown) {
  const match = String(markdown || '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { data: {}, body: markdown };

  return {
    data: parseYamlSubset(match[1]),
    body: markdown.slice(match[0].length)
  };
}

function stripFrontMatter(markdown) {
  return parseFrontMatter(markdown).body;
}

function parseYamlSubset(source) {
  const data = {};
  const lines = source.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!match) continue;

    const key = match[1];
    const rawValue = match[2].trim();
    if (rawValue === '') {
      const objectValues = [];
      let cursor = index + 1;
      while (cursor < lines.length) {
        const firstField = lines[cursor].match(/^\s{2}-\s+([A-Za-z0-9_]+):\s*(.*)$/);
        if (!firstField) break;
        const entry = { [firstField[1]]: parseScalar(firstField[2].trim()) };
        cursor += 1;
        while (cursor < lines.length) {
          const nextField = lines[cursor].match(/^\s{4}([A-Za-z0-9_]+):\s*(.*)$/);
          if (!nextField) break;
          entry[nextField[1]] = parseScalar(nextField[2].trim());
          cursor += 1;
        }
        objectValues.push(entry);
      }
      if (objectValues.length) {
        data[key] = objectValues;
        index = cursor - 1;
        continue;
      }

      const values = [];
      while (lines[index + 1] && /^\s*-\s+/.test(lines[index + 1])) {
        index += 1;
        values.push(unquote(lines[index].replace(/^\s*-\s+/, '').trim()));
      }
      data[key] = values;
      continue;
    }

    data[key] = parseScalar(rawValue);
  }

  return data;
}

function parseScalar(value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === '[]') return [];
  if (/^\[.*\]$/.test(value)) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return unquote(value);
}

function unquote(value) {
  return String(value || '').replace(/^["']|["']$/g, '');
}

function readJson(relPath) {
  return JSON.parse(readText(relPath));
}

function readText(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function writeText(relPath, content) {
  const fullPath = path.join(root, relPath);
  if (fs.existsSync(fullPath) && fs.readFileSync(fullPath, 'utf8') === content) return;
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function trimLeadingSlash(value) {
  return String(value || '').replace(/^\/+/, '');
}

function normalizePageUrl(value) {
  const url = String(value || '').trim();
  if (!url || url === '/') return url || '';
  return url.endsWith('/') ? url : `${url}/`;
}

function outputPathFromUrl(value) {
  const pathname = String(value || '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .split('#')[0]
    .split('?')[0]
    .replace(/^\/+/, '');
  const normalized = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return path.join(normalized, 'index.html');
}

function toArray(value) {
  if (Array.isArray(value)) return value.filter((entry) => String(entry).trim()).map(String);
  if (!value) return [];
  return String(value).split(',').map((entry) => entry.trim()).filter(Boolean);
}

function firstNonEmpty(...values) {
  for (const value of values) {
    const text = String(value || '').trim();
    if (text) return text;
  }
  return '';
}

function latestMetadataDate(...values) {
  const candidates = values
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .map((value) => ({ value, timestamp: Date.parse(value) }))
    .filter((entry) => Number.isFinite(entry.timestamp));
  if (!candidates.length) return firstNonEmpty(...values);
  candidates.sort((a, b) => b.timestamp - a.timestamp);
  return candidates[0].value;
}

function firstArticleImage(...values) {
  for (const value of values) {
    const text = String(value || '').trim();
    if (isValidContentImageValue(text) && !isLegacyPlaceholderImage(text)) return text;
  }
  return '';
}

function getArticleFallbackImageSrc() {
  return DEFAULT_IMAGE;
}

function getArticleImageSrc(article, section) {
  const explicitImage = resolveContentImage(article);
  if (explicitImage !== DEFAULT_IMAGE && imageSourceExists(explicitImage)) return explicitImage;

  const baseDir = articleImageDirs[section || article.type] || '';
  if (baseDir && article.slug) {
    const derivedImage = `${baseDir}/${article.slug}.webp`;
    if (imageSourceExists(derivedImage)) return derivedImage;
  }

  return getArticleFallbackImageSrc();
}

function getExistingHomeArticleImageSrc(article, section) {
  const src = getArticleImageSrc(article, section);
  return imageSourceExists(src) ? src : getArticleFallbackImageSrc();
}

function imageSourceExists(src) {
  const value = String(src || '').trim();
  if (!value) return false;
  if (/^(?:https?:)?\/\//i.test(value) || /^data:/i.test(value)) return true;
  const rel = normalizeRepoPath(value.startsWith('/') ? value.slice(1) : value);
  const trackedFiles = getTrackedFileSet();
  if (trackedFiles) return trackedFiles.has(rel);
  return fs.existsSync(path.join(root, rel));
}

function getTrackedFileSet() {
  if (trackedFileSet !== undefined) return trackedFileSet;
  try {
    trackedFileSet = new Set(
      execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
        .split(/\r?\n/)
        .filter(Boolean)
        .map(normalizeRepoPath)
    );
  } catch {
    trackedFileSet = null;
  }
  return trackedFileSet;
}

function normalizeRepoPath(value) {
  return String(value || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

function getArticleImageAlt(article) {
  return firstNonEmpty(
    article.image_alt,
    article.imageAlt,
    article.hero_image_alt,
    article.alt_text,
    article.alt,
    article.title ? `${article.title} のイメージ` : `${SITE_NAME} のイメージ`
  );
}

function isLegacyPlaceholderImage(value) {
  const text = String(value || '');
  return /^\/assets\/images\/[^/]+\/[^/]+\.svg$/i.test(text) || /^\/assets\/img\/placeholders\/[^/]+\.svg$/i.test(text);
}

function isValidContentImageValue(value) {
  const text = String(value ?? '').trim();
  return Boolean(text) && !['#', 'n/a', 'null', 'undefined'].includes(text.toLowerCase());
}

function contentImageValues(value) {
  if (Array.isArray(value)) return value.flatMap(contentImageValues);
  if (value && typeof value === 'object') return Object.values(value).flatMap(contentImageValues);
  if (typeof value === 'string') {
    const text = value.trim();
    if (!isValidContentImageValue(text)) return [];
    if (/^\s*[\[{]/.test(text)) {
      try {
        return contentImageValues(JSON.parse(text));
      } catch {
        return [text];
      }
    }
    return text.split(/[\n,;]/).map((entry) => entry.trim()).filter(isValidContentImageValue);
  }
  return [];
}

function resolveContentImage(item) {
  const source = item || {};
  const candidates = [
    source.image,
    source.image_url,
    source.imageUrl,
    source.image_url_1,
    source.hero_image,
    source.heroImage,
    source.thumbnail,
    source.thumbnail_url,
    source.og_image,
    source.images
  ];
  return candidates.flatMap(contentImageValues).find((src) => !isLegacyPlaceholderImage(src)) || DEFAULT_IMAGE;
}

function readWebpDimensions(buffer) {
  if (buffer.subarray(0, 4).toString('ascii') !== 'RIFF' || buffer.subarray(8, 12).toString('ascii') !== 'WEBP') return null;
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const type = buffer.subarray(offset, offset + 4).toString('ascii');
    const size = buffer.readUInt32LE(offset + 4);
    const data = offset + 8;
    if (type === 'VP8X' && data + 10 <= buffer.length) {
      const width = buffer[data + 4] | (buffer[data + 5] << 8) | (buffer[data + 6] << 16);
      const height = buffer[data + 7] | (buffer[data + 8] << 8) | (buffer[data + 9] << 16);
      return { width: width + 1, height: height + 1 };
    }
    if (type === 'VP8 ' && data + 10 <= buffer.length) {
      return { width: buffer.readUInt16LE(data + 6) & 0x3fff, height: buffer.readUInt16LE(data + 8) & 0x3fff };
    }
    if (type === 'VP8L' && data + 5 <= buffer.length) {
      const bits = buffer.readUInt32LE(data + 1);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    offset = data + size + (size % 2);
  }
  return null;
}

function contentImageDimensionAttributes(src, className) {
  if (!/^\/assets\/(?:img|images)\//.test(String(src)) || !String(src).endsWith('.webp')) return '';
  let dimensions = contentImageDimensions.get(src);
  if (dimensions === undefined) {
    const localPath = path.join(root, String(src).replace(/^\/+/, ''));
    try {
      dimensions = readWebpDimensions(fs.readFileSync(localPath));
    } catch {
      dimensions = null;
    }
    contentImageDimensions.set(src, dimensions);
  }
  if (!dimensions?.width || !dimensions?.height) return '';

  let attributes = ` width="${dimensions.width}" height="${dimensions.height}"`;
  const variants = [480, 768]
    .map((width) => {
      const variantSrc = String(src).replace(/\.webp$/i, `-${width}w.webp`);
      const variantPath = path.join(root, variantSrc.replace(/^\/+/, ''));
      try {
        if (!fs.existsSync(variantPath)) return null;
        const variant = readWebpDimensions(fs.readFileSync(variantPath));
        if (!variant?.width) return null;
        return { src: variantSrc, width: variant.width };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  try {
    if (variants.length) {
      const sizes = /bread-card-image/.test(className)
        ? '(max-width: 600px) calc(100vw - 64px), (max-width: 900px) 44vw, 420px'
        : /article-card-image|home-card-image/.test(className)
        ? '(max-width: 760px) calc(100vw - 32px), (max-width: 1120px) 50vw, 320px'
        : '(max-width: 760px) calc(100vw - 32px), min(960px, 100vw - 64px)';
      const candidates = [...variants, { src, width: dimensions.width }]
        .sort((left, right) => left.width - right.width)
        .map((candidate) => `${escapeAttribute(candidate.src)} ${candidate.width}w`)
        .join(', ');
      attributes += ` srcset="${candidates}" sizes="${sizes}"`;
    }
  } catch {
    // A missing optional responsive variant must not block content generation.
  }
  return attributes;
}

function renderArticleImageAttributes(src, alt, className, loading = 'lazy') {
  const fallback = getArticleFallbackImageSrc();
  const safeSrc = isValidContentImageValue(src) ? src : fallback;
  const onError = `if(this.dataset.fallbackSrc&&this.getAttribute('src')!==this.dataset.fallbackSrc){this.onerror=null;this.src=this.dataset.fallbackSrc;this.classList.add('is-fallback-image');}`;
  const dimensionAttributes = contentImageDimensionAttributes(safeSrc, className);
  return `src="${escapeAttribute(safeSrc)}" alt="${escapeAttribute(alt)}" class="${escapeAttribute(className)}"${dimensionAttributes} loading="${escapeAttribute(loading)}" decoding="async" data-fallback-src="${escapeAttribute(fallback)}" onerror="${escapeAttribute(onError)}"`;
}

function getArticleThumbnailSrc(src) {
  const thumbnail = src.replace(/\.webp$/, '-480w.webp');
  return thumbnail !== src && fs.existsSync(path.join(root, trimLeadingSlash(thumbnail))) ? thumbnail : src;
}

function renderCardMedia(item, section, { decorative = false, src = getArticleImageSrc(item, section) } = {}) {
  const alt = decorative ? '' : getArticleImageAlt(item);
  return `<div class="article-card-media card-media"><img ${renderArticleImageAttributes(src, alt, 'article-card-image')}></div>`;
}

function renderArticleHeroMedia(type, item) {
  const src = getArticleImageSrc(item, type);
  const alt = getArticleImageAlt(item);
  const photoCredit = renderArticlePhotoCredit(src, { compact: item.slug === CHRISTMAS_FOOD_GUIDE });
  const captionParts = [
    item.image_caption,
    !photoCredit && item.image_credit ? `Credit: ${item.image_credit}` : ''
  ].filter(Boolean);
  const caption = captionParts.length || photoCredit
    ? `\n  <figcaption class="article-image-caption">${captionParts.map((part) => escapeHtml(part).replaceAll('J-Connect編集部撮影', '<strong class="article-editorial-photo-credit">J-Connect編集部撮影</strong>')).join(' / ')}${photoCredit}</figcaption>`
    : '';

  return `<figure class="article-hero-media">
  <div class="article-hero-frame"${renderArticleHeroFrameAttributes(item)}>
    <img ${renderArticleImageAttributes(src, alt, 'article-hero-image', 'eager')}>
  </div>${caption}
</figure>`;
}

function renderArticlePhotoCredit(src, { compact = false } = {}) {
  const credit = articlePhotoCredits.get(src);
  if (!credit) return '';
  const author = credit.author_url
    ? `<a href="${escapeAttribute(credit.author_url)}">${escapeHtml(credit.author)}</a>`
    : escapeHtml(credit.author);
  if (credit.credit_format === 'author-license-source') {
    return `<span class="article-photo-credit">${author} / <a href="${escapeAttribute(credit.license_url)}">${escapeHtml(credit.license)}</a> (via <a href="${escapeAttribute(credit.source_url)}">${escapeHtml(credit.source_name)}</a>) ／ 加工：${escapeHtml(credit.modifications)}</span>`;
  }
  if (compact) {
    const { sourceLabel, edits } = compactPhotoCredit(credit);
    const source = `<a href="${escapeAttribute(credit.source_url)}">${escapeHtml(sourceLabel)}</a>`;
    const license = `<a href="${escapeAttribute(credit.license_url)}">${escapeHtml(credit.license)}</a>`;
    return `<span class="article-photo-credit article-photo-credit--compact">${source}${edits ? ` · ${license} · ${escapeHtml(edits)}` : ''}</span>`;
  }
  return `<span class="article-photo-credit">出典：<a href="${escapeAttribute(credit.source_url)}">${escapeHtml(credit.source_name)}</a> ／ 作者：${author} ／ 利用条件：<a href="${escapeAttribute(credit.license_url)}">${escapeHtml(credit.license)}</a> ／ 加工：${escapeHtml(credit.modifications)}</span>`;
}

function uniqueArray(values) {
  return [...new Set(toArray(values))];
}

function formatLearnGermanMeta(field, value) {
  const labels = learnGermanLabels[field] || {};
  return toArray(value).map((entry) => labels[entry] || entry).join(' / ');
}

function normalizeSources(value) {
  if (!Array.isArray(value)) return [];
  return value.map((source) => {
    if (typeof source === 'string') {
      return { title: source, url: source };
    }

    return {
      title: source?.title || source?.name || source?.url || '',
      url: source?.url || '',
      ...(source?.group ? { group: source.group } : {})
    };
  }).filter((source) => source.title || source.url);
}

function normalizeReview(item) {
  const reviewed = item.review?.last_reviewed_at || item.last_verified || item.updated_at || item.published_at || '';
  return {
    status: item.review?.status || (reviewed ? 'reviewed' : 'pending'),
    reviewed_by: item.review?.reviewed_by || `${SITE_NAME} editorial`,
    last_reviewed_at: reviewed,
    next_review_due: item.review?.next_review_due || ''
  };
}

function compareDateDesc(a, b) {
  return String(b || '').localeCompare(String(a || ''));
}

function formatDateJa(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return value || '';
  return `${Number(match[2])}月${Number(match[3])}日`;
}

function absoluteUrl(url) {
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

function isCanonicalJaUrl(url) {
  const absolute = absoluteUrl(url);
  return absolute === `${SITE_ORIGIN}${PRIMARY_JA_PATH}` || absolute.startsWith(`${SITE_ORIGIN}${PRIMARY_JA_PATH}`);
}

function isSitemapCanonicalUrl(url) {
  return isCanonicalJaUrl(url);
}

function indent(value, spaces) {
  const prefix = ' '.repeat(spaces);
  return String(value || '').split('\n').map((line) => line ? `${prefix}${line}` : line).join('\n');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, '&#096;');
}

function escapeJsonForHtml(value) {
  return JSON.stringify(value, (_key, data) => data === undefined ? undefined : data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

main();
