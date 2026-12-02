const travelPath = '/germany/ja/living/travel/';

export function headerNavigation(currentUrl, activePillar) {
  const isTravel = currentUrl.startsWith(travelPath);
  const marker = ' class="active" aria-current="location"';
  return {
    active_living: activePillar === 'living' && !isTravel ? marker : '',
    active_travel: isTravel ? marker : '',
    home_mobile_nav: currentUrl === '/germany/ja/' ? `
  <nav class="header-quick-nav" aria-label="カテゴリへのショートカット">
    <a href="/germany/ja/" aria-current="page">ホーム</a>
    <a href="/germany/ja/living/">生活・手続き</a>
    <a href="/germany/ja/living/travel/">観光・旅行</a>
    <a href="/germany/ja/events/">ニュース・イベント</a>
  </nav>` : ''
  };
}
