(() => {
  const tabs = [...document.querySelectorAll('[data-news-scope]')];
  if (tabs.length) {
    const groups = {
      news: ['#hub-latest-news', '#news'],
      events: ['#hub-featured-events', '#events', '.edition-feature'],
      columns: ['#columns']
    };
    const modeFromUrl = () => {
      const mode = new URLSearchParams(location.search).get('section');
      return ['news', 'events'].includes(mode) ? mode : 'all';
    };
    function showScope(mode) {
      tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.newsScope === mode)));
      for (const [group, selectors] of Object.entries(groups)) {
        const hidden = mode !== 'all' && group !== mode;
        for (const selector of selectors) document.querySelector(selector).hidden = hidden;
      }
      document.querySelector('.edition-news-sections').classList.toggle('is-focused', mode !== 'all');
    }
    function selectScope(mode) {
      const url = new URL(location.href);
      if (mode === 'all') url.searchParams.delete('section');
      else url.searchParams.set('section', mode);
      url.hash = '';
      history.replaceState(history.state, '', url);
      showScope(mode);
    }
    function restore() {
      const mode = modeFromUrl();
      const id = location.hash.slice(1);
      const group = id === 'life-updates' ? 'news' : id;
      // A section link can be followed from any tab, including from the archive navigation.
      showScope(mode !== 'all' && Object.hasOwn(groups, group) && mode !== group ? 'all' : mode);
      if (id === 'edition-credits') document.getElementById(id).open = true;
    }
    tabs.forEach(tab => tab.addEventListener('click', () => selectScope(tab.dataset.newsScope)));
    window.addEventListener('hashchange', restore);
    window.addEventListener('pageshow', restore);
    restore();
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
