(() => {
  const view = document.querySelector('[data-home-view]');
  const nav = document.querySelector('.header-subnav');
  if (!view || !nav) return;
  if (new URLSearchParams(location.search).get('home') === 'appearance') {
    const main = view.closest('main');
    const title = document.documentElement.lang === 'en' ? 'Appearance' : '見た目の設定';
    const heading = document.createElement('header');
    heading.className = 'jc-pillar-heading';
    const h1 = document.createElement('h1');
    h1.className = 'jc-pillar-title';
    h1.textContent = title;
    heading.append(h1);
    const panel = document.createElement('div');
    panel.dataset.appearancePanel = '';
    document.title = title + ' | J-Connect Germany';
    main.classList.replace('home-editorial', 'jcr-appearance-page');
    main.replaceChildren(heading, panel);
    import('/assets/js/appearance/settings.mjs').then(({ mountAppearance }) => mountAppearance(panel));
    return;
  }
  const panels = [...view.querySelectorAll('[data-home-panel]')];
  const views = ['featured', 'weekly', 'guide'];

  function showView() {
    const requested = new URLSearchParams(location.search).get('home');
    const selected = views.includes(requested)
      ? requested : 'featured';
    view.dataset.homeView = selected;
    panels.forEach(panel => {
      panel.inert = !panel.dataset.homePanel.split(' ').includes(selected);
    });
  }

  nav.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || link.pathname !== location.pathname ||
        !views.includes(new URL(link.href).searchParams.get('home')) || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    event.preventDefault();
    if (link.href !== location.href) history.pushState(history.state, '', link.href);
    showView();
    window.dispatchEvent(new Event('jconnect:header-filter'));
  });
  window.addEventListener('popstate', showView);
  showView();
})();
