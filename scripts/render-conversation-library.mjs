export const CONVERSATION_LIBRARY_URL = '/germany/ja/learn-german/conversations/';

const filters = [
  ['medical', '病院・薬局', ['medical', 'pharmacy']],
  ['administration', '役所・手続き', ['administration', 'anmeldung']],
  ['shopping', '買い物・外食', ['shopping']],
  ['housing', '住まい', ['housing', 'landlord']],
  ['family', '子育て・学校', ['kita', 'school', 'parenting']],
  ['finance', '銀行・保険', ['bank', 'insurance']],
  ['work', '職場', ['work', 'business-email']],
  ['travel', '旅行・交通', ['travel', 'transport', 'hotel']],
  ['phone', '電話・予約', ['phone', 'appointment']]
];

const icon = (path) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const gridIcon = icon('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>');
const playerIcon = icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18m4-13h4m-4 4h4m-4 4h4"/>');
const playIcon = icon('<path d="m8 5 12 7-12 7V5Z"/>');

export function renderConversationLibrary(conversations, page, { themeInit, header, footer, siteName, origin, escape: esc }) {
  const title = `${page.title} | ${siteName}`;
  const canonical = `${origin}${page.url}`;
  const image = `${origin}/assets/img/placeholders/jconnect-default-card-og.jpg`;
  const levels = [...new Set(conversations.flatMap(item => item.levels))].sort();
  const cards = conversations.map(item => {
    const matching = filters.filter(([, , tags]) => tags.some(tag => item.situations.includes(tag)));
    const visual = `<div class="conversation-library-pair"><img class="conversation-library-cover" src="${esc(item.image)}" alt="${esc(item.title)}の場面" loading="lazy" decoding="async" width="480" height="270"${item.imageSrcset ? ` srcset="${esc(item.imageSrcset)}" sizes="(max-width: 760px) calc(100vw - 24px), (max-width: 1020px) 50vw, 430px"` : ''}></div>`;
    return `<article class="conversation-library-card" data-conversation-id="${esc(item.id)}" data-source="${esc(item.sourceUrl)}" data-index="${item.index}" data-category="${esc(matching.map(([key]) => key).join(' '))}" data-level="${esc(item.levels.join(' '))}" data-search="${esc([item.title, item.sourceTitle, item.category, ...item.ownRoles, ...item.otherRoles, item.searchText].join(' '))}">
  <a class="conversation-library-card-link" href="${esc(item.sourceLink)}" data-open-conversation>
    ${visual}
    <div class="conversation-library-card-body"><div class="conversation-library-meta"><span class="conversation-library-level">${esc(item.levels.join(' / ') || '全レベル')}</span><span>${esc(item.category)}</span></div><h2>${esc(item.title)}</h2><p>${esc(item.otherRoles.join('・'))} ↔ ${esc(item.ownRoles.join('・'))} · ${item.variantCount}パターン · ${item.turns}フレーズ</p></div>
  </a>
  <div class="conversation-library-actions"><button type="button" data-preview-conversation disabled aria-pressed="false">${playIcon}<span>聞く</span></button><button type="button" data-open-conversation disabled>会話を開く <span aria-hidden="true">›</span></button></div>
  <a class="conversation-library-card-source" href="${esc(item.sourceLink)}">掲載記事：${esc(item.sourceTitle)} <span aria-hidden="true">›</span></a>
</article>`;
  }).join('\n');
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${themeInit}
  <script src="/assets/js/site-identity.js"></script>
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(page.description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="alternate" hreflang="ja" href="${esc(canonical)}">
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(page.description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(image)}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(siteName)}">
  <meta property="og:locale" content="ja_JP">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(page.description)}">
  <meta name="twitter:image" content="${esc(image)}">
  <link rel="icon" type="image/png" href="/assets/images/brand/favicon.png">
  <link rel="stylesheet" href="/assets/css/site.css">
  <link rel="stylesheet" href="/assets/css/ja-header-footer.css?v=editorial-20261202">
  <link rel="stylesheet" href="/assets/css/jconnect-ui.css">
  <link rel="stylesheet" href="/assets/css/cookie-consent.css">
  <link rel="stylesheet" href="/assets/css/learn-german-article.css?v=20261203-practice-variants">
  <link rel="stylesheet" href="/assets/css/learn-german-roleplay.css?v=20261203-practice-variants">
  <link rel="stylesheet" href="/assets/css/learn-german-conversations.css?v=20261203-practice-variants">
  <script src="/assets/js/cookie-consent.js" defer></script>
