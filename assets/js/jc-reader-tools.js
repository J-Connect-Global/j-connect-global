/* J-Connect reader tools. All personal data stays in this browser. */
(() => {
  'use strict';
  if (window.__jcReaderTools) return;
  window.__jcReaderTools = true;
  const MY_URL = '/germany/ja/my/';
  const SAVED_KEY = 'jconnectLivingSavedArticles';
  const TASKS_KEY = 'jconnectMyTasksV1';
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
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
  function localArticlePath(value) {
    try {
      const url = new URL(value, location.origin);
      if (url.origin !== location.origin && url.origin !== 'https://j-connect-global.com') return '';
      if (!/^\/germany\/ja\/(living|events|learn-german)\/.+\/$/.test(url.pathname)) return '';
      return url.pathname;
    } catch { return ''; }
  }
  function savedPaths() {
    const paths = read(SAVED_KEY, []);
    return Array.isArray(paths) ? [...new Set(paths.filter(v => typeof v === 'string').map(localArticlePath).filter(Boolean))] : [];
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
  function tasks() {
    const raw = read(TASKS_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(cleanTask).filter(Boolean).slice(0, 1000);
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
  function storageStatus(ok) { return ok ? '保存しました。' : 'ブラウザに保存できませんでした。設定をご確認ください。'; }
  function articleIndex() {
    if (!indexPromise) indexPromise = fetch('/assets/data/search-index.json').then(r => { if (!r.ok) throw new Error('index'); return r.json(); }).then(items => Array.isArray(items) ? items : []).catch(() => { indexPromise = null; return []; });
    return indexPromise;
  }
  function articleTitle(item, fallback) { return item?.title || fallback || '保存した記事'; }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = node('script', { src });
      script.onload = resolve; script.onerror = reject; document.head.append(script);
    });
  }
  function getAI() {
    if (window.JCAI) return Promise.resolve(window.JCAI);
    if (!aiPromise) aiPromise = (window.JCONNECT_DATA_SOURCES ? Promise.resolve() : loadScript('/assets/js/data-sources.js'))
      .then(() => window.JCAI ? null : loadScript('/assets/js/jc-ai-tools.js?v=20261116d'))
      .then(() => window.JCAI).catch(error => { aiPromise = null; throw error; });
    return aiPromise;
  }
  function consented() { try { return localStorage.getItem(CONSENT_KEY) === 'yes'; } catch { return false; } }
  function withConsent(target, action) {
    if (consented()) { action(); return; }
    const box = node('div', { class: 'jcr-consent' });
    const text = node('p', {}, 'AIへの質問は回答作成のためOpenAI（米国）へ送信されます。氏名・住所などの個人情報は入力しないでください。');
    text.append(' ', node('a', { href: '/germany/ja/privacy/#p5' }, 'プライバシーポリシー'));
    const allow = button('同意してAIを使う', 'jcr-primary');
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
    if (!claimQuota()) throw new Error('今日のAI質問回数の上限に達しました。明日またご利用ください。');
    const api = await getAI();
    if (!api) throw new Error('AIを読み込めませんでした。');
    const response = await api.post('chat', { question, sources, history: [] });
    if (!response?.ok || !response.result?.answer) throw new Error(response?.error || 'AIの回答を取得できませんでした。');
    return response.result;
  }
  function renderAnswer(target, answer, title) {
    target.replaceChildren(node('h3', {}, title), node('div', { class: 'jcr-answer-text' }, answer));
    target.append(node('p', { class: 'jcr-muted' }, 'AIによる参考情報です。制度や手続きは公式情報もご確認ください。'));
  }
  function updateBookmark(control) {
    const kept = savedPaths().includes(control.dataset.jcrBookmark);
    const compact = control.classList.contains('jcr-bookmark-compact');
    control.textContent = compact ? (kept ? BOOKMARKED : BOOKMARK) : (kept ? `${BOOKMARKED} 保存済み` : `${BOOKMARK} 記事を保存`);
    control.setAttribute('aria-pressed', String(kept));
    control.setAttribute('aria-label', kept ? '記事の保存を解除する' : '記事を保存する');
    control.title = kept ? '記事の保存を解除する' : 'My J-Connectに記事を保存';
  }
  function refreshBookmarks() { document.querySelectorAll('[data-jcr-bookmark]').forEach(updateBookmark); }
  window.addEventListener('jcr-personal-changed', refreshBookmarks);
  window.addEventListener('storage', e => { if (e.key === SAVED_KEY) refreshBookmarks(); });
  window.addEventListener('pageshow', refreshBookmarks);
  function bookmarkControl(path, compact = false) {
    const control = button('', compact ? 'jcr-bookmark jcr-bookmark-compact' : 'jcr-bookmark');
    control.dataset.jcrBookmark = path;
    control.addEventListener('click', () => {
      if (!setSaved(path, !savedPaths().includes(path))) { control.textContent = '保存できません'; return; }
      updateBookmark(control);
    });
    updateBookmark(control);
    return control;
  }
  function resultCard(item, cited) {
    const row = node('article', { class: 'jcr-result' });
    const info = node('div', { class: 'jcr-result-copy' });
    if (cited) info.append(node('span', { class: 'jcr-cited' }, '回答の根拠'));
    const path = localArticlePath(item.url);
    info.append(node('a', { href: path, class: 'jcr-result-title' }, item.title));
    if (item.description) info.append(node('p', {}, item.description));
    row.append(info, bookmarkControl(path, true));
    return row;
  }
  function initSearch(section) {
    const form = section.querySelector('form'), input = form.elements.q, submit = form.querySelector('button[type="submit"]');
    const output = section.querySelector('[data-jcr-results]');
    let generation = 0;
    section.querySelectorAll('[data-query]').forEach(control => control.addEventListener('click', () => { input.value = control.dataset.query; form.requestSubmit(); }));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const question = input.value.trim();
      if (question.length < 3) { input.focus(); return; }
      const ticket = ++generation;
      output.hidden = false;
      output.replaceChildren(node('p', { class: 'jcr-status' }, '関連する記事を探しています…'));
      submit.disabled = true;
      try {
        const api = await getAI();
        if (!api) throw new Error('記事を検索できませんでした。');
        const found = (await api.searchArticles(question, 6)).filter(item => localArticlePath(item.url));
        if (ticket !== generation) return;
        const aiBox = node('div', { class: 'jcr-ai-answer' });
        const list = node('div', { class: 'jcr-result-list' });
        const heading = node('h3', {}, `関連する記事（${found.length}件）`);
        function showResults(cited = []) {
          const preferred = new Set(cited.map(s => localArticlePath(s.url)));
          const ordered = [...found].sort((a, b) => Number(preferred.has(localArticlePath(b.url))) - Number(preferred.has(localArticlePath(a.url))));
          list.replaceChildren(...ordered.map(item => resultCard(item, preferred.has(localArticlePath(item.url)))));
        }
        const fallback = node('a', { class: 'jcr-secondary', href: `/germany/ja/search/?q=${encodeURIComponent(question)}` }, '通常のサイト内検索で探す');
        output.replaceChildren(aiBox, heading, list, fallback);
        showResults();
        if (!found.length) { aiBox.append(node('p', {}, '関連する記事が見つかりませんでした。短い語句や別の表現で検索してください。')); return; }
        withConsent(aiBox, async () => {
          if (ticket !== generation) return;
          aiBox.replaceChildren(node('p', { class: 'jcr-status' }, 'AIが記事を横断して回答をまとめています…'));
          try {
            const sources = await Promise.all(found.slice(0, 4).map(async item => ({ title: item.title, url: localArticlePath(item.url), text: await api.articleText(item.url, 6000) })));
            if (ticket !== generation) return;
            const answer = await askAI(`J-Connectの参考記事を根拠に、利用者の質問への簡潔な回答と、どの記事を読むべきかを示してください。質問：${question}`, sources);
            if (ticket !== generation) return;
            renderAnswer(aiBox, answer.answer, 'AIによる回答');
            showResults(Array.isArray(answer.sources) ? answer.sources : []);
          } catch (error) { if (ticket === generation) aiBox.replaceChildren(node('p', { class: 'jcr-status' }, error.message || 'AI回答を取得できませんでした。関連記事は下から確認できます。')); }
        });
      } catch (error) { if (ticket === generation) output.replaceChildren(node('p', { class: 'jcr-status' }, error.message || '検索に失敗しました。'), node('a', { href: `/germany/ja/search/?q=${encodeURIComponent(question)}` }, '通常のサイト内検索を使う')); }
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
      const add = button('チェックリストに追加');
      const status = node('span', { class: 'jcr-muted', role: 'status' });
      const reference = node('a', { href: MY_URL, class: 'jcr-my-inline' }, 'My J-Connect ›');
      function refresh() { const kept = tasks().some(t => t.id === `article:${url}`); add.textContent = kept ? 'チェックリストに追加済み' : 'チェックリストに追加'; add.disabled = kept; }
      add.addEventListener('click', () => {
        const outcome = addTasks([{ id: `article:${url}`, title: title.slice(0, 150), url, due: '', done: false }]);
        status.textContent = outcome === 'added' || outcome === 'exists' ? 'My J-Connectに追加しました。' : '保存できませんでした。'; refresh();
      });
      toolbar.append(bookmarkControl(url), add, reference, status);
      const meta = header.querySelector('.article-meta');
      if (meta) meta.after(toolbar); else header.append(toolbar);
      window.addEventListener('storage', e => { if (e.key === TASKS_KEY) refresh(); });
      window.addEventListener('pageshow', refresh); refresh();
    }
    initSelection(articleBody, { title, url });
  }
  function initSelection(articleBody, article) {
    const launch = button('✦ AIで解説', 'jcr-selection-trigger');
    launch.hidden = true;
    launch.setAttribute('aria-label', '選択した文章をAIで解説');
    document.body.append(launch);
    let selected, timer, overlay;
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
      const block = range.startContainer.parentElement?.closest('p,li,td,th,h2,h3,h4');
      const rect = range.getBoundingClientRect();
      if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) { hideTrigger(); return; }
      selected = { text, context: (block?.textContent || text).trim().slice(0, 1400), x: rect.left, y: rect.bottom + 8 };
      launch.hidden = false;
      place(launch, rect.left + rect.width / 2 - launch.offsetWidth / 2, rect.top > 52 ? rect.top - launch.offsetHeight - 7 : rect.bottom + 8);
    }
    document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(inspectSelection, 100); });
    window.addEventListener('scroll', hideTrigger, { passive: true });
    window.addEventListener('resize', hideTrigger);
    launch.addEventListener('pointerdown', event => event.preventDefault());
    function close() { overlay?.remove(); overlay = null; }
    document.addEventListener('keydown', event => { if (event.key === 'Escape') { close(); hideTrigger(); } });
    document.addEventListener('pointerdown', event => { if (overlay && !overlay.contains(event.target) && event.target !== launch) close(); });
    launch.addEventListener('click', () => {
      if (!selected) return;
      const selection = { ...selected };
      close(); hideTrigger();
      window.getSelection()?.removeAllRanges();
      const dialog = node('section', { class: 'jcr-selection-dialog', role: 'dialog', 'aria-label': '選択した文章のAI解説' });
      const head = node('header'); const dismiss = button('×', 'jcr-dialog-close'); dismiss.setAttribute('aria-label', '解説を閉じる');
      head.append(node('strong', {}, '✦ AI解説'), dismiss);
      const answer = node('div', { class: 'jcr-selection-answer', 'aria-live': 'polite' });
      dialog.append(head, node('blockquote', {}, selection.text), answer);
      document.body.append(dialog); overlay = dialog;
      dismiss.addEventListener('click', close);
      function reposition() { if (innerWidth > 760) place(dialog, selection.x, selection.y); }
      reposition();
      dismiss.focus({ preventScroll: true });
      withConsent(answer, async () => {
        answer.replaceChildren(node('p', { class: 'jcr-status' }, '解説を作成しています…'));
        try {
          const result = await askAI(`選択された表現「${selection.text}」を、この記事での文脈に沿って日本語で分かりやすく短く解説してください。ドイツ語の用語なら意味と使用場面も説明してください。`, [{ title: article.title, url: article.url, text: selection.context }]);
          if (dialog.isConnected) { renderAnswer(answer, result.answer, '解説'); reposition(); }
        } catch (error) { if (dialog.isConnected) answer.replaceChildren(node('p', { class: 'jcr-status' }, error.message || '解説できませんでした。')); }
      });
      reposition();
    });
  }

  const TEMPLATES = {
    arrival: [
      ['住民登録（Anmeldung）の手続きを確認', 'anmeldung-guide'],
      ['健康保険の加入・変更を確認', 'health-insurance-guide'],
      ['税務識別番号を確認', 'tax-id-steuernummer-steuerklasse'],
      ['銀行口座の準備', 'bank-account-germany'],
      ['渡独後30日間の手続きを確認', 'germany-first-30-days']
    ],
    birth: [
      ['妊娠・出産前の準備を確認', 'pregnancy-birth-germany'],
      ['出生後の手続き・出生登録を確認', 'birth-procedures-germany'],
      ['児童手当（Kindergeld）の申請を確認', 'kindergeld-application-germany'],
      ['育児給付（Elterngeld）の申請を確認', 'elterngeld-guide-germany']
    ]
  };
  function initMy(page) {
    const status = page.querySelector('[data-jcr-my-status]'), taskList = page.querySelector('[data-jcr-tasks]'), savedList = page.querySelector('[data-jcr-saved]');
    const form = page.querySelector('[data-jcr-task-form]');
    let filter = 'all', index = new Map();
    function announce(text) { status.textContent = text; }
    function renderTasks() {
      const entries = tasks(); const completed = entries.filter(t => t.done).length;
      page.querySelector('[data-jcr-progress-text]').textContent = `${entries.length}件中 ${completed}件完了`;
      const progress = page.querySelector('[data-jcr-progress]'); progress.max = Math.max(1, entries.length); progress.value = completed;
      const visible = entries.filter(t => filter === 'all' || (filter === 'done') === t.done);
      taskList.replaceChildren();
      if (!visible.length) { taskList.append(node('p', { class: 'jcr-empty' }, entries.length ? 'この表示のタスクはありません。' : 'タスクを追加するか、チェックリストのテンプレートを選んでください。')); return; }
      visible.forEach(t => {
        const row = node('div', { class: `jcr-task${t.done ? ' jcr-task-done' : ''}` });
        const done = node('input', { type: 'checkbox', 'aria-label': `${t.title}を完了` }); done.checked = t.done;
        done.addEventListener('change', () => announce(storageStatus(changeTask(t.id, { done: done.checked }))));
        const details = node('div', { class: 'jcr-task-details' });
        const name = node('input', { type: 'text', value: t.title, maxlength: '150', 'aria-label': 'タスク名を編集' });
        name.addEventListener('change', () => { const value = name.value.trim(); if (!value) { name.value = t.title; return; } announce(storageStatus(changeTask(t.id, { title: value }, false))); });
        const date = node('input', { type: 'date', value: t.due, 'aria-label': `${t.title}の期限` });
        date.addEventListener('change', () => announce(storageStatus(changeTask(t.id, { due: date.value }, false))));
        details.append(name, date);
        if (t.url) details.append(node('a', { href: t.url }, '関連する記事 ›'));
        const remove = button('削除', 'jcr-remove'); remove.setAttribute('aria-label', `${t.title}を削除`);
        remove.addEventListener('click', () => announce(storageStatus(setTasks(tasks().filter(item => item.id !== t.id)))));
        row.append(done, details, remove); taskList.append(row);
      });
    }
    function renderSaved() {
      const entries = savedPaths(); page.querySelector('[data-jcr-saved-count]').textContent = `${entries.length}件`;
      savedList.replaceChildren();
      if (!entries.length) { savedList.append(node('p', { class: 'jcr-empty' }, 'お気に入りの記事を保存すると、ここから読み返せます。')); return; }
      entries.forEach(url => {
        const item = index.get(url), row = node('article', { class: 'jcr-saved-row' });
        row.append(node('a', { href: url }, articleTitle(item, url.split('/').filter(Boolean).pop())));
        const remove = button('削除', 'jcr-remove'); remove.setAttribute('aria-label', `${articleTitle(item, url)}の保存を解除`);
        remove.addEventListener('click', () => announce(storageStatus(setSaved(url, false))));
        row.append(remove); savedList.append(row);
      });
    }
    function render() { renderTasks(); renderSaved(); }
    form.addEventListener('submit', event => {
      event.preventDefault(); const title = form.elements.title.value.trim(); if (!title) return;
      const outcome = addTasks([{ id: taskId(), title, due: form.elements.due.value, done: false, url: '' }]);
      if (outcome === 'added') { form.reset(); announce('タスクを追加しました。'); } else announce('追加できませんでした。');
    });
    page.querySelectorAll('[data-filter]').forEach(control => control.addEventListener('click', () => { filter = control.dataset.filter; page.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === control))); renderTasks(); }));
    page.querySelectorAll('[data-template]').forEach(control => control.addEventListener('click', () => {
      const template = control.dataset.template;
      const items = TEMPLATES[template].map(([title, slug], i) => ({ id: `${template}:${i}`, title, url: `/germany/ja/living/${slug}/`, due: '', done: false }));
      const outcome = addTasks(items); announce(outcome === 'added' ? 'チェックリストを追加しました。' : outcome === 'exists' ? 'すでに追加されています。' : '追加できませんでした。');
    }));
    page.querySelector('[data-jcr-export]').addEventListener('click', () => {
      const file = new Blob([JSON.stringify({ version: 1, saved: savedPaths(), tasks: tasks() }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(file), a = node('a', { href: url, download: 'my-jconnect-backup.json' });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); announce('バックアップを作成しました。');
    });
    page.querySelector('[data-jcr-import]').addEventListener('change', async event => {
      const input = event.target, file = input.files[0]; if (!file) return;
      try {
        if (file.size > 1000000) throw new Error('ファイルが大きすぎます。');
        const data = JSON.parse(await file.text());
        if (data.version !== 1 || !Array.isArray(data.saved) || !Array.isArray(data.tasks)) throw new Error('対応するバックアップファイルを選んでください。');
        const restored = data.tasks.map(cleanTask).filter(Boolean);
        const paths = data.saved.filter(v => typeof v === 'string').map(localArticlePath).filter(Boolean);
        const existing = tasks(), ids = new Set(existing.map(t => t.id));
        const merged = existing.concat(restored.filter(t => { if (ids.has(t.id)) return false; ids.add(t.id); return true; }));
        if (merged.length > 1000) throw new Error('タスクの保存上限を超えています。');
        if (!write(SAVED_KEY, [...new Set([...savedPaths(), ...paths])]) || !write(TASKS_KEY, merged)) throw new Error('保存できませんでした。');
        notifyChanged(); announce('既存データを保持してバックアップを読み込みました。');
      } catch (error) { announce(error.message || 'バックアップを読み込めませんでした。'); }
      finally { input.value = ''; }
    });
    window.addEventListener('jcr-personal-changed', render);
    window.addEventListener('storage', event => { if (event.key === SAVED_KEY || event.key === TASKS_KEY) render(); });
    window.addEventListener('pageshow', render);
    render();
    page.querySelectorAll('[data-jcr-init-disabled]').forEach(control => { control.disabled = false; });
    page.removeAttribute('aria-busy');
    articleIndex().then(items => { index = new Map(items.map(item => [localArticlePath(item.url), item])); renderSaved(); });
  }
  const search = document.querySelector('[data-jc-ai-search]'); if (search) initSearch(search);
  const article = document.querySelector('main .article-body'); if (article) initArticle(article);
  const my = document.querySelector('[data-jc-my]'); if (my) initMy(my);
})();
