/* J-Connect reader tools. Guest storage and optional account sync share these entry points. */
(async () => {
  'use strict';
  if (window.__jcReaderTools) return;
  window.__jcReaderTools = true;
  const MY_URL = "/germany/en/my/";
  const isEnglish = document.documentElement.lang === 'en';
  const store = await import('/assets/js/my-sync-store.js');
  const {SAVED: SAVED_KEY, TASKS: TASKS_KEY} = store;
  const CONSENT_KEY = 'jcChatWidgetConsent';
  const QUOTA_KEY = 'jcChatWidgetQuota';
  const MAX_DAILY = 30;
  const BOOKMARK = '☆';
  const BOOKMARKED = '★';
  let indexPromise, aiPromise;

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
    return Array.isArray(paths) ? [...new Set(paths.filter(v => typeof v === 'string').map(localArticlePath).filter(Boolean))] : [];
  }
  function displayArticlePath(path) {
    return isEnglish ? path.replace(/^\/germany\/ja\//, '/germany/en/') : path;
  }
  function notifyChanged() { window.dispatchEvent(new Event('jcr-personal-changed')); }
  function setSaved(path, keep) {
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
  function setTasks(items) { const ok = write(TASKS_KEY, items); if (ok) notifyChanged(); return ok; }
  function taskId() { return globalThis.crypto?.randomUUID?.() || `task-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
  function addTasks(newTasks) {
    const existing = tasks();
    const ids = new Set(existing.map(t => t.id));
    const unique = newTasks.filter(t => !ids.has(t.id));
    if (!unique.length) return 'exists';
    if (existing.length + unique.length > 1000) return 'full';
    return setTasks(existing.concat(unique)) ? 'added' : 'error';
  }
  function changeTask(id, update, refresh = true) {
    const next = tasks().map(t => t.id === id ? { ...t, ...update } : t);
    return refresh ? setTasks(next) : write(TASKS_KEY, next);
  }
  function storageStatus(ok) { return ok ? "Saved." : "Could not save to this browser. Please check your settings."; }
  function articleIndex() {
    if (!indexPromise) indexPromise = fetch("/assets/data/search-index-en.json").then(r => { if (!r.ok) throw new Error('index'); return r.json(); }).then(items => Array.isArray(items) ? items : []).catch(() => { indexPromise = null; return []; });
    return indexPromise;
  }
  function articleTitle(item, fallback) { return item?.title || fallback || "Saved articles"; }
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
  function updateBookmark(control) {
    const kept = savedPaths().includes(control.dataset.jcrBookmark);
    const compact = control.classList.contains('jcr-bookmark-compact');
    control.textContent = compact ? (kept ? BOOKMARKED : BOOKMARK) : (kept ? BOOKMARKED + ' ' + "Saved" : BOOKMARK + ' ' + "Save article");
    control.setAttribute('aria-pressed', String(kept));
    control.setAttribute('aria-label', kept ? "Remove from saved articles" : "Save this article");
    control.title = kept ? "Remove from saved articles" : "Save to My J-Connect";
  }
  function refreshBookmarks() { document.querySelectorAll('[data-jcr-bookmark]').forEach(updateBookmark); }
  window.addEventListener('jcr-personal-changed', refreshBookmarks);
  window.addEventListener('storage', e => { if (e.key === SAVED_KEY) refreshBookmarks(); });
  window.addEventListener('pageshow', refreshBookmarks);
  function bookmarkControl(path, compact = false) {
    const control = button('', compact ? 'jcr-bookmark jcr-bookmark-compact' : 'jcr-bookmark');
    control.dataset.jcrBookmark = path;
    control.addEventListener('click', () => {
      if (!setSaved(path, !savedPaths().includes(path))) { control.textContent = "Could not save"; return; }
      updateBookmark(control);
    });
    updateBookmark(control);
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
    info.append(node('a', { href: displayArticlePath(url) }, articleTitle(item, url.split('/').filter(Boolean).pop())));
    row.append(info);
    const remove = button("Delete", 'jcr-remove');
    remove.setAttribute('aria-label', isEnglish ? `Remove ${articleTitle(item, url)} from saved articles` : `${articleTitle(item, url)}の保存を解除`);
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
    const panel = node('section', { class: 'jcr-header-bookmark-panel', id: 'jcr-header-bookmark-panel', role: 'dialog', 'aria-label': "Saved articles", hidden: '' });
    const header = node('header'); header.append(node('h2', {}, "Saved articles"));
    const close = button('×', 'jcr-dialog-close'); close.setAttribute('aria-label', "Close saved articles"); header.append(close);
    const list = node('div', { class: 'jcr-header-bookmark-list', 'aria-live': 'polite' });
    panel.append(header, list, node('a', { href: MY_URL, class: 'jcr-primary jcr-header-my-link' }, "Manage in My J-Connect ›"));
    (actions.querySelector('[data-theme-toggle]') || actions.firstChild)?.before(trigger);
    if (!trigger.isConnected) actions.append(trigger);
    document.body.append(panel);
    let index = new Map();
    function render() {
      const entries = savedPaths();
      trigger.setAttribute('aria-label', isEnglish ? `Open saved articles (${entries.length})` : `保存した記事を開く（${entries.length}件）`);
      trigger.title = "Saved articles"; count.textContent = entries.length ? String(Math.min(entries.length, 99)) : ''; count.hidden = !entries.length;
      if (panel.hidden) return;
      list.replaceChildren();
      if (!entries.length) list.append(node('p', { class: 'jcr-empty' }, "Select the star on an article to save it here."));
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
      articleIndex().then(items => { index = new Map(items.map(item => [localArticlePath(item.url), item])); render(); });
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

  const TEMPLATES = {
    arrival: [
      ["Check how to register your address (Anmeldung)", 'anmeldung-guide'],
      ["Check how to arrange or change health insurance", 'health-insurance-guide'],
      ["Check your tax identification number", 'tax-id-steuernummer-steuerklasse'],
      ["Prepare to open a bank account", 'bank-account-germany'],
      ["Check what to do in your first 30 days in Germany", 'germany-first-30-days']
    ],
    birth: [
      ["Review preparations for pregnancy and birth", 'pregnancy-birth-germany'],
      ["Check birth registration and other steps after birth", 'birth-procedures-germany'],
      ["Check how to apply for child benefit (Kindergeld)", 'kindergeld-application-germany'],
      ["Check how to apply for parental allowance (Elterngeld)", 'elterngeld-guide-germany']
    ]
  };
  function initMy(page) {
    const status = page.querySelector('[data-jcr-my-status]'), taskList = page.querySelector('[data-jcr-tasks]'), savedList = page.querySelector('[data-jcr-saved]');
    const form = page.querySelector('[data-jcr-task-form]');
    const savedSearch = page.querySelector('[data-jcr-saved-search]'), savedCategory = page.querySelector('[data-jcr-saved-category]'), savedSort = page.querySelector('[data-jcr-saved-sort]');
    let filter = 'all', index = new Map(), deferredTaskRender = false;
    taskList.addEventListener('focusout', () => {
      if (deferredTaskRender) setTimeout(renderTasks, 0);
    });
    function announce(text) { status.textContent = text; }
    function renderTasks() {
      const entries = tasks(); const completed = entries.filter(t => t.done).length;
      page.querySelector('[data-jcr-progress-text]').textContent = isEnglish ? `${completed} of ${entries.length} complete` : `${entries.length}件中 ${completed}件完了`;
      const progress = page.querySelector('[data-jcr-progress]'); progress.max = Math.max(1, entries.length); progress.value = completed;
      // A remote refresh must not replace an uncommitted input (including Japanese IME composition).
      const active = document.activeElement;
      if (taskList.contains(active) && active.matches('input[type=text],input[type=date]') &&
          active.value !== active.defaultValue && entries.some(t => t.id === active.closest('[data-task-id]')?.dataset.taskId)) {
        deferredTaskRender = true;
        return;
      }
      deferredTaskRender = false;
      const visible = entries.filter(t => filter === 'all' || (filter === 'done') === t.done);
      taskList.replaceChildren();
      if (!visible.length) { taskList.append(node('p', { class: 'jcr-empty' }, entries.length ? "No tasks match this view." : "Add a task or choose a checklist template.")); return; }
      visible.forEach(t => {
        const row = node('div', { class: `jcr-task${t.done ? ' jcr-task-done' : ''}` });
        row.dataset.taskId = t.id;
        const done = node('input', { type: 'checkbox' }); done.checked = t.done;
        done.addEventListener('change', () => announce(storageStatus(changeTask(t.id, { done: done.checked }))));
        const details = node('div', { class: 'jcr-task-details' });
        const name = node('input', { type: 'text', value: t.title, maxlength: '150', 'aria-label': "Edit task name" });
        const date = node('input', { type: 'date', value: t.due });
        const remove = button("Delete", 'jcr-remove');
        function updateTaskLabels(title) {
          done.setAttribute('aria-label', isEnglish ? `Mark ${title} complete` : `${title}を完了`);
          date.setAttribute('aria-label', isEnglish ? `Due date for ${title}` : `${title}の期限`);
          remove.setAttribute('aria-label', isEnglish ? `Delete ${title}` : `${title}を削除`);
        }
        updateTaskLabels(t.title);
        name.addEventListener('change', () => {
          const title = name.value.trim();
          if (!title) { name.value = name.defaultValue; return; }
          const ok = changeTask(t.id, { title }, false);
          if (ok) {
            name.defaultValue = title;
            name.value = title;
            updateTaskLabels(title);
          }
          announce(storageStatus(ok));
        });
        date.addEventListener('change', () => announce(storageStatus(changeTask(t.id, { due: date.value }, false))));
        details.append(name, date);
        if (t.url) details.append(node('a', { href: displayArticlePath(t.url) }, "Related article ›"));
        remove.addEventListener('click', () => announce(storageStatus(setTasks(tasks().filter(item => item.id !== t.id)))));
        row.append(done, details, remove); taskList.append(row);
      });
    }
    function renderSaved() {
      const entries = savedPaths();
      const category = savedCategory.value;
      const categories = [...new Set(entries.map(url => index.get(url)?.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, document.documentElement.lang));
      savedCategory.replaceChildren(node('option', { value: '' }, "All categories"), ...categories.map(value => node('option', { value }, value)));
      savedCategory.value = categories.includes(category) ? category : '';
      const words = savedSearch.value.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
      const matches = entries.filter(url => {
        const item = index.get(url);
        const text = [item?.title, item?.jaTitle, item?.description, ...(item?.tags || []), url].join(' ').normalize('NFKC').toLowerCase();
        return (!savedCategory.value || item?.category === savedCategory.value) && words.every(word => text.includes(word));
      });
      if (savedSort.value === 'title') matches.sort((a, b) => articleTitle(index.get(a), a).localeCompare(articleTitle(index.get(b), b), document.documentElement.lang));
      else if (savedSort.value === 'recent') matches.reverse();
      page.querySelector('[data-jcr-saved-count]').textContent = isEnglish ? `${matches.length} of ${entries.length}` : matches.length === entries.length ? `${entries.length}件` : `${matches.length} / ${entries.length}件`;
      savedList.replaceChildren();
      if (!entries.length) { savedList.append(node('p', { class: 'jcr-empty' }, "Save your favourite articles to read them here later.")); return; }
      if (!matches.length) { savedList.append(node('p', { class: 'jcr-empty' }, "No saved articles match these filters.")); return; }
      matches.forEach(url => { savedList.append(savedArticleRow(url, index.get(url), path => announce(storageStatus(setSaved(path, false))))); });
    }
    function render() { renderTasks(); renderSaved(); }
    form.addEventListener('submit', event => {
      event.preventDefault(); const title = form.elements.title.value.trim(); if (!title) return;
      const outcome = addTasks([{ id: taskId(), title, due: form.elements.due.value, done: false, url: '' }]);
      if (outcome === 'added') { form.reset(); announce("Task added."); } else announce("Could not add the item.");
    });
    page.querySelectorAll('[data-filter]').forEach(control => control.addEventListener('click', () => { filter = control.dataset.filter; page.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === control))); renderTasks(); }));
    page.querySelectorAll('[data-template]').forEach(control => control.addEventListener('click', () => {
      const template = control.dataset.template;
      const items = TEMPLATES[template].map(([title, slug], i) => ({ id: `${template}:${i}`, title, url: `/germany/ja/living/${slug}/`, due: '', done: false }));
      const outcome = addTasks(items); announce(outcome === 'added' ? "Checklist added." : outcome === 'exists' ? "Already added." : "Could not add the item.");
    }));
    window.addEventListener('jcr-personal-changed', render);
    window.addEventListener('storage', event => { if (event.key === SAVED_KEY || event.key === TASKS_KEY) render(); });
    window.addEventListener('pageshow', render);
    savedSearch.addEventListener('input', renderSaved);
    savedCategory.addEventListener('change', renderSaved);
    savedSort.addEventListener('change', renderSaved);
    render();
    page.querySelectorAll('[data-jcr-init-disabled]').forEach(control => { control.disabled = false; });
    page.removeAttribute('aria-busy');
    articleIndex().then(items => { index = new Map(items.map(item => [localArticlePath(item.url), item])); renderSaved(); });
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
      const paths = data.saved.filter(v => typeof v === 'string').map(localArticlePath).filter(Boolean);
      const existing = tasks(), ids = new Set(existing.map(t => t.id));
      const merged = existing.concat(restored.filter(t => { if (ids.has(t.id)) return false; ids.add(t.id); return true; }));
      if (merged.length > 1000) throw new Error("This would exceed the task limit.");
      if (!write(SAVED_KEY, [...new Set([...savedPaths(), ...paths])]) || !write(TASKS_KEY, merged)) throw new Error("Could not save.");
      notifyChanged(); announce("Backup restored. Your existing data has been kept.");
    } catch (error) { announce(error.message || "Could not restore the backup."); }
    finally { input.value = ''; }
  }
  window.JConnectBookmarks = {savedPaths, setSaved};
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
