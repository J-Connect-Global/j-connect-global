/* J-Connect reader tools. Guest storage and optional account sync share these entry points. */
(async () => {
  'use strict';
  if (window.__jcReaderTools) return;
  window.__jcReaderTools = true;
  const MY_URL = "/germany/en/my/";
  const isEnglish = document.documentElement.lang === 'en';
  const store = await import('/assets/js/my-sync-store.js');
  const {SAVED: SAVED_KEY, TASKS: TASKS_KEY} = store;
  const {bookmarkPath, directoryBookmarkPath} = await import('/assets/js/bookmark-paths.js');
  const sections = {
    events: isEnglish ? 'German news' : "German news",
    living: isEnglish ? 'Living in Germany' : "Living in Germany",
    community: isEnglish ? 'Community board' : "Community board",
    jobs: isEnglish ? 'Jobs in Germany' : "Jobs in Germany",
    'learn-german': isEnglish ? 'German learning' : "German learning"
  };
  const CONSENT_KEY = 'jcChatWidgetConsent';
  const QUOTA_KEY = 'jcChatWidgetQuota';
  const MAX_DAILY = 30;
  const BOOKMARK = '☆';
  const BOOKMARKED = '★';
  let aiPromise;
  const bookmarkSources = new Map();

  function node(tag, attrs = {}, text) {
    const result = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => result.setAttribute(key, value));
    if (text !== undefined) result.textContent = text;
    return result;
  }
  function button(text, className = 'jcr-secondary') { return node('button', { type: 'button', class: className }, text); }
  function read(key, fallback) { try { return key === SAVED_KEY || key === TASKS_KEY ? store.readItems(key) : JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
  function write(key, value) { try { if (key === SAVED_KEY || key === TASKS_KEY) store.writeItems(key, value); else localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
  function validatedArticlePath(value) {
    try {
      const url = new URL(value, location.origin);
      if (url.origin !== location.origin && url.origin !== 'https://j-connect-global.com') return '';
      if (!/^\/germany\/(?:ja|en)\/(living|events|learn-german)\/.+\/$/.test(url.pathname)) return '';
      return url.pathname;
    } catch { return ''; }
  }
  function localArticlePath(value) {
    return validatedArticlePath(value).replace(/^(\/germany\/)en\//, '$1ja/');
  }
  function savedPaths(paths = read(SAVED_KEY, [])) {
    return Array.isArray(paths) ? [...new Set(paths.map(value => bookmarkPath(value, location.origin)).filter(Boolean))] : [];
  }
  function displayArticlePath(path) {
    return isEnglish ? path.replace(/^\/germany\/ja\//, '/germany/en/') : path;
  }
  function notifyChanged() { window.dispatchEvent(new Event('jcr-personal-changed')); }
  function setSaved(value, keep) {
    const path = bookmarkPath(value, location.origin);
    if (!path) return false;
    const paths = new Set(savedPaths());
    if (keep) paths.add(path); else paths.delete(path);
    const ok = write(SAVED_KEY, [...paths]);
    if (ok) notifyChanged();
    return ok;
  }
  function cleanTask(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id || typeof raw.title !== 'string' || !raw.title.trim()) return null;
    return { id: raw.id.slice(0, 100), title: raw.title.trim().slice(0, 150), url: typeof raw.url === 'string' ? localArticlePath(raw.url) : '', due: typeof raw.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.due) && !Number.isNaN(Date.parse(raw.due)) ? raw.due : '', done: raw.done === true };
  }
  function tasks(raw = read(TASKS_KEY, [])) {
    if (!Array.isArray(raw)) return [];
    return raw.map(cleanTask).filter(Boolean);
  }
  function migrateDirectoryBookmarks() {
    for (const [section, key] of Object.entries({
      community: 'ngg-community-saved-posts', jobs: 'jconnect:germany:jobs:saved'
    })) {
      try {
        const ids = JSON.parse(localStorage.getItem(key));
        if (!Array.isArray(ids)) continue;
        const paths = ids.filter(id => typeof id === 'string' || typeof id === 'number')
          .map(id => directoryBookmarkPath(section, String(id))).filter(Boolean);
        if (paths.length) store.seedBookmarks(paths);
        localStorage.removeItem(key);
      } catch { /* Leave the legacy data available for a later retry. */ }
    }
  }
  function bookmarkSection(path) {
    // Events and columns retain their original URLs but belong to Living.
    if (/^\/germany\/(?:ja|en)\/events\/(?!news\/)/.test(path)) return 'living';
    return path.split('/')[3];
  }
  function loadBookmarkSource(url) {
    if (!bookmarkSources.has(url)) {
      bookmarkSources.set(url, fetch(url).then(response => {
        if (!response.ok) throw new Error('Bookmark source unavailable');
        return response.json();
      }).then(data => Array.isArray(data) ? data : data.items || [])
        .catch(() => { bookmarkSources.delete(url); return []; }));
    }
    return bookmarkSources.get(url);
  }
  async function bookmarkIndex(paths) {
    const selected = new Set(paths.map(bookmarkSection));
    const sources = [];
    if (['events','living','learn-german'].some(section => selected.has(section))) {
      const file = isEnglish ? 'search-index-en.json' : 'search-index.json';
      sources.push(loadBookmarkSource('/assets/data/' + file).then(items =>
        items.map(item => [bookmarkPath(item.url, location.origin), item])));
    }
    for (const [section, file] of Object.entries({community:'community/posts', jobs:'jobs/jobs'})) {
      if (!selected.has(section)) continue;
      sources.push(loadBookmarkSource('/assets/data/' + file + '.json').then(items => items.map(item => [
        directoryBookmarkPath(section, String(item.id ?? item.post_id ?? item.job_id ?? '')),
        {
          url: item.detail_url,
          title: item.title || item.position_title,
          category: item.category1 || item.company_name,
          description: item.summary,
          image: item.image_url || item.logo_url
        }
      ])));
    }
    return new Map((await Promise.all(sources)).flat().filter(([path]) => path));
  }
  function bookmarkTitle(path, item) {
    return item?.title || new URL(path, location.origin).searchParams.get('id') || path.split('/').filter(Boolean).pop();
  }
  function articleThumbnail(item, className = 'jcr-article-thumbnail') {
    if (typeof item?.image !== 'string' || !/^\/assets\/(?:img|images)\//.test(item.image)) return null;
    const img = node('img', { class: className, src: item.image, alt: '', loading: 'lazy', decoding: 'async', width: '120', height: '80' });
    img.addEventListener('error', () => img.remove(), { once: true });
    return img;
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = node('script', { src });
      script.onload = resolve; script.onerror = reject; document.head.append(script);
    });
  }
  function getAI() {
    if (window.JCAI) return Promise.resolve(window.JCAI);
    if (!aiPromise) aiPromise = (window.JCONNECT_DATA_SOURCES ? Promise.resolve() : loadScript('/assets/js/data-sources.js'))
      .then(() => window.JCAI ? null : loadScript("/assets/js/en/jc-ai-tools.js?v=20261209-topic-recall"))
      .then(() => window.JCAI).catch(error => { aiPromise = null; throw error; });
    return aiPromise;
  }
  function consented() { try { return localStorage.getItem(CONSENT_KEY) === 'yes'; } catch { return false; } }
  function withConsent(target, action) {
    if (consented()) { action(); return; }
    const box = node('div', { class: 'jcr-consent' });
    const text = node('p', {}, "Your question will be sent to OpenAI in the United States to generate an answer. Do not include your name, address or other personal details.");
    text.append(' ', node('a', { href: "/germany/en/privacy/#p5" }, "Privacy policy"));
    const allow = button("Agree and use AI", 'jcr-primary');
    allow.addEventListener('click', () => { try { localStorage.setItem(CONSENT_KEY, 'yes'); } catch { /* consent for this request */ } box.remove(); action(); }, { once: true });
    box.append(text, allow); target.replaceChildren(box);
  }
  function claimQuota() {
    const date = new Date();
    const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    const stored = read(QUOTA_KEY, {});
    const count = stored?.d === key && Number.isFinite(stored.n) ? stored.n : 0;
    if (count >= MAX_DAILY) return false;
    write(QUOTA_KEY, { d: key, n: count + 1 });
    return true;
  }
  async function askAI(question, sources) {
    if (!claimQuota()) throw new Error("You have reached today’s AI question limit. Please try again tomorrow.");
    const api = await getAI();
    if (!api) throw new Error("Could not load the AI tool.");
    const response = await api.post('chat', { question, sources, history: [] });
    if (!response?.ok || !response.result?.answer) throw new Error(response?.error || "Could not retrieve the AI answer.");
    return response.result;
  }
  // A model selects articles directly from the complete published article catalogue.
  // Stable per-request numeric IDs avoid trusting model-generated URLs.
  const CATALOG_CHARS = 6700;
  function buildArticleCatalog(items) {
    const byId = [];
    const seen = new Set();
    for (const item of items) {
      const path = localArticlePath(item.url);
      if (!path || !item.title || seen.has(path)) continue;
      seen.add(path);
      byId.push(item);
    }
    const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
    // Fit every title into the existing API's four 7000-character source slots.
    // Prefer full titles plus metadata; only shorten metadata/titles if the catalogue grows.
    const formats = [
      {title: 180, tags: 3, summary: 55},
      {title: 180, tags: 3, summary: 0},
      {title: 110, tags: 2, summary: 0},
      {title: 95, tags: 0, summary: 0},
      {title: 80, tags: 0, summary: 0, compact: true},
      {title: Math.max(12, Math.floor(4 * (CATALOG_CHARS - 200) / Math.max(1, byId.length)) - 9), tags: 0, summary: 0, compact: true}
    ];
    for (const format of formats) {
      const chunks = [];
      let chunk = '';
      for (let i = 0; i < byId.length; i++) {
        const item = byId[i];
        const title = clean(format.compact ? item.jaTitle || item.title : item.title).slice(0, format.title);
        const tags = format.tags ? clean((item.tags || []).slice(0, format.tags).join(' ')).slice(0, 60) : '';
        const summary = format.summary ? clean(item.description).slice(0, format.summary) : '';
        const row = [String(i + 1), 'JC' + String(i + 1).padStart(4,'0'), [title, tags, summary].filter(Boolean).join(' | ')].join('\t');
        if (chunk && chunk.length + row.length + 1 > CATALOG_CHARS) { chunks.push(chunk); chunk = ''; }
        chunk += (chunk ? '\n' : '') + row;
      }
      if (chunk) chunks.push(chunk);
      if (chunks.length && chunks.length <= 4 && chunks.every(text => text.length <= CATALOG_CHARS)) {
        return { byId, sources: chunks.map((text, i) => ({title: 'J-Connect article catalogue ' + (i + 1), url: isEnglish ? '/germany/en/' : "/germany/en/", text})) };
      }
    }
    throw new Error('Article catalogue unavailable or exceeds request capacity');
  }
  // Ask the deployed conversational API a catalogue question it can answer
  // naturally. Accept only explicit catalogue IDs or exact indexed titles.
  function parseCatalogueSelection(value, catalogue) {
    const raw = String(value || '').normalize('NFKC');
    const ids = [];
    for (const match of raw.matchAll(/\bJC[\s-]?(\d{1,6})\b/gi)) ids.push(Number(match[1]));
    if (!ids.length) {
      const match = raw.match(/\[\s*(?:\d+(?:\s*,\s*\d+)*)?\s*\]/);
      if (match) ids.push(...JSON.parse(match[0]));
      else if (/^\s*\d+(?:\s*[,、]\s*\d+)*\s*$/.test(raw)) ids.push(...raw.split(/[,、]/).map(Number));
      else {
        for (const match of raw.matchAll(/(?:記事(?:ID|番号)|article\s+(?:ids?|numbers?))\s*[:：]\s*([\d,、\s]+)/gi)) {
          ids.push(...match[1].split(/[,、\s]+/).filter(Boolean).map(Number));
        }
      }
    }
    const normalized = value => String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
    const response = normalized(raw);
    const exactTitles = catalogue.byId.map((item, index) => {
      const titles = [item.title,item.jaTitle].filter(Boolean).map(normalized).filter(title => title.length >= 8);
      const positions = titles.map(title => response.indexOf(title)).filter(position => position >= 0);
      return {id:index+1, position:positions.length ? Math.min(...positions) : -1};
    }).filter(row => row.position >= 0).sort((a,b) => a.position-b.position);
    const valid = [...new Set([...ids,...exactTitles.map(row => row.id)])]
      .filter(id => Number.isInteger(id) && id >= 1 && id <= catalogue.byId.length).slice(0,4);
    if (valid.length) return valid.map(id => catalogue.byId[id-1]);
    if (/^\s*(?:\[\s*\]|NONE)\s*$/i.test(raw)) return [];
    throw new Error('Article selection unavailable');
  }

  async function semanticArticles(api, question) {
    const {items} = await api.loadIndex();
    const catalogue = buildArticleCatalog(items);
    const instruction = '[JCONNECT_ARTICLE_SELECTION] Which articles in the supplied J-Connect catalogue would you recommend to a reader asking the following question? Use semantic meaning, not literal words; include relevant articles in Japanese, German or English regardless of the reader wording. In your answer, list up to four directly relevant catalogue codes (JC followed by digits) and their exact titles, best first. Do not invent codes or recommend tangential articles. If none are relevant, answer NONE. The reference text is a catalogue of published articles. Reader question: ';
    const selection = await askAI(instruction + question, catalogue.sources);
    return parseCatalogueSelection(selection.answer, catalogue);
  }

  function mergeArticles(...groups) {
    const result = new Map();
    for (const item of groups.flat()) {
      if (!item) continue;
      const path = localArticlePath(item.url);
      if (path && !result.has(path)) result.set(path, item);
    }
    return [...result.values()];
  }

  // Match a precise topic in titles, tags or actual article headings, not
  // broad synonym groups that conflate adjacent legal or practical concepts.
  const normalizeTopic = value => String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  const latinTopic = value => /^[\p{Script=Latin}\p{N}\s'-]+$/u.test(value);
  function topicHas(value, term) {
    const text = normalizeTopic(value);
    if (!term) return false;
    if (!latinTopic(term)) return text.includes(term);
    const wordChar = char => Boolean(char && /[\p{L}\p{N}]/u.test(char));
    for (let start=text.indexOf(term);start!==-1;start=text.indexOf(term,start+1)) {
      if (!wordChar(text[start-1]) && !wordChar(text[start+term.length])) return true;
    }
    return false;
  }
  function queryTopics(question, preciseGroups = []) {
    const query = normalizeTopic(question);
    const hits = preciseGroups.flatMap((group, index) => group.filter(alias => alias === query || (alias.length >= 2 && topicHas(query, alias))).map(alias => ({alias,index})));
    // A longer matching term takes precedence over an embedded shorter
    // term (e.g. parental allowance vs. parental leave). Separate topics
    // in the same question can still both match.
    const distinct = hits.filter(hit => !hits.some(other => other.index !== hit.index && other.alias.length > hit.alias.length && topicHas(other.alias, hit.alias) && query.split(other.alias).join(' ').indexOf(hit.alias) === -1));
    const matched = preciseGroups.filter((group,index) => distinct.some(hit => hit.index === index));
    return { terms: [...new Set([query,...matched.flat()])].filter(Boolean), precise: matched.length > 0 };
  }
  function directArticleMatches(question, items, preciseGroups = [], lexical = items) {
    const {terms, precise} = queryTopics(question, preciseGroups);
    if (!terms.length) return [];
    // Single characters and ubiquitous broad terms should not generate
    // extra incidental heading hits across the entire catalogue.
    const pool = precise || terms[0].length >= 2 ? mergeArticles(lexical, items) : lexical;
    const matches = value => terms.some(term => topicHas(value, term));
    const exactTag = tag => terms.includes(normalizeTopic(tag));
    const titles = pool.filter(item => matches(item.title) || matches(item.jaTitle));
    const tags = pool.filter(item => (item.tags || []).some(exactTag));
    const primary = mergeArticles(titles, tags);
    const headings = terms[0].length >= 3 || precise
      ? pool.filter(item => (item.headings || []).some(matches) || matches(item.jaHeadings))
      : [];
    // An ambiguous/common term is not proof of relevance. Keep the existing
    // lexical/AI ranking for broad queries instead of padding the results.
    if (!precise && primary.length > Math.max(12, Math.ceil(items.length * 0.06))) {
      return [];
    }
    return mergeArticles(primary, precise || headings.length <= 12 ? headings : []).slice(0,12);
  }

  // The useful section of a long guide can be well beyond its first 6000
  // characters. Keep its introduction and the best non-overlapping passages,
  // with the same bounded answer API input as before.
  function relevantArticleExcerpt(text, terms, limit = 6000) {
    const original = String(text || '').trim();
    if (original.length <= limit) return original;
    const lower = original.toLowerCase();
    const needles = [...new Set(terms.map(term => String(term).toLowerCase()).filter(term => term.length >= 2))];
    const candidates = [];
    for (const needle of needles) {
      let count = 0;
      for (let pos=lower.indexOf(needle);pos!==-1 && count<80;pos=lower.indexOf(needle,pos+needle.length),count++) {
        if (pos < 1200) continue;
        if (latinTopic(needle) && (/[\p{L}\p{N}]/u.test(lower[pos-1] || '') || /[\p{L}\p{N}]/u.test(lower[pos+needle.length] || ''))) continue;
        const start = Math.max(1200,pos-260);
        const end = Math.min(original.length,pos+1180);
        const part = lower.slice(start,end);
        const score = needles.reduce((sum,term)=>sum+(topicHas(part,term)?Math.min(term.length,12):0),0);
        candidates.push({start,end,score});
      }
    }
    if (!candidates.length) return original.slice(0,limit);
    const picked = [];
    for (const candidate of candidates.sort((a,b)=>b.score-a.score || a.start-b.start)) {
      if (picked.some(range=>candidate.start<range.end && range.start<candidate.end)) continue;
      picked.push(candidate);
      if (picked.length>=3) break;
    }
    const parts = [original.slice(0,1200),...picked.sort((a,b)=>a.start-b.start).map(range=>original.slice(range.start,range.end))];
    return parts.join('\n\n[...]\n\n').slice(0,limit);
  }

  function answerCandidates(selected, lexical, strong, direct) {
    const anchors = mergeArticles(strong ? [strong] : [], direct);
    if (!selected.length) return (anchors.length ? anchors : lexical).slice(0,4);
    return mergeArticles(anchors.slice(0,2), selected, anchors).slice(0,4);
  }

  function finalArticleResults(found, direct, strong, cited) {
    const confirmed = found.filter(item => cited.has(localArticlePath(item.url)));
    const anchors = mergeArticles(strong ? [strong] : [], direct);
    const supported = mergeArticles(confirmed, anchors);
    return { confirmed, related: (supported.length ? supported : found).slice(0,6) };
  }

  // A conservative independent safety net for known concepts, even if the AI returns no IDs.
  // Only a unique article supported by exact title/tag aliases may be promoted.
  async function strongLocalArticle(api, question) {
    const data = await api.loadIndex();
    const normalize = value => String(value || '').normalize('NFKC').toLowerCase().trim();
    const q = normalize(question);
    const words = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter('ja', {granularity: 'word'}).segment(q)).filter(part => part.isWordLike).map(part => part.segment)
      : q.split(/\s+/);
    function contains(text, term) {
      if (/^[\p{Script=Latin}\p{N}\s'-]+$/u.test(term)) {
        const wordChar = char => Boolean(char && /[\p{L}\p{N}]/u.test(char));
        for (let start = text.indexOf(term); start !== -1; start = text.indexOf(term, start + 1)) {
          if (!wordChar(text[start - 1]) && !wordChar(text[start + term.length])) return true;
        }
        return false;
      }
      return text.includes(term);
    }
    const groups = data.groups.filter(group => group.some(alias => alias.length >= 2 ? contains(q, alias) : words.includes(alias)));
    const matching = new Map();
    for (const group of groups) {
      const anchors = group.filter(alias => alias.length >= 2 ? contains(q, alias) : words.includes(alias));
      const ranked = await api.searchArticles(anchors.sort((a,b) => b.length - a.length)[0], 6, undefined, true);
      for (const item of ranked) {
        const title = normalize([item.title, item.jaTitle].filter(Boolean).join(' '));
        const tags = (item.tags || []).map(normalize);
        if (!group.some(alias => alias.length >= 2 && (contains(title, alias) || tags.includes(alias)))) continue;
        matching.set(localArticlePath(item.url), item);
      }
    }
    return matching.size === 1 ? [...matching.values()][0] : null;
  }

  function renderAnswer(target, answer, title, source) {
    target.replaceChildren(node('h3', {}, title), node('div', { class: 'jcr-answer-text' }, answer));
    if (source) {
      const sources = node('div', { class: 'jcr-explanation-sources' });
      sources.append(
        node('h3', {}, "Sources"),
        node('a', { href: source.url, class: 'jcr-result-title' }, source.title)
      );
      target.append(sources);
    }
    target.append(node('p', { class: 'jcr-muted' }, "This AI-generated information is for guidance. Check official sources for rules and procedures."));
  }
  const bookmarkSelector = '[data-jcr-bookmark]';
  function updateBookmark(control, paths) {
    const path = bookmarkPath(control.dataset.jcrBookmark, location.origin);
    const kept = paths.has(path);
    const compact = control.matches('.jcr-bookmark-compact,.life-save,.news-save,.save-button:not(.inline)');
    const label = kept ? "Remove from saved articles" : "Save this article";
    const section = bookmarkSection(path);
    const directory = section === 'community' || section === 'jobs';
    const action = isEnglish && section === 'community' ? (kept ? 'Remove from saved posts' : 'Save post') : directory ? (kept ? (isEnglish ? 'Remove bookmark' : "Remove bookmark") : (isEnglish ? 'Save to My J-Connect' : "Save to My J-Connect")) : label;
    const icon = node('span', {class:'jcr-bookmark-icon', 'aria-hidden':'true'}, kept ? BOOKMARKED : BOOKMARK);
    control.replaceChildren(icon);
    if (!compact) control.append(' ', kept ? "Saved" : directory ? (isEnglish ? 'Save' : "Save") : "Save article");
    control.setAttribute('aria-pressed', String(kept));
    control.setAttribute('aria-label', action);
    control.title = action;
  }
  function refreshBookmarks() {
    const paths = new Set(savedPaths());
    document.querySelectorAll(bookmarkSelector).forEach(control => updateBookmark(control, paths));
  }
  function syncBookmarkControls() {
    refreshBookmarks();
    // List filters and directory previews insert new cards after the first page render.
    new MutationObserver(records => {
      const added = new Set();
      for (const record of records) for (const element of record.addedNodes) {
        if (element.nodeType !== Node.ELEMENT_NODE) continue;
        if (element.matches(bookmarkSelector)) added.add(element);
        element.querySelectorAll(bookmarkSelector).forEach(control => added.add(control));
      }
      if (!added.size) return;
      const paths = new Set(savedPaths());
      added.forEach(control => updateBookmark(control, paths));
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', event => {
      const control = event.target.closest?.(bookmarkSelector);
      if (!control) return;
      const path = bookmarkPath(control.dataset.jcrBookmark, location.origin);
      if (!setSaved(path, !savedPaths().includes(path))) control.title = isEnglish ? 'Could not save this bookmark' : "Could not save this bookmark";
    });
    window.addEventListener('jcr-personal-changed', refreshBookmarks);
    window.addEventListener('storage', refreshBookmarks);
    window.addEventListener('pageshow', refreshBookmarks);
  }
  function bookmarkControl(path, compact = false) {
    const control = button('', compact ? 'jcr-bookmark jcr-bookmark-compact' : 'jcr-bookmark');
    control.dataset.jcrBookmark = path;
    updateBookmark(control, new Set(savedPaths()));
    return control;
  }
  function resultCard(item, cited) {
    const row = node('article', { class: 'jcr-result' });
    const info = node('div', { class: 'jcr-result-copy' });
    if (cited) info.append(node('span', { class: 'jcr-cited' }, "Source used in the answer"));
    const path = localArticlePath(item.url);
    info.append(node('a', { href: displayArticlePath(path), class: 'jcr-result-title' }, item.title));
    if (item.description) info.append(node('p', {}, item.description));
    const thumbnail = articleThumbnail(item);
    if (thumbnail) row.append(thumbnail);
    row.append(info, bookmarkControl(path, true));
    return row;
  }
  function savedArticleRow(url, item, onRemove) {
    const row = node('article', { class: 'jcr-saved-row' });
    const thumbnail = articleThumbnail(item);
    if (thumbnail) row.append(thumbnail);
    const info = node('div', { class: 'jcr-saved-copy' });
    if (item?.category) info.append(node('span', { class: 'jcr-saved-category' }, item.category));
    const title = bookmarkTitle(url, item);
    const destination = item?.url && bookmarkPath(item.url, location.origin) === url ? item.url : url;
    info.append(node('a', { href: displayArticlePath(destination) }, title));
    row.append(info);
    const remove = button("Delete", 'jcr-remove');
    remove.setAttribute('aria-label', isEnglish ? `Remove ${title} from bookmarks` : `${title}の保存を解除`);
    remove.addEventListener('click', () => onRemove(url));
    row.append(remove);
    return row;
  }
  function initHeaderBookmarks() {
    const actions = document.querySelector('.site-header .header-actions');
    if (!actions || actions.querySelector('[data-jcr-header-bookmarks]')) return;
    const trigger = button('', 'jcr-header-bookmarks');
    trigger.dataset.jcrHeaderBookmarks = 'true';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'jcr-header-bookmark-panel');
    const icon = node('span', { 'aria-hidden': 'true' }, '★');
    const count = node('span', { class: 'jcr-header-bookmark-count', 'aria-hidden': 'true' });
    trigger.append(icon, count);
    const panel = node('section', { class: 'jcr-header-bookmark-panel', id: 'jcr-header-bookmark-panel', role: 'dialog', 'aria-label': isEnglish ? 'Bookmarks' : "Bookmarks", hidden: '' });
    const header = node('header'); header.append(node('h2', {}, isEnglish ? 'Bookmarks' : "Bookmarks"));
    const close = button('×', 'jcr-dialog-close'); close.setAttribute('aria-label', "Close saved articles"); header.append(close);
    const list = node('div', { class: 'jcr-header-bookmark-list', 'aria-live': 'polite' });
    panel.append(header, list, node('a', { href: MY_URL, class: 'jcr-primary jcr-header-my-link' }, "Manage in My J-Connect ›"));
    (actions.querySelector('[data-theme-toggle]') || actions.firstChild)?.before(trigger);
    if (!trigger.isConnected) actions.append(trigger);
    document.body.append(panel);
    let index = new Map();
    function render() {
      const entries = savedPaths();
      trigger.setAttribute('aria-label', isEnglish ? `Open bookmarks (${entries.length})` : `ブックマークを開く（${entries.length}件）`);
      trigger.title = isEnglish ? 'Bookmarks' : "Bookmarks"; count.textContent = entries.length ? String(Math.min(entries.length, 99)) : ''; count.hidden = !entries.length;
      if (panel.hidden) return;
      list.replaceChildren();
      if (!entries.length) list.append(node('p', { class: 'jcr-empty' }, isEnglish ? 'Select a star to add a bookmark.' : "Select a star to add a bookmark."));
      else [...entries].reverse().forEach(url => list.append(savedArticleRow(url, index.get(url), path => { setSaved(path, false); })));
    }
    function place() {
      const rect = trigger.getBoundingClientRect();
      panel.style.top = `${Math.max(8, rect.bottom + 8)}px`;
      panel.style.left = `${Math.max(8, Math.min(rect.right - panel.offsetWidth, innerWidth - panel.offsetWidth - 8))}px`;
    }
    function setOpen(open, restore = false) {
      panel.hidden = !open; trigger.setAttribute('aria-expanded', String(open));
      if (!open) { if (restore) trigger.focus(); return; }
      render(); place(); close.focus();
      bookmarkIndex(savedPaths()).then(items => { index = items; render(); });
    }
    trigger.addEventListener('click', () => setOpen(panel.hidden));
    close.addEventListener('click', () => setOpen(false, true));
    document.addEventListener('pointerdown', event => { if (!panel.hidden && !panel.contains(event.target) && !trigger.contains(event.target)) setOpen(false); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) { event.preventDefault(); setOpen(false, true); } });
    window.addEventListener('resize', () => { if (!panel.hidden) place(); });
    window.addEventListener('jcr-personal-changed', render);
    window.addEventListener('storage', event => { if (event.key === SAVED_KEY) render(); });
    window.addEventListener('pageshow', render);
    render();
  }
  function initChatGreeting(searchSection) {
    const key = 'jconnectChatGreetingDismissedV1';
    if (read(key, false)) return;
    const message = "Hello! Have a question about life in Germany? J-Connect AI can help.";
    let observer, bubble, dismissed = false;
    function hide() { dismissed = true; bubble?.remove(); observer?.disconnect(); write(key, true); }
    searchSection.querySelector('form')?.addEventListener('submit', hide, { once: true });
    function attach() {
      if (dismissed) return;
      const widget = document.querySelector('#jcChatWidget');
      const launcher = widget?.querySelector('.jcw-launcher');
      if (!launcher) return;
      observer?.disconnect();
      if (launcher.getAttribute('aria-expanded') === 'true') return;
      bubble = node('div', { class: 'jcr-chat-greeting', role: 'region', 'aria-label': "About AI chat" });
      const dismiss = button('×', 'jcr-greeting-dismiss'); dismiss.setAttribute('aria-label', "Dismiss the AI chat introduction");
      const ask = button("Ask the AI", 'jcr-greeting-ask');
      ask.addEventListener('click', () => { hide(); if (launcher.getAttribute('aria-expanded') !== 'true') launcher.click(); });
      dismiss.addEventListener('click', hide);
      bubble.append(dismiss, node('strong', {}, "Hello from J-Connect AI"), node('p', {}, "Ask a question about life in Germany."), ask);
      if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function') {
        const voice = button("🔊 Audio", 'jcr-greeting-voice'); voice.setAttribute('aria-label', "Listen to the AI chat introduction");
        voice.addEventListener('click', () => { const utterance = new SpeechSynthesisUtterance(message); utterance.lang = document.documentElement.lang; window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance); });
        bubble.append(voice);
      }
      launcher.addEventListener('click', hide, { once: true });
      widget.append(bubble);
    }
    observer = new MutationObserver(attach); observer.observe(document.body, { childList: true, subtree: true }); attach(); setTimeout(() => observer.disconnect(), 20000);
  }
  // Keep the decorative mascot separate from the live status message.
  function searchLoading(message) {
    const status = node('div', { class: 'jcr-search-loading', role: 'status' });
    const robot = node('span', { class: 'jcr-search-robot', 'aria-hidden': 'true' });
    const head = node('span', { class: 'jcr-robot-head' });
    head.append(node('span', { class: 'jcr-robot-eyes' }), node('span', { class: 'jcr-robot-smile' }));
    robot.append(head, node('span', { class: 'jcr-robot-body' }));
    const label = node('span', { class: 'jcr-search-loading-label' }, message);
    status.append(robot, label);
    return { status, label };
  }

  function initSearch(section) {
    const form = section.querySelector('form'), input = form.elements.q, submit = form.querySelector('button[type="submit"]');
    const output = section.querySelector('[data-jcr-results]');
    let generation = 0;
    section.querySelectorAll('[data-query]').forEach(control => control.addEventListener('click', () => { input.value = control.dataset.query; form.requestSubmit(); }));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const question = input.value.trim();
      if (!question) { input.focus(); return; }
      const ticket = ++generation;
      const searchUrl = (isEnglish ? '/germany/en/search/#q=' : "/germany/en/search/?q=") + encodeURIComponent(question);
      output.hidden = false;
      const loading = searchLoading("Finding related articles…");
      output.replaceChildren(loading.status);
      submit.disabled = true;
      try {
        const api = await getAI();
        if (!api) throw new Error("Could not search the articles.");
        const lexical = (await api.searchArticles(question, 6)).filter(item => localArticlePath(item.url));
        let found = lexical;
        if (ticket !== generation) return;
        const aiBox = node('div', { class: 'jcr-ai-answer' });
        const list = node('div', { class: 'jcr-result-list' });
        const heading = node('h3', {}, isEnglish ? `Related articles (${found.length})` : `関連する記事（${found.length}件）`);
        // Search candidates are provisional until the AI selects supporting sources.
        function showResults(items = found, cited = null) {
          const label = cited !== null ? (isEnglish ? 'Related articles' : "Related articles") : "Keyword search candidates";
          heading.textContent = isEnglish ? `${label} (${items.length})` : `${label}（${items.length}件）`;
          heading.hidden = false;
          list.replaceChildren(...items.map(item => resultCard(item, Boolean(cited?.has(localArticlePath(item.url))))));
        }
        const fallback = node('a', { class: 'jcr-secondary', href: searchUrl }, "Use site search");
        output.replaceChildren(aiBox, heading, list, fallback);
        showResults();
        withConsent(aiBox, async () => {
          if (ticket !== generation) return;
          loading.label.textContent = "The AI is interpreting your question and finding related articles…";
          aiBox.replaceChildren(loading.status);
          heading.hidden = true;
          list.replaceChildren();
          let semanticUnavailable = false;
          let strong = null;
          let direct = directArticleMatches(question, lexical);
          let topicTerms = [question];
          try {
            const index = await api.loadIndex();
            direct = directArticleMatches(question, index.items, index.preciseGroups, lexical);
            topicTerms = queryTopics(question, index.preciseGroups).terms;
            // Keep the full-catalogue semantic selection, and independently preserve
            // multiple useful local candidates for the answer model to evaluate.
            try { strong = await strongLocalArticle(api, question); } catch { /* catalogue search still proceeds */ }
            if (ticket !== generation) return;
            let selected = [];
            try { selected = await semanticArticles(api, question); }
            catch { semanticUnavailable = true; }
            if (!selected.length && (lexical.length || strong)) semanticUnavailable = true;
            found = answerCandidates(selected, lexical, strong, direct);
            if (ticket !== generation) return;
            loading.label.textContent = "The AI is preparing an answer using the articles…";
            const sources = (await Promise.all(found.slice(0, 4).map(async item => ({ title: item.title, url: item.url, text: relevantArticleExcerpt(await api.articleText(item.url, 120000), topicTerms) })))).filter(source => source.text.trim());
            if (ticket !== generation) return;
            const answer = await askAI(isEnglish ? `Give a concise answer in English. Use and cite only the supplied J-Connect articles that materially address the original question; ignore incidental word matches and unrelated topics. If none are relevant, return an empty sources array and clearly distinguish general guidance. Question: ${question}` : `利用者の質問に簡潔に回答してください。参考記事のうち質問の主題に直接関係し、回答の根拠となる記事だけを使ってsourcesに含めてください。偶然の単語一致や無関係な記事は除外し、該当する記事がなければsourcesは空配列とし、一般的な参考情報として区別してください。質問：${question}`, sources);
            if (ticket !== generation) return;
            renderAnswer(aiBox, answer.answer, "AI answer");
            // A citation is eligible only if it matches an actual supplied article with retrieved text.
            const supplied = new Set(sources.map(source => localArticlePath(source.url)));
            const cited = new Set((Array.isArray(answer.sources) ? answer.sources : [])
              .map(source => localArticlePath(source?.url)).filter(path => path && supplied.has(path)));
            const {confirmed, related} = finalArticleResults(found, direct, strong, cited);
            if (semanticUnavailable) aiBox.append(node('p', { class: 'jcr-muted' }, "AI article selection was unavailable; the answer used available search candidates."));
            if (!confirmed.length) aiBox.append(node('p', { class: 'jcr-muted' }, related.length ? "No articles were cited as evidence. See the related articles below; the answer is general AI guidance." : "No relevant supporting articles were confirmed. This is general AI guidance, not an article-based answer."));
            showResults(related, semanticUnavailable && !confirmed.length ? null : cited);
          } catch (error) {
            if (ticket === generation) {
              aiBox.replaceChildren(node('p', { class: 'jcr-status' }, error.message || "Could not retrieve the AI answer. You can still read the related articles below."));
              showResults(found.length ? found : lexical);
            }
          }
        });
      } catch (error) { if (ticket === generation) output.replaceChildren(node('p', { class: 'jcr-status' }, error.message || "Search failed."), node('a', { href: searchUrl }, "Use site search")); }
      finally { if (ticket === generation) submit.disabled = false; }
    });
    section.querySelectorAll('[data-jcr-init-disabled]').forEach(control => { control.disabled = false; });
    section.removeAttribute('aria-busy');
  }

  function initArticle(articleBody) {
    const title = document.querySelector('main h1')?.textContent.trim() || document.title;
    const url = localArticlePath(location.pathname);
    if (!url) return;
    const header = document.querySelector('main .article-header') || document.querySelector('main h1')?.parentElement;
    if (header) {
      const toolbar = node('div', { class: 'jcr-article-actions' });
      const reference = node('a', { href: MY_URL, class: 'jcr-my-inline' }, 'My J-Connect ›');
      toolbar.append(bookmarkControl(url), reference);
      const actionRow = header.querySelector('[data-article-actions]');
      const meta = header.querySelector('.article-meta');
      if (actionRow) actionRow.insertBefore(toolbar, actionRow.querySelector('.article-ai-link'));
      else if (meta) meta.after(toolbar);
      else header.append(toolbar);
    }
    // Keep saved-article identity shared between editions, but cite the page the reader is viewing.
    initSelection(articleBody, { title, url: displayArticlePath(url) });
  }
  function initSelection(articleBody, article) {
    const blockSelector = 'p,li,td,th,h2,h3,h4';
    const launch = button("✦ Explain with AI", 'jcr-selection-trigger');
    launch.hidden = true;
    launch.setAttribute('aria-label', "Get an AI explanation of the selected text");
    document.body.append(launch);
    let selected, timer, overlay, returnFocus;
    function hideTrigger() { launch.hidden = true; }
    function place(element, x, y) {
      const rect = element.getBoundingClientRect();
      element.style.left = `${Math.max(8, Math.min(x, innerWidth - rect.width - 8))}px`;
      element.style.top = `${Math.max(8, Math.min(y, innerHeight - rect.height - 8))}px`;
    }
    function inspectSelection() {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) { hideTrigger(); return; }
      const range = selection.getRangeAt(0);
      const text = selection.toString().trim();
      if (!articleBody.contains(range.startContainer) || !articleBody.contains(range.endContainer) || text.length < 2 || text.length > 240) { hideTrigger(); return; }
      const start = range.startContainer;
      const block = start.parentElement?.closest(blockSelector);
      const rect = range.getBoundingClientRect();
      if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) { hideTrigger(); return; }
      const readingPosition = start instanceof Element && start.matches(blockSelector) ? start : block || articleBody;
      selected = { text, context: (block?.textContent || text).trim().slice(0, 1400), readingPosition, x: rect.left, y: rect.bottom + 8 };
      launch.hidden = false;
      place(launch, rect.left + rect.width / 2 - launch.offsetWidth / 2, rect.top > 52 ? rect.top - launch.offsetHeight - 7 : rect.bottom + 8);
    }
    document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(inspectSelection, 100); });
    window.addEventListener('scroll', hideTrigger, { passive: true });
    window.addEventListener('resize', hideTrigger);
    launch.addEventListener('pointerdown', event => event.preventDefault());
    function close(restoreFocus = false) {
      if (!overlay) return;
      const target = restoreFocus && overlay.contains(document.activeElement) ? returnFocus : null;
      overlay.remove();
      overlay = null;
      returnFocus = null;
      if (!target?.isConnected) return;
      // The selection trigger is hidden once the explanation opens. Resume at the selected text.
      if (!target.hasAttribute('tabindex')) {
        target.tabIndex = -1;
        target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
      }
      target.focus({ preventScroll: true });
    }
    document.addEventListener('keydown', event => { if (event.key === 'Escape') { close(true); hideTrigger(); } });
    document.addEventListener('pointerdown', event => { if (overlay && !overlay.contains(event.target) && event.target !== launch) close(); });
    launch.addEventListener('click', () => {
      if (!selected) return;
      const selection = { ...selected };
      close(); hideTrigger();
      window.getSelection()?.removeAllRanges();
      const dialog = node('section', { class: 'jcr-selection-dialog', role: 'dialog', 'aria-label': "AI explanation of the selected text" });
      const head = node('header'); const dismiss = button('×', 'jcr-dialog-close'); dismiss.setAttribute('aria-label', "Close explanation");
      head.append(node('strong', {}, "✦ AI explanation"), dismiss);
      const answer = node('div', { class: 'jcr-selection-answer', 'aria-live': 'polite' });
      dialog.append(head, node('blockquote', {}, selection.text), answer);
      document.body.append(dialog); overlay = dialog;
      returnFocus = selection.readingPosition;
      dismiss.addEventListener('click', () => close(true));
      function reposition() { if (innerWidth > 760) place(dialog, selection.x, selection.y); }
      reposition();
      dismiss.focus({ preventScroll: true });
      withConsent(answer, async () => {
        answer.replaceChildren(node('p', { class: 'jcr-status' }, "Preparing your explanation…"));
        try {
          const result = await askAI(isEnglish ? `Briefly explain “${selection.text}” in English in the context of this article. For German terms, include the meaning and when they are used.` : `選択された表現「${selection.text}」を、この記事での文脈に沿って日本語で分かりやすく短く解説してください。ドイツ語の用語なら意味と使用場面も説明してください。`, [{ title: article.title, url: article.url, text: selection.context }]);
          if (dialog.isConnected) {
            const cited = Array.isArray(result.sources) &&
              result.sources.some(source => validatedArticlePath(source?.url) === article.url);
            renderAnswer(answer, result.answer, "Explanation", cited ? article : null);
            reposition();
          }
        } catch (error) { if (dialog.isConnected) answer.replaceChildren(node('p', { class: 'jcr-status' }, error.message || "Could not generate an explanation.")); }
      });
      reposition();
    });
  }

  function initMy(page) {
    const list = page.querySelector('[data-jcr-saved]');
    const search = page.querySelector('[data-jcr-saved-search]');
    const sort = page.querySelector('[data-jcr-saved-sort]');
    const filters = page.querySelector('[data-jcr-saved-sections]');
    const status = page.querySelector('[data-jcr-my-status]');
    let section = '', index = new Map(), request = 0;
    for (const [key,label] of [['', isEnglish ? 'All' : "All"], ...Object.entries(sections)]) {
      const control = button(label, 'jcr-secondary');
      control.dataset.section = key;
      control.addEventListener('click', () => { section = key; render(); });
      filters.append(control);
    }
    function render() {
      const saved = savedPaths();
      const counts = new Map();
      for (const path of saved) {
        const key = bookmarkSection(path);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      for (const control of filters.children) {
        const key = control.dataset.section;
        const label = key ? sections[key] : (isEnglish ? 'All' : "All");
        control.textContent = `${label} ${key ? (counts.get(key) || 0) : saved.length}`;
        control.setAttribute('aria-pressed', String(section === key));
      }
      const words = search.value.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
      const matches = saved.filter(path => {
        const key = bookmarkSection(path), item = index.get(path);
        const text = [sections[key], item?.title, item?.jaTitle, item?.category, item?.description, ...(item?.tags || []), path]
          .join(' ').normalize('NFKC').toLowerCase();
        return (!section || section === key) && words.every(word => text.includes(word));
      });
      if (sort.value === 'title') matches.sort((a,b) => bookmarkTitle(a,index.get(a)).localeCompare(bookmarkTitle(b,index.get(b)), document.documentElement.lang));
      else if (sort.value === 'recent') matches.reverse();
      page.querySelector('[data-jcr-saved-count]').textContent = isEnglish ? `${matches.length} of ${saved.length}` : `${saved.length}件中${matches.length}件を表示`;
      list.replaceChildren();
      if (!matches.length) {
        const message = saved.length
          ? (isEnglish ? 'No matching bookmarks.' : "No matching bookmarks.")
          : (isEnglish ? 'Select a star on an article, post or job to save it here.' : "Select a star on an article, post or job to save it here.");
        list.append(node('p', { class:'jcr-empty' }, message));
        return;
      }
      for (const [key,label] of Object.entries(sections)) {
        const group = matches.filter(path => bookmarkSection(path) === key);
        if (!group.length) continue;
        const heading = node('h3', {id:'bookmarks-' + key}, `${label} ${group.length}`);
        const panel = node('section', {class:'jcr-bookmark-section', 'aria-labelledby':heading.id});
        panel.append(heading);
        for (const path of group) panel.append(savedArticleRow(path, index.get(path), url => {
          const ok = setSaved(url, false);
          status.textContent = ok ? (isEnglish ? 'Bookmark removed.' : "Bookmark removed.")
            : (isEnglish ? 'Could not remove the bookmark.' : "Could not remove the bookmark.");
        }));
        list.append(panel);
      }
    }
    function refresh() {
      render();
      const current = ++request;
      bookmarkIndex(savedPaths()).then(items => {
        if (request !== current) return;
        index = items;
        render();
      });
    }
    window.addEventListener('jcr-personal-changed', refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('pageshow', refresh);
    search.addEventListener('input', render);
    sort.addEventListener('change', render);
    refresh();
    page.querySelectorAll('[data-jcr-init-disabled]').forEach(control => { control.disabled = false; });
    page.removeAttribute('aria-busy');
  }
  function exportData(announce) {
    const file = new Blob([JSON.stringify({version:1, saved:savedPaths(), tasks:tasks(), photo:store.readPhoto()}, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(file), a = node('a', {href:url, download:'my-jconnect-data.json'});
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); announce("Your data has been downloaded.");
  }
  async function importData(input, announce) {
    const file = input.files[0]; if (!file) return;
    try {
      const uid = store.owner();
      if (file.size > 1000000) throw new Error("The file is too large.");
      const data = JSON.parse(await file.text());
      if (store.owner() !== uid) throw new Error("Your account has changed.");
      if (data.version !== 1 || !Array.isArray(data.saved) || !Array.isArray(data.tasks)) throw new Error("Please choose a supported backup file.");
      const restored = data.tasks.map(cleanTask).filter(Boolean);
      const paths = savedPaths(data.saved);
      const existing = tasks(), ids = new Set(existing.map(t => t.id));
      const merged = existing.concat(restored.filter(t => { if (ids.has(t.id)) return false; ids.add(t.id); return true; }));
      if (merged.length > 1000) throw new Error("This would exceed the task limit.");
      if (!write(SAVED_KEY, [...new Set([...savedPaths(), ...paths])]) || !write(TASKS_KEY, merged)) throw new Error("Could not save.");
      notifyChanged(); announce("Backup restored. Your existing data has been kept.");
    } catch (error) { announce(error.message || "Could not restore the backup."); }
    finally { input.value = ''; }
  }
  migrateDirectoryBookmarks();
  window.JConnectBookmarks = {savedPaths, setSaved};
  syncBookmarkControls();
  notifyChanged();
  const search = document.querySelector('[data-jc-ai-search]'); if (search) initSearch(search);
  const article = document.querySelector('main .article-body'); if (article) initArticle(article);
  const my = document.querySelector('[data-jc-my]'); if (my) initMy(my);
  initHeaderBookmarks();
  let active = false, started;
  try { active = !!store.owner(); } catch { /* Guest browsing with storage disabled. */ }
  const {initProfile} = await import('/assets/js/jc-profile.js');
  const setProfileSession = initProfile({myUrl:MY_URL, ensureSync, exportData, importData});
  function ensureSync() {
    if (started) return started;
    started = import("/assets/js/en/my-sync.js").then(({start}) => start(() => ({
      saved: savedPaths(JSON.parse(localStorage.getItem(SAVED_KEY)) || []),
      tasks: tasks(JSON.parse(localStorage.getItem(TASKS_KEY)) || [])
    }), setProfileSession)).catch(() => {
      started = null;
      const status = document.querySelector('[data-jcr-account] [role=status]');
      if (status) status.textContent = "Sync is unavailable. You can still use the data saved on this device.";
    });
    return started;
  }
  if (my && 'serviceWorker' in navigator) navigator.serviceWorker.register(MY_URL + 'offline.js').catch(() => {});
  if (my || active) ensureSync();
  window.addEventListener('storage', e => { if (e.key === store.OWNER) location.reload(); });
  if (search && location.pathname === "/germany/en/") initChatGreeting(search);
})();
