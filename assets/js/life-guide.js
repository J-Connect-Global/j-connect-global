(() => {
  const hub = document.querySelector('[data-living-hub]');
  if (!hub) return;
  const form = hub.querySelector('form');
  const { q, period } = form.elements;
  const grid = hub.querySelector('[data-living-results]');
  const status = hub.querySelector('[data-living-count]');
  const empty = hub.querySelector('[data-living-empty]');
  const views = Array.from(form.querySelectorAll('[data-living-view]'));
  const listViews = window.JConnectListViews;
  const english = document.documentElement.lang === 'en';
  const labels = {
    '住民登録': 'Address registration', '初渡独': 'New arrivals', '引っ越し': 'Moving home',
    '賃貸': 'Renting', 'デュッセルドルフ': 'Düsseldorf', '健康保険': 'Health insurance', '医療': 'Healthcare',
    '買い物': 'Shopping', '年末年始': 'Christmas and New Year', 'クリスマス': 'Christmas',
    '子連れ': 'With children', 'スーパー': 'Supermarkets', '本帰国': 'Returning to Japan',
    '出生届': 'Birth registration', '国籍留保': 'Retaining Japanese nationality', '出産': 'Childbirth',
    '税金': 'Tax', 'かかりつけ医': 'Family doctors', '2026年': '2026', '2027年': '2027',
    '滞在許可': 'Residence permits', 'ビザ': 'Visas', '外国人局': 'Immigration office',
    'ドイツ就職': 'Finding a job', 'アルバイト': 'Part-time jobs', '解約': 'Ending contracts',
    '社会保険': 'Social insurance', '育児給付': 'Parental allowance', '児童手当': 'Child benefit',
    '子育て': 'Raising children', '在留届': 'Japanese consular registration', '年金': 'Pensions',
    '仕事': 'Work', '役所・滞在': 'Authorities and residence', '行政・滞在': 'Administration and residence',
    '季節・文化': 'Seasons and culture', '医療・健康': 'Health and healthcare',
    '家族・子育て': 'Families and children', '仕事・お金': 'Work and money', '交通・車': 'Transport and driving',
    '観光': 'Travel', '暮らし・買い物': 'Daily life and shopping', 'お金・税金': 'Money and tax', '住まい': 'Housing',
    '留学生': 'International students', '働く人': 'Working people', 'ベルリン': 'Berlin',
    'バイエルン': 'Bavaria', 'ハンブルク': 'Hamburg'
  };
  const displayLabel = value => english ? (labels[value] || value) : value;
  const cards = Array.from(grid.children, node => {
    const link = node.querySelector('a.life-card-link');
    const title = link.getAttribute('aria-label');
    const fields = node.dataset;
    const tags = fields.tags.split(/\s+/).filter(Boolean);
    const text = `${title} ${node.querySelector('p').textContent} ${fields.search || ''} ${displayLabel(fields.category)} ${tags.map(displayLabel).join(' ')}`.normalize('NFKC').toLowerCase();
    const date = fields.updated || fields.published;
    const time = document.createElement('time');
    time.className = 'life-list-date';
    time.dateTime = date;
    time.textContent = date;
    const category = document.createElement('span');
    category.className = 'life-list-category';
    category.textContent = displayLabel(fields.category);
    link.querySelector('.life-card-copy').prepend(time, category);
    return { node, title, url: link.getAttribute('href').replace('/germany/en/', '/germany/ja/'), category: fields.category, date, text };
  });
  const allTopics = new Set(cards.map(card => card.category));
  const groups = [...document.querySelectorAll('.header-subnav a')].flatMap(link => {
    const url = new URL(link.href);
    const value = url.searchParams.get('category') || (url.pathname.endsWith('/living/travel/') ? '観光' : '');
    return value ? [value.split(',')] : [];
  });
  let categories = [];
  let archive;
  import('/assets/js/life-archives.mjs').then(module => {
    archive = module.mountLivingArchives(hub);
    archive.show(categories);
  });
  function readStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function writeStorage(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ }
  }
  function readBookmarks() {
    try { if (window.JConnectBookmarks) return new Set(window.JConnectBookmarks.savedPaths());
      if (localStorage.getItem('jcr:owner')) return new Set();
      const values = JSON.parse(readStorage('jconnectLivingSavedArticles')); return new Set(Array.isArray(values) ? values : []); } catch { return new Set(); }
  }
  let bookmarks = readBookmarks();
  let mode = 'list';
  function readLocation() {
    const params = new URLSearchParams(location.search);
    const selected = (params.get('category') || '').split(',').filter(value => allTopics.has(value));
    const legacy = selected.length === 1 && groups.find(group => group.length > 1 && group.includes(selected[0]));
    categories = legacy || selected;
    q.value = params.get('q') || '';
    const requestedPeriod = params.get('period');
    period.value = [...period.options].some(option => option.value === requestedPeriod) ? requestedPeriod : 'all';
  }
  function apply() {
    const url = new URL(location.href);
    if (q.value.trim()) url.searchParams.set('q', q.value.trim()); else url.searchParams.delete('q');
    if (period.value !== 'all') url.searchParams.set('period', period.value); else url.searchParams.delete('period');
    for (const key of ['topic', 'audience', 'region', 'tag', 'sort', 'saved', 'view']) url.searchParams.delete(key);
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    show();
  }
  function show() {
    const words = q.value.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    let matched = 0;
    let total = 0;
    for (const card of cards) {
      const inCategory = categories.length ? categories.includes(card.category) : card.category !== '観光';
      if (inCategory) total += 1;
      const visible = inCategory && words.every(word => card.text.includes(word))
        && listViews.matchesPeriod(card.date, period.value);
      if (visible) matched += 1;
      card.node.hidden = !visible;
      const kept = bookmarks.has(card.url);
      const button = card.node.querySelector('[data-living-save]');
      button.textContent = kept ? '★' : '☆';
      button.setAttribute('aria-pressed', String(kept));
      button.setAttribute('aria-label', english ? `${kept ? 'Remove bookmark' : 'Save'}: ${card.title}` : `${kept ? '保存を解除' : '保存'}：${card.title}`);
    }
    status.textContent = listViews.resultCount(total, matched);
    empty.hidden = matched !== 0;
    hub.dataset.view = mode;
    listViews.apply(grid, mode, views, button => button.dataset.livingView);
    archive?.show(categories);
  }
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  q.addEventListener('input', apply);
  period.addEventListener('change', apply);
  views.forEach(button => button.addEventListener('click', () => listViews.setPreference(button.dataset.livingView)));
  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-living-save]');
    if (!button) return;
    const { url } = cards.find(card => card.node === button.closest('[data-living-card]'));
    bookmarks = readBookmarks();
    if (window.JConnectBookmarks) { window.JConnectBookmarks.setSaved(url, !bookmarks.has(url)); return; }
    if (readStorage('jcr:owner')) return;
    if (bookmarks.has(url)) bookmarks.delete(url); else bookmarks.add(url);
    writeStorage('jconnectLivingSavedArticles', JSON.stringify([...bookmarks])); show();
    window.dispatchEvent(new Event('jcr-personal-changed'));
  });
  window.addEventListener('pageshow', () => { bookmarks = readBookmarks(); readLocation(); show(); });
  window.addEventListener('storage', event => { if (event.key === 'jconnectLivingSavedArticles') { bookmarks = readBookmarks(); show(); } });
  window.addEventListener('jcr-personal-changed', () => {
    const stored = readBookmarks();
    if (stored.size !== bookmarks.size || [...stored].some(url => !bookmarks.has(url))) { bookmarks = stored; show(); }
  });
  for (const event of ['popstate', 'jconnect:header-filter']) {
    window.addEventListener(event, () => { readLocation(); show(); });
  }
  readLocation();
  listViews.watchPreference(preference => { mode = preference; show(); });
})();
