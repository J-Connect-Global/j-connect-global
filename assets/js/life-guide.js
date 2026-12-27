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
  const kinds = english
    ? { event: 'Event', column: 'Column', guide: 'Guide' }
    : { event: 'イベント', column: 'コラム', guide: 'ガイド' };
  const normalize = value => value.normalize('NFKC').toLowerCase();
  const cards = Array.from(grid.children, node => {
    const link = node.querySelector('a.life-card-link');
    const title = link.getAttribute('aria-label') || link.querySelector('h3').textContent;
    link.setAttribute('aria-label', title);
    const fields = node.dataset;
    const tags = fields.tags.split(/\s+/).filter(Boolean);
    const kind = kinds[fields.kind] || kinds.guide;
    const topic = fields.kind === 'guide' ? displayLabel(fields.category) : kind;
    const text = normalize([title, node.querySelector('p').textContent, fields.search,
      displayLabel(fields.category), kind, ...tags, ...tags.map(displayLabel)].join(' '));
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'life-save';
    save.dataset.livingSave = '';
    save.dataset.jcrBookmark = link.pathname;
    save.setAttribute('aria-pressed', 'false');
    save.setAttribute('aria-label', english ? 'Save this article' : '記事を保存する');
    save.textContent = '☆';
    node.append(save);
    // The archive date is the original publication date, never a batch edit date.
    const date = fields.published;
    const time = document.createElement('time');
    time.className = 'life-list-date';
    time.dateTime = date;
    time.textContent = date;
    const category = document.createElement('span');
    category.className = 'life-list-category';
    category.textContent = topic;
    link.querySelector('.life-card-copy').prepend(time, category);
    return { node, category: fields.category, date, text };
  });
  listViews.initializeCards(grid);
  const generated = document.querySelector('[data-generated-images]');
  generated?.closest('details').addEventListener('toggle', () => {
    for (const image of grid.querySelectorAll('img[data-ai]')) {
      const row = document.createElement('li');
      row.textContent = image.alt;
      generated.append(row);
    }
  }, { once: true });
  const allTopics = new Set(cards.map(card => card.category));
  const ribbonGroups = () => [...document.querySelectorAll('.header-subnav a')].flatMap(link => {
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
  let mode = 'list';
  function readLocation() {
    const params = new URLSearchParams(location.search);
    const selected = (params.get('category') || '').split(',').filter(value => allTopics.has(value));
    const legacy = selected.length === 1 && ribbonGroups().find(group => group.length > 1 && group.includes(selected[0]));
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
  function reset() {
    q.value = '';
    period.value = 'all';
    apply();
  }
  const topics = listViews.topicFilters(q, [
    ['住民登録', 'Anmeldung'], ['賃貸', 'Renting'], ['健康保険', 'Health insurance'],
    ['Kita', 'Kita'], ['パン', 'Bread'], ['週末', 'Weekend'], ['デュッセルドルフ', 'Düsseldorf']
  ], reset);
  function show() {
    const words = normalize(q.value.trim()).split(/\s+/).filter(Boolean);
    const available = [];
    let matched = 0;
    let total = 0;
    for (const card of cards) {
      const inCategory = !categories.length || categories.includes(card.category);
      if (inCategory) total += 1;
      const eligible = inCategory && listViews.matchesPeriod(card.date, period.value);
      if (eligible) available.push(card.text);
      const visible = eligible && words.every(word => card.text.includes(word));
      if (visible) matched += 1;
      card.node.hidden = !visible;
    }
    topics(term => {
      const parts = normalize(term).split(/\s+/);
      return available.some(text => parts.every(part => text.includes(part)));
    }, words.length > 0 || period.value !== 'all', matched > 0);
    status.textContent = listViews.resultCount(total, matched);
    grid.hidden = matched === 0;
    empty.hidden = matched !== 0;
    hub.dataset.view = mode;
    listViews.apply(grid, mode, views, button => button.dataset.livingView);
    archive?.show(categories);
  }
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  q.addEventListener('input', apply);
  period.addEventListener('change', apply);
  empty.querySelector('[data-living-reset]').addEventListener('click', () => {
    reset();
    q.focus();
  });
  views.forEach(button => button.addEventListener('click', () => listViews.setPreference(button.dataset.livingView)));
  for (const event of ['pageshow', 'popstate', 'jconnect:header-filter']) {
    window.addEventListener(event, () => { readLocation(); show(); });
  }
  readLocation();
  listViews.watchPreference(preference => { mode = preference; show(); });
})();
