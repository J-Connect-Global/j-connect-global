(() => {
  // Keep old scope links usable alongside the archive anchors.
  if (document.querySelector('[data-news-hub]') && !location.hash) {
    const section = new URLSearchParams(location.search).get('section');
    if (section === 'events') document.getElementById('events').scrollIntoView();
  }

  const form = document.querySelector('[data-destination-filter]');
  if (!form) return;
  const cards = [...document.querySelectorAll('[data-destination]')];
  const fields = ['region', 'theme', 'duration'];
  const container = document.getElementById('destination-results');
  const buttons = [...document.querySelectorAll('[data-jc-view-target="destination-results"] [data-view-mode]')];
  let mode = 'list';

  function restore() {
    const params = new URLSearchParams(location.search);
    for (const field of fields) {
      const select = form.elements[field];
      const raw = params.get(field);
      // Old links for German destinations still open the domestic collection.
      const value = field === 'region' && ['nrw', 'domestic'].includes(raw) ? 'germany' : raw;
      select.value = [...select.options].some(option => option.value === value) ? value : '';
    }
    const matches = cards.filter(card => fields.every(field => {
      const value = form.elements[field].value;
      return !value || card.dataset[field].split(' ').includes(value);
    }));
    const visible = new Set(matches);
    cards.forEach(card => { card.hidden = !visible.has(card); });
    document.querySelector('[data-destination-empty]').hidden = matches.length > 0;
    document.querySelector('[data-destination-count]').textContent = document.documentElement.lang === 'en'
      ? `${matches.length} ${matches.length === 1 ? 'result' : 'results'}`
      : matches.length + '件';
    mode = window.JConnectListViews.normalize(params.get('view'), 'list');
    window.JConnectListViews.apply(container, mode, buttons);
    if (location.hash === '#edition-credits') document.getElementById('edition-credits')?.setAttribute('open', '');
  }

  function apply() {
    const url = new URL(location.href);
    for (const field of fields) {
      const value = form.elements[field].value;
      if (value) url.searchParams.set(field, value);
      else url.searchParams.delete(field);
    }
    url.searchParams.delete('show');
    if (mode === 'list') url.searchParams.delete('view');
    else url.searchParams.set('view', mode);
    history.replaceState(history.state, '', url);
    restore();
  }

  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  form.addEventListener('change', apply);
  buttons.forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.viewMode;
    apply();
  }));
  document.querySelector('[data-destination-reset]').addEventListener('click', () => {
    form.reset();
    apply();
    form.elements.region.focus();
  });
  window.addEventListener('pageshow', restore);
  window.addEventListener('hashchange', restore);
  window.addEventListener('popstate', restore);
  restore();
})();
