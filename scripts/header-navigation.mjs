const travelPath = '/germany/ja/living/travel/';

export function headerNavigation(currentUrl, activePillar) {
  const isTravel = currentUrl.startsWith(travelPath);
  const marker = ' class="active" aria-current="location"';
  return {
    active_living: activePillar === 'living' && !isTravel ? marker : '',
    active_travel: isTravel ? marker : ''
  };
}
