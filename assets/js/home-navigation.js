(() => {
  const view = document.querySelector('[data-home-view]');
  const nav = document.querySelector('.header-subnav');
  if (!view || !nav) return;
  const panels = [...view.querySelectorAll('[data-home-panel]')];
  const links = [...nav.querySelectorAll('a')];

  function showView() {
    const requested = new URLSearchParams(location.search).get('home');
    const selected = links.some(link => new URL(link.href).searchParams.get('home') === requested)
      ? requested : 'featured';
    view.dataset.homeView = selected;
    panels.forEach(panel => {
      panel.inert = !panel.dataset.homePanel.split(' ').includes(selected);
    });
  }

  nav.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || link.pathname !== location.pathname || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    event.preventDefault();
    if (link.href !== location.href) history.pushState(history.state, '', link.href);
    showView();
    window.dispatchEvent(new Event('jconnect:header-filter'));
  });
  window.addEventListener('popstate', showView);
  showView();
})();
