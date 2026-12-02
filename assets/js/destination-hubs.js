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
  const more = document.querySelector('[data-destination-more]');
  const mobile = window.matchMedia('(max-width:740px)');
  function restore() {
    const params = new URLSearchParams(location.search);
    for (const field of fields) {
      const select = form.elements[field];
      const value = params.get(field);
      select.value = [...select.options].some(option => option.value === value) ? value : '';
    }
    const matches = cards.filter(card => fields.every(field => {
      const value = form.elements[field].value;
      return !value || card.dataset[field].split(' ').includes(value);
    }));
    const limit = params.get('show') === 'all' ? Infinity : mobile.matches ? 4 : 6;
    const visible = new Set(matches.slice(0, limit));
    cards.forEach(card => { card.hidden = !visible.has(card); });
    document.querySelector('[data-destination-empty]').hidden = matches.length > 0;
    document.querySelector('[data-destination-count]').textContent = matches.length + '件';
    more.hidden = matches.length <= limit;
    if (location.hash === '#edition-credits') document.getElementById('edition-credits')?.setAttribute('open', '');
  }
  function apply(showAll) {
    const url = new URL(location.href);
    for (const field of fields) {
      const value = form.elements[field].value;
      if (value) url.searchParams.set(field, value);
      else url.searchParams.delete(field);
    }
    if (showAll) url.searchParams.set('show', 'all');
    else url.searchParams.delete('show');
    history.replaceState(history.state, '', url);
    restore();
  }
  form.addEventListener('submit', event => { event.preventDefault(); apply(false); });
  more.addEventListener('click', () => apply(true));
  document.querySelector('[data-destination-reset]').addEventListener('click', () => {
    form.reset();
    apply(false);
    form.elements.region.focus();
  });
  window.addEventListener('pageshow', restore);
  window.addEventListener('hashchange', restore);
  mobile.addEventListener('change', restore);
  restore();
})();
