import fs from 'node:fs';
const travelPath = '/germany/ja/living/travel/';
const travelArticles = new Set(JSON.parse(fs.readFileSync(new URL('../content/registry/living.json', import.meta.url), 'utf8'))
  .filter(item => item.category === '観光').map(item => item.url));

export function isTravelUrl(url) {
  return url.startsWith(travelPath) || travelArticles.has(url);
}

export function headerNavigation(currentUrl, activePillar) {
  const isTravel = isTravelUrl(currentUrl);
  const marker = ' class="active" aria-current="location"';
  return {
    active_living: activePillar === 'living' && !isTravel ? marker : '',
    active_travel: isTravel ? marker : ''
  };
}
