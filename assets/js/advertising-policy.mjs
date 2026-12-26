// Shared by the build, private manager and browser. Only public, contextual data.
export const FAMILY_CATEGORY = '家族・子育て';
export const AD_ORIGIN = 'https://j-connect-global.com';
export const AD_SIZES = Object.freeze({ desktop: [728, 90], mobile: [320, 100] });
export const AD_SLOTS = ['family-list', 'family-article'];
const slugPattern = /^[a-z0-9][a-z0-9-]{0,79}$/;
const creativePattern = /^\/assets\/img\/advertising\/[a-z0-9][a-z0-9-]{0,99}\.(?:webp|png|jpe?g)$/;
const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const keys = (value, wanted, label) => {
  if (!value || Array.isArray(value) || typeof value !== 'object' ||
      Object.keys(value).sort().join(',') !== wanted.slice().sort().join(',')) throw new Error('Invalid ' + label + ' fields');
};
function isText(value, max) { return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max && !/[\x00-\x1f\x7f]/.test(value); }
function validDate(value) {
  if (typeof value !== 'string' || !datePattern.test(value)) return false;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) && d.toISOString().replace('.000Z','Z') === value.replace('.000Z','Z');
}
function list(values, predicate, label, min = 0) {
  if (!Array.isArray(values) || values.length < min || new Set(values).size !== values.length || !values.every(predicate)) throw new Error('Invalid ' + label);
}
export function familySlugs(registry) {
  return registry.filter(item => item.published === true && item.status === 'published' && item.hub_visible === true && item.category === FAMILY_CATEGORY)
    .map(item => item.slug).filter(slug => slugPattern.test(slug)).sort();
}
export function validateConfig(config, allowedSlugs) {
  keys(config, ['schemaVersion','house','campaigns','approval'], 'configuration');
  if (config.schemaVersion !== 1) throw new Error('Unknown ad configuration schema');
  keys(config.house, ['enabled','list','articleSlugs'], 'house');
  if (typeof config.house.enabled !== 'boolean' || typeof config.house.list !== 'boolean') throw new Error('Invalid house state');
  const admissible = slug => typeof slug === 'string' && allowedSlugs.includes(slug);
  list(config.house.articleSlugs, admissible, 'house article scope');
  if (!Array.isArray(config.campaigns)) throw new Error('Campaigns must be an array');
  if (config.approval !== null && (typeof config.approval !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(config.approval))) throw new Error('Invalid signed approval');
  const ids = new Set();
  for (const campaign of config.campaigns) {
    keys(campaign, ['id','enabled','languages','list','articleSlugs','startsAt','endsAt','creatives'], 'campaign');
    if (typeof campaign.id !== 'string' || !slugPattern.test(campaign.id) || ids.has(campaign.id)) throw new Error('Duplicate or invalid campaign ID');
    ids.add(campaign.id);
    if (typeof campaign.enabled !== 'boolean' || typeof campaign.list !== 'boolean') throw new Error('Invalid campaign state');
    list(campaign.languages, lang => ['ja','en'].includes(lang), 'languages', 1);
    list(campaign.articleSlugs, admissible, 'article scope');
    if (!campaign.list && !campaign.articleSlugs.length) throw new Error('Empty campaign scope');
    if (!validDate(campaign.startsAt) || !validDate(campaign.endsAt) || Date.parse(campaign.endsAt) <= Date.parse(campaign.startsAt)) throw new Error('Invalid campaign dates');
    keys(campaign.creatives, campaign.languages, 'creatives');
    for (const lang of campaign.languages) {
      const c = campaign.creatives[lang];
      keys(c, ['desktop','mobile','alt','url'], 'creative');
      if (typeof c.desktop !== 'string' || typeof c.mobile !== 'string' || !creativePattern.test(c.desktop) || !creativePattern.test(c.mobile)) throw new Error('Creative must be a local raster asset');
      if (!isText(c.alt, 180) || !isText(c.url, 1024)) throw new Error('Invalid creative text');
      let url;
      try { url = new URL(c.url); } catch { throw new Error('Invalid landing URL'); }
      if (url.protocol !== 'https:' || url.username || url.password || url.origin === AD_ORIGIN || !url.hostname.includes('.') || /^\d+(?:\.\d+){3}$/.test(url.hostname) || /\.(?:local|localhost|internal|test|invalid)$/.test(url.hostname) || url.port) throw new Error('Invalid HTTPS external destination');
    }
  }
  for (let i=0; i<config.campaigns.length; i++) {
    const a=config.campaigns[i];
    for (const b of config.campaigns.slice(i+1)) {
      if (!a.enabled || !b.enabled || !a.languages.some(lang=>b.languages.includes(lang))) continue;
      const intersects = (a.list && b.list) || a.articleSlugs.some(slug=>b.articleSlugs.includes(slug));
      if (intersects && Date.parse(a.startsAt)<Date.parse(b.endsAt) && Date.parse(b.startsAt)<Date.parse(a.endsAt)) throw new Error('Overlapping enabled campaigns: '+a.id+' / '+b.id);
    }
  }
  return config;
}
export function routeSlot(pathname, search, allowedSlugs) {
  const match = /^\/germany\/(ja|en)\/living\/(?:([a-z0-9-]+)\/)?$/.exec(pathname);
  if (!match) return null;
  const [,lang,slug] = match;
  if (slug) return allowedSlugs.includes(slug) ? {lang, slot:'family-article', slug} : null;
  return new URLSearchParams(search).get('category') === FAMILY_CATEGORY ? {lang, slot:'family-list', slug:null} : null;
}
export function resolveAd(config, route, now = Date.now()) {
  if (!route) return null;
  const fits = c => route.slot === 'family-list' ? c.list : c.articleSlugs.includes(route.slug);
  const campaign = config.campaigns.find(c=>c.enabled && c.languages.includes(route.lang) && fits(c) && Date.parse(c.startsAt)<=now && now<Date.parse(c.endsAt));
  if (campaign) return {type:'paid', id:campaign.id, creative:campaign.creatives[route.lang], endsAt:campaign.endsAt, ...route};
  if (config.house.enabled && fits(config.house)) return {type:'house', id:'house', ...route};
  return null;
}
export function mayMeasure({origin, consent, adConsent, gaLoaded, visible, ownerOptOut = false, ad}) {
  return ownerOptOut === false && origin === AD_ORIGIN && consent === 'accepted' && adConsent === 'accepted' && gaLoaded === true && visible === true && ad?.type === 'paid';
}
