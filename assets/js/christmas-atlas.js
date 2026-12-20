(() => {
  const cards = document.getElementById('christmas-atlas-cards');
  const toggle = document.querySelector('[data-jc-view-target="christmas-atlas-cards"]');
  const buttons = [...toggle.querySelectorAll('[data-view-mode]')];
  for (const button of buttons) {
    button.addEventListener('click', () => window.JConnectListViews.apply(cards, button.dataset.viewMode, buttons));
  }
  toggle.hidden = false;

  let highlighted;
  let timer;
  function highlightTarget() {
    clearTimeout(timer);
    highlighted?.classList.remove('is-highlighted');
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    const card = target?.closest('.christmas-atlas-card');
    if (!card || !cards.contains(card)) return;
    highlighted = card;
    highlighted.classList.add('is-highlighted');
    timer = setTimeout(() => highlighted.classList.remove('is-highlighted'), 800);
  }
  window.addEventListener('hashchange', highlightTarget);
  document.querySelector('.christmas-atlas-map-panel').addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link?.getAttribute('href') === location.hash) highlightTarget();
  });
  highlightTarget();
})();
