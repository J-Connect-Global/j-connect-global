(() => {
  const hub = document.querySelector('[data-living-hub]');
  if (!hub) return;
  const form = hub.querySelector('form');
  const { q, topic, audience, region, tag, sort, saved } = form.elements;
  const grid = hub.querySelector('[data-living-results]');
  const more = hub.querySelector('[data-life-more]');
  const status = hub.querySelector('[data-living-count]');
  const empty = hub.querySelector('[data-living-empty]');
  const sidebar = hub.querySelector('.life-sidebar');
  const narrow = matchMedia('(max-width: 759px)');
  const filterToggle = form.querySelector('.life-mobile-filters');
  const views = Array.from(form.querySelectorAll('[data-living-view]'));
  const topicPatterns = {
    '留学生': /学生|ワーキングホリデー|留学|大学|Ausbildung/i,
    '働く人': /仕事|雇用|労働|年金|失業|就職|就労|給与|会社員|赴任|ミニジョブ/i,
    '家族・子育て': /子育て|Kita|育児|妊娠|出産|家族|子連れ|子ども|学校|保育|Kindergeld/i
  };
  const regionPatterns = {
    'NRW': /NRW|ノルトライン|デュッセルドルフ|ケルン|アーヘン|エッセン|ボン/,
    'ベルリン': /ベルリン/,
    'バイエルン': /バイエルン|ミュンヘン/,
    'ハンブルク': /ハンブルク/
  };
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
    const topics = `${fields.search || ''} ${title} ${fields.category} ${tags.join(' ')}`;
    const matching = patterns => Object.keys(patterns).filter(key => patterns[key].test(topics));
    return { node, link, title, url: link.getAttribute('href').replace('/germany/en/', '/germany/ja/'), category: fields.category, tags, published: fields.published, text, audience: matching(topicPatterns), region: matching(regionPatterns) };
  });
  const tagCounts = new Map();
  cards.forEach(card => new Set(card.tags).forEach(value => tagCounts.set(value, (tagCounts.get(value) || 0) + 1)));
  function addOptions(select, values) {
    for (const value of [...new Set(values)].sort((a, b) => displayLabel(a).localeCompare(displayLabel(b), english ? 'en' : 'ja'))) select.add(new Option(displayLabel(value), value));
  }
  const allTopics = [...new Set(cards.map(card => card.category))];
  const groups = [...document.querySelectorAll('.header-subnav a')].flatMap(link => {
    const url = new URL(link.href);
    const value = url.searchParams.get('category') || (url.pathname.endsWith('/living/travel/') ? '観光' : '');
    return value ? [value.split(',')] : [];
  });
  const allTopicsLabel = topic.options[0].textContent;
  let categories = [];
  let archive;
  import('/assets/js/life-archives.mjs').then(module => {
    archive = module.mountLivingArchives(hub);
    archive.show(categories);
  });
  function readCategory(params) {
    const selected = (params.get('category') || '').split(',').filter(value => allTopics.includes(value));
    const legacy = selected.length === 1 && groups.find(group => group.length > 1 && group.includes(selected[0]));
    categories = legacy || selected;
    topic.replaceChildren(new Option(allTopicsLabel, ''));
    addOptions(topic, categories.length ? categories : allTopics.filter(value => value !== '観光'));
    topic.value = params.get('topic') || (legacy ? selected[0] : '');
    if (topic.selectedIndex === -1) topic.value = '';
    topic.closest('label').hidden = topic.options.length <= 2;
  }
  addOptions(audience, cards.flatMap(card => card.audience));
  addOptions(region, cards.flatMap(card => card.region));
  addOptions(tag, [...tagCounts.keys()].filter(value => tagCounts.get(value) >= 3));
  for (const group of sidebar.querySelectorAll('[data-life-shortcuts]')) {
    const select = form.elements[group.dataset.lifeShortcuts];
    const keys = [...select.options].map(option => option.value).filter(Boolean);
    for (const value of [...keys.filter(key => [...select.options].some(option => option.value === key)), '']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = displayLabel(value) || (english ? 'All' : 'すべて');
      button.dataset.shortcut = select.name;
      button.value = value;
      group.append(button);
    }
  }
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
  const pageSize = () => narrow.matches ? 12 : 6;
  let limit = pageSize();
  function readLocation() {
    const params = new URLSearchParams(location.search);
    readCategory(params);
    for (const field of [q, audience, region, tag, sort]) field.value = params.get(field.name) || '';
    saved.checked = params.get('saved') === '1';
    mode = window.JConnectListViews.normalize(params.get('view') || readStorage('jconnectLivingColumnView'), 'list');
    limit = Math.max(pageSize(), Number(history.state?.livingLimit) || 0);
  }
  function writeLocation(method = 'replaceState') {
    const url = new URL(location.href);
    for (const field of [q, topic, audience, region, tag, sort]) {
      if (field.value) url.searchParams.set(field.name, field.value); else url.searchParams.delete(field.name);
    }
    if (categories.length) url.searchParams.set('category', categories.join(','));
    else url.searchParams.delete('category');
    if (saved.checked) url.searchParams.set('saved', '1'); else url.searchParams.delete('saved');
    if (mode !== 'list') url.searchParams.set('view', mode); else url.searchParams.delete('view');
    if (url.href !== location.href || method === 'replaceState') history[method]({ ...history.state, livingLimit: limit }, '', url);
    window.dispatchEvent(new Event('jconnect:header-filter'));
  }
  function show() {
    const words = q.value.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    const order = sort.value ? [...cards].sort((a, b) => (sort.value === 'oldest' ? 1 : -1) * a.published.localeCompare(b.published)) : cards;
    let matched = 0;
    order.forEach((card, index) => {
      if (grid.children[index] !== card.node) grid.insertBefore(card.node, grid.children[index]);
      const kept = bookmarks.has(card.url);
      const visible = words.every(word => card.text.includes(word)) && (categories.length ? categories.includes(card.category) : card.category !== '観光')
        && (!topic.value || card.category === topic.value)
        && (!tag.value || card.tags.includes(tag.value)) && (!audience.value || card.audience.includes(audience.value))
        && (!region.value || card.region.includes(region.value)) && (!saved.checked || kept);
      if (visible) matched += 1;
      card.node.hidden = !visible || matched > limit;
      const button = card.node.querySelector('[data-living-save]');
      button.textContent = kept ? '★' : '☆';
      button.setAttribute('aria-pressed', String(kept));
      button.setAttribute('aria-label', english ? `${kept ? 'Remove bookmark' : 'Save'}: ${card.title}` : `${kept ? '保存を解除' : '保存'}：${card.title}`);
    });
    const hasFilter = !!(q.value || categories.length || topic.value || tag.value || audience.value || region.value || saved.checked);
    status.textContent = hasFilter ? (english ? `${matched} ${matched === 1 ? 'article' : 'articles'} found` : `${matched}件の記事が見つかりました`) : '';
    empty.hidden = matched !== 0;
    more.hidden = matched <= limit;
    more.textContent = english ? `Show more (${Math.max(0, matched - limit)} remaining)` : `もっと見る（残り${Math.max(0, matched - limit)}件）`;
    hub.dataset.view = mode;
    window.JConnectListViews.apply(grid, mode, views, button => button.dataset.livingView);
    sidebar.hidden = mode !== 'list' || categories.length > 0;
    archive?.show(categories);
    hub.toggleAttribute('data-category-selected', categories.length > 0);
    sidebar.querySelectorAll('[data-shortcut]').forEach(button => button.setAttribute('aria-pressed', String(form.elements[button.dataset.shortcut].value === button.value)));
    const filtered = [topic, audience, region].some(field => field.value);
    filterToggle.textContent = english ? (filtered ? 'Filters (active)' : 'Filters') : `絞り込み${filtered ? '（選択中）' : ''}`;
  }
  function apply(method = 'replaceState') { limit = pageSize(); writeLocation(method); show(); }
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  q.addEventListener('input', () => apply());
  form.addEventListener('change', event => apply(event.target === topic ? 'pushState' : 'replaceState'));
  views.forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.livingView;
    writeStorage('jconnectLivingColumnView', mode);
    writeLocation(); show();
  }));
  sidebar.addEventListener('click', event => {
    const button = event.target.closest('[data-shortcut]');
    if (button) { const field = form.elements[button.dataset.shortcut]; field.value = button.value; apply(); }
  });
  for (const reset of hub.querySelectorAll('[data-living-reset]')) reset.addEventListener('click', () => { form.reset(); apply(); });
  filterToggle.addEventListener('click', () => filterToggle.setAttribute('aria-expanded', String(filterToggle.getAttribute('aria-expanded') !== 'true')));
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
  more.addEventListener('click', () => {
    const previous = new Set([...grid.children].filter(node => !node.hidden));
    limit += pageSize(); writeLocation(); show();
    const firstNew = [...grid.children].find(node => !node.hidden && !previous.has(node));
    if (firstNew) firstNew.querySelector('a').focus({ preventScroll: true });
  });
  narrow.addEventListener('change', () => { limit = pageSize(); show(); });
  window.addEventListener('pageshow', () => { bookmarks = readBookmarks(); readLocation(); show(); });
  window.addEventListener('storage', event => { if (event.key === 'jconnectLivingSavedArticles') { bookmarks = readBookmarks(); show(); } });
  window.addEventListener('jcr-personal-changed', () => {
    const stored = readBookmarks();
    if (stored.size !== bookmarks.size || [...stored].some(url => !bookmarks.has(url))) { bookmarks = stored; show(); }
  });
  for (const event of ['popstate', 'jconnect:header-filter']) {
    window.addEventListener(event, () => { readLocation(); show(); });
  }
  readLocation(); show();
})();