</head>
<body>
${header}
<main id="main-content" tabindex="-1" class="conversation-library" data-conversation-library data-view="gallery">
  <nav class="conversation-library-crumb" aria-label="パンくずリスト"><a href="/germany/ja/">ホーム</a> › <a href="/germany/ja/learn-german/">ドイツ語・学び</a> › 実践会話</nav>
  <header class="conversation-library-heading"><div><h1>ドイツ語 実践会話ライブラリ</h1><p>${conversations.length}の生活場面・${conversations.reduce((total, item) => total + item.variantCount, 0)}の会話セットを音声と日本語訳で練習しましょう。</p></div><div class="conversation-library-total"><strong>${conversations.length}</strong><span>会話シーン</span></div></header>
  <section class="conversation-library-controls" aria-label="会話を探す">
    <div class="conversation-library-fields"><label class="conversation-library-search">会話を検索<input type="search" data-conversation-search placeholder="病院、予約、Termin など" disabled></label><label>場面<select data-conversation-category disabled><option value="">すべての場面</option>${filters.filter(([, , tags]) => conversations.some(item => tags.some(tag => item.situations.includes(tag)))).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label><label>レベル<select data-conversation-level disabled><option value="">すべてのレベル</option>${levels.map(level => `<option>${esc(level)}</option>`).join('')}</select></label></div>
    <div class="conversation-library-control-bottom"><p data-conversation-count role="status">${conversations.length} 件の会話</p><div class="conversation-library-views" role="group" aria-label="表示形式"><button type="button" data-view-button="gallery" aria-pressed="true" disabled>${gridIcon}カード一覧</button><button type="button" data-view-button="player" aria-pressed="false" disabled>${playerIcon}学習ビュー</button></div></div>
  </section>
  <div class="conversation-library-layout">
    <section class="conversation-library-list" aria-label="会話一覧">${cards}<p class="conversation-library-empty" data-conversation-empty hidden>該当する会話がありません。検索条件を変更してください。</p></section>
    <section class="conversation-library-selection" data-player-container hidden aria-label="会話プレーヤー"><div class="conversation-library-player-header"><div><p data-player-meta class="conversation-library-meta"></p><h2 data-player-title tabindex="-1">会話を選ぶ</h2></div><a data-player-source hidden>元の記事を読む ›</a></div><p data-player-status role="status" hidden></p><div class="article-body conversation-library-player" data-conversation-player></div><button type="button" class="conversation-library-back" data-back-to-list>カード一覧に戻る</button></section>
  </div>
  <p class="conversation-library-credit">カード画像：掲載記事の写真・AI生成の場面イメージ。会話人物写真：AI生成。</p>
  <nav class="conversation-library-next" aria-label="さらにドイツ語を学ぶ"><a href="/germany/ja/tools/conversation/"><strong>AI会話練習</strong><span>自分の言葉で話してみる ›</span></a><a href="/germany/ja/learn-german/flashcards/?deck=all-levels-4000"><strong>ドイツ語単語カード</strong><span>語彙と例文を復習する ›</span></a></nav>
</main>
${footer}
  <script src="/assets/js/common.js"></script>
  <script src="/assets/js/main.js"></script>
  <script src="/assets/audio/de/catalog.js?v=20261203-roleplay" defer></script>
  <script src="/assets/js/german-audio.js?v=20261203-roleplay" defer></script>
  <script src="/assets/js/learn-german-article.js?v=20261203-practice-variants" defer></script>
  <script src="/assets/js/learn-german-conversations.js" defer></script>
</body>
</html>
`;
}
