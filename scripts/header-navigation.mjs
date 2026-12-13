import fs from 'node:fs';

const base = '/germany/ja/';
const travelPath = base + 'living/travel/';
const registry = name => JSON.parse(fs.readFileSync(new URL('../content/registry/' + name + '.json', import.meta.url), 'utf8'));
const byUrl = name => new Map(registry(name).map(item => [item.url, item]));
const living = byUrl('living');
const events = byUrl('events');
const language = byUrl('learn-german');

const primary = [
  ['home', '', '🏠', 'ホーム', 'Home'],
  ['events', 'events/', '📰', 'ニュース', 'News'],
  ['living', 'living/', '🧭', '暮らし', 'Living'],
  ['community', 'community/', '📌', '掲示板', 'Community'],
  ['learn-german', 'learn-german/', '💬', 'ドイツ語', 'German'],
  ['jobs', 'jobs/', '💼', '求人', 'Jobs']
];

const livingGroups = {
  admin: ['役所・滞在', '行政・滞在', '交通・車', '仕事'],
  housing: ['住まい'],
  money: ['お金・税金', '仕事・お金', 'お金・契約', '暮らし・買い物'],
  family: ['家族・子育て', '医療・健康'],
  culture: ['季節・文化']
};
const livingList = key => 'living/?category=' + encodeURIComponent(livingGroups[key].join(',')) + '#columns';
const newsList = key => 'events/' + (key ? '?news_category=' + key : '') + '#news';
const communityList = type => 'community/?post_type=' + encodeURIComponent(type);
const secondary = {
  home: [
    ['featured', '?home=featured', '特集', 'Features'],
    ['weekly', '?home=weekly', '今週の注目', 'This week'],
    ['guide', '?home=guide', 'サイト案内', 'Site guide']
  ],
  events: [
    ['latest', newsList(), '最新', 'Latest'],
    ['admin', newsList('admin'), '制度', 'Rules'],
    ['transport', newsList('transport'), '交通', 'Transport'],
    ['economy', newsList('economy'), '経済', 'Economy'],
    ['politics', newsList('politics'), '政治', 'Politics'],
    ['community', newsList('community'), '地域', 'Local']
  ],
  living: [
    ['admin', livingList('admin'), '手続き', 'Admin'],
    ['housing', livingList('housing'), '住まい', 'Housing'],
    ['money', livingList('money'), '家計', 'Money'],
    ['family', livingList('family'), '家族・医療', 'Family & health'],
    ['travel', 'living/travel/', '観光・行事', 'Trips & events'],
    ['culture', livingList('culture'), '文化', 'Culture']
  ],
  community: [
    ['売ります', communityList('売ります'), '売ります', 'For sale'],
    ['譲ります', communityList('譲ります'), '譲ります', 'Giveaways'],
    ['買います', communityList('買います'), '買います', 'Buying'],
    ['探しています', communityList('探しています'), '探す', 'Wanted'],
    ['質問', communityList('質問'), '質問', 'Questions'],
    ['友達募集,イベント', communityList('友達募集,イベント'), '交流', 'Meetups']
  ],
  'learn-german': [
    ['audio', 'learn-german/conversations/', '音声会話', 'Audio'],
    ['flashcards', 'learn-german/flashcards/', '単語カード', 'Flashcards'],
    ['ai', 'tools/conversation/', 'AI会話', 'AI chat'],
    ['courses', 'learn-german/#learning-routes', 'コース', 'Courses'],
    ['articles', 'learn-german/#phrase-library', '記事', 'Articles']
  ],
  jobs: [
    ['list', 'jobs/#job-listings', '求人一覧', 'Listings'],
    ['guide', 'jobs/guide/', '応募ガイド', 'Application guide'],
    ['posting', 'jobs/posting/', '求人掲載', 'Post a job']
  ]
};

export const headerNewsLabels = Object.fromEntries(secondary.events.slice(1).map(([key, , label]) => [key, label]));

export const headerEnglishLabels = new Map([
  ...primary.map(([, , , ja, en]) => [ja, en]),
  ...Object.values(secondary).flat().map(([, , ja, en]) => [ja, en]),
  ['主要ナビゲーション', 'Main navigation'],
  ['カテゴリ内ナビゲーション', 'Section navigation']
]);

export function isTravelUrl(url) {
  return url.startsWith(travelPath) || living.get(url)?.category === '観光';
}

export function headerNewsTopic(item) {
  if (!item) return 'latest';
  const subject = [item.title, item.category, ...(item.tags || [])].join(' ');
  // Classify by the subject of the story. Related themes may also be
  // tagged by the existing news filter.
  if (/政治・社会|ドイツ政治|選挙|AfD/.test(subject)) return 'politics';
  if (/制度改正|制度変更|保険改革案|住宅手当改正案/.test(subject)) return 'admin';
  if (/交通・車|Deutschlandticket|Deutsche Bahn|鉄道旅行|航空券|観光船/i.test(subject)) return 'transport';
  if (/物価|インフレ|失業率|労働市場|ドイツ経済|GDP/.test(subject)) return 'economy';
  if (/規則|ルール|改革|税金|手続き|近代化法|全日保育|社会保険|健康保険料|専門医予約|定期接種|放送負担金/.test(subject)) return 'admin';
  if (/NRW|Düsseldorf|Köln|地域|ワールドカップ|警報訓練|熱波/i.test(subject)) return 'community';
  return 'latest';
}

function activeSection(url, pillar, postType) {
  const event = events.get(url);
  if (isTravelUrl(url) || event && (!event.content_type || event.content_type === 'event')) return ['living', 'travel'];
  if (url.startsWith(base + 'tools/conversation/')) return ['learn-german', 'ai'];
  if (pillar === 'about') return ['home', 'guide'];
  if (pillar === 'home') return ['home', 'featured'];
  if (event?.content_type === 'column') return ['living', 'culture'];
  if (pillar === 'events') return ['events', headerNewsTopic(event)];
  if (pillar === 'living') {
    const routeGroup = { housing: 'housing', family: 'family', health: 'family', money: 'money', residence: 'admin', work: 'admin', 'new-arrival': 'admin', return: 'admin' };
    const route = url.split('/')[4];
    const group = Object.keys(livingGroups).find(key => livingGroups[key].includes(living.get(url)?.category));
    return ['living', group || routeGroup[route] || ({ medical: 'family', shopping: 'money', eat: 'culture' })[url.split('/')[3]]];
  }
  if (pillar === 'learn-german') {
    const destination = secondary[pillar].find(([, target]) => url === base + target);
    const kind = language.get(url)?.content_type;
    return ['learn-german', destination?.[0] || (kind && (kind === 'route' ? 'courses' : 'articles'))];
  }
  if (pillar === 'jobs') {
    const destination = secondary.jobs.find(([, target]) => url === base + target);
    return ['jobs', destination?.[0] || (url.endsWith('/for-employers/') ? 'posting' : 'list')];
  }
  if (pillar === 'community') {
    const item = postType && secondary.community.find(([types]) => types.split(',').includes(postType));
    return ['community', item?.[0]];
  }
  return [];
}

export function renderNavigation(url, pillar, postType) {
  const [category, section] = activeSection(url, pillar, postType);
  const marker = current => current ? ` class="active" aria-current="${current}"` : '';
  const row = primary.map(([id, path, emoji, label]) => {
    const current = id === category && (url === base + path ? 'page' : 'location');
    return `<a href="${base + path}"${marker(current)}><span class="header-nav-icon" aria-hidden="true">${emoji}</span><span data-nav-label>${label}</span></a>`;
  }).join('\n      ');
  const links = secondary[category || 'home'].map(([id, path, label]) =>
    `<a href="${base + path}"${marker(id === section && 'location')}>${label}</a>`
  ).join('\n      ');
  return `<div class="header-navigation">
    <nav class="header-nav" aria-label="主要ナビゲーション">
      ${row}
    </nav>
  </div>
  <div class="header-secondary">
    <nav class="header-subnav" aria-label="カテゴリ内ナビゲーション">
      ${links}
    </nav>
  </div>`;
}

export function headerNavigation(currentUrl, activePillar) {
  const isTravel = isTravelUrl(currentUrl);
  const marker = ' class="active" aria-current="location"';
  return {
    active_living: activePillar === 'living' && !isTravel ? marker : '',
    active_travel: isTravel ? marker : '',
    navigation: renderNavigation(currentUrl, activePillar)
  };
}
